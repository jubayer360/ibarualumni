/**
 * Instant, offline ATS match report, modelled on what the leading checkers
 * (Jobscan, Resume Worded) report: a weighted match rate, searchability
 * checks, hard and soft skill coverage, and recruiter tips. Runs entirely in
 * the browser, so nothing leaves the device and it works without the AI key.
 *
 * Weights follow Jobscan's published order: hard skills count most, then the
 * job title, then soft skills and other repeated keywords. Word count and
 * measurable results are tips only and do not change the match rate.
 */

// ------------------------------------------------------------ vocabularies

/** Hard skills common in BBA-track job posts in Bangladesh (banking, FMCG, telco, consulting, tech). */
const HARD_SKILLS = [
  // tools
  'excel', 'advanced excel', 'microsoft office', 'ms office', 'powerpoint', 'word', 'google sheets', 'power bi', 'tableau',
  'sql', 'python', 'r', 'spss', 'stata', 'sap', 'erp', 'oracle', 'quickbooks', 'tally', 'salesforce', 'crm', 'hubspot',
  'google analytics', 'meta ads', 'facebook ads', 'google ads', 'canva', 'photoshop', 'figma', 'jira', 'notion', 'vba',
  // finance and accounting
  'financial analysis', 'financial modeling', 'financial modelling', 'valuation', 'dcf', 'budgeting', 'forecasting',
  'financial reporting', 'accounting', 'bookkeeping', 'ifrs', 'gaap', 'audit', 'internal audit', 'taxation', 'vat',
  'credit analysis', 'credit risk', 'risk management', 'treasury', 'corporate finance', 'investment analysis',
  'portfolio management', 'equity research', 'cash flow', 'reconciliation', 'cost accounting', 'variance analysis',
  'trade finance', 'aml', 'kyc', 'compliance', 'basel', 'loan processing', 'sme banking', 'retail banking',
  // marketing and sales
  'market research', 'marketing strategy', 'digital marketing', 'social media marketing', 'content marketing', 'seo', 'sem',
  'brand management', 'branding', 'trade marketing', 'consumer insights', 'campaign management', 'copywriting',
  'sales', 'b2b sales', 'key account management', 'channel management', 'distribution', 'retail', 'business development',
  'lead generation', 'customer service', 'pricing', 'product management', 'go-to-market',
  // operations, supply chain, hr, analytics
  'supply chain', 'supply chain management', 'procurement', 'inventory management', 'logistics', 'operations management',
  'demand planning', 'lean', 'six sigma', 'quality control', 'project management', 'agile', 'scrum',
  'recruitment', 'talent acquisition', 'onboarding', 'payroll', 'performance management', 'training and development',
  'human resource management', 'labour law', 'data analysis', 'data analytics', 'data visualization', 'dashboards',
  'statistics', 'regression', 'business analysis', 'requirements gathering', 'process improvement', 'kpi', 'reporting',
  'research', 'report writing', 'business plan', 'feasibility study', 'case competition',
];

const SOFT_SKILLS = [
  'communication', 'written communication', 'verbal communication', 'presentation', 'public speaking', 'leadership',
  'teamwork', 'collaboration', 'problem solving', 'problem-solving', 'critical thinking', 'analytical', 'attention to detail',
  'time management', 'organization', 'organisational', 'adaptability', 'flexibility', 'creativity', 'initiative',
  'negotiation', 'interpersonal', 'relationship building', 'stakeholder management', 'decision making', 'multitasking',
  'self-motivated', 'proactive', 'customer focus', 'ownership', 'integrity', 'work under pressure', 'fast learner',
];

/** Phrases recruiters read as filler. */
export const AVOID = [
  'team player', 'hard worker', 'hardworking', 'go-getter', 'detail-oriented', 'results-driven', 'self-starter',
  'responsible for', 'duties included', 'worked on', 'helped with', 'references available', 'synergy', 'think outside the box',
  'dynamic', 'passionate', 'best of breed',
];

const STOP = new Set(`a about above after again against all also am an and any are as at be because been before being below between both
but by can could did do does doing down during each few for from further had has have having he her here hers him his how i if in into is
it its itself just me more most my no nor not now of off on once only or other our ours out over own same she should so some such than that
the their them then there these they this those through to too under until up very was we were what when where which while who whom why will
with you your yours job role candidate candidates applicant applicants position company we're you'll will able ability required requirement
requirements preferred plus must strong excellent good great years year experience work working including include includes etc within across
per new well using use responsibilities responsibility duties key minimum least one two three four five relevant related based level skills
skill knowledge understanding apply application deadline salary benefits opportunity team teams please send cv resume email bangladesh dhaka
limited ltd plc bd shall may also other day days time full part looking seeking ensure provide support manage maintain develop prepare`.split(/\s+/));

// ---------------------------------------------------------------- helpers

const norm = (s: string) => ` ${s.toLowerCase().replace(/[’']/g, '').replace(/[^a-z0-9+#.%৳\-/ ]+/g, ' ').replace(/\s+/g, ' ')} `;

function escapeRe(s: string): string {
  return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

/** Occurrences of a term as a whole word or phrase, allowing a plural "s". */
export function countTerm(haystack: string, term: string): number {
  const re = new RegExp(`(?<![a-z0-9])${escapeRe(term.toLowerCase())}s?(?![a-z0-9])`, 'g');
  return (haystack.match(re) || []).length;
}

function uniq<T>(list: T[]): T[] {
  return [...new Set(list)];
}

// ----------------------------------------------------------------- report

export interface TermRow {
  term: string;
  jd: number;
  cv: number;
}

export interface Check {
  id: string;
  label: string;
  ok: boolean;
  /** 'warn' checks are advice; 'fail' checks block ATS parsing or screening. */
  level: 'fail' | 'warn';
  detail: string;
}

export interface LocalReport {
  matchRate: number;
  parts: { hard: number; title: number; soft: number; other: number };
  hardSkills: TermRow[];
  softSkills: TermRow[];
  otherKeywords: TermRow[];
  jobTitle: string;
  titleFound: boolean;
  searchability: Check[];
  recruiterTips: Check[];
  wordCount: number;
}

/** Best guess at the job title: an explicit label, else the first short line. */
export function guessJobTitle(jd: string): string {
  const labelled = jd.match(/(?:job\s*title|position|designation|role)\s*[:\-–]\s*([^\n]{3,80})/i);
  if (labelled) return labelled[1].trim().replace(/[.;,]+$/, '');
  const first = jd.split('\n').map((l) => l.trim()).find((l) => l.length >= 3 && l.length <= 70 && !/[.:]$/.test(l));
  return first || '';
}

/** Frequent one- and two-word terms in the job post that are not stopwords. */
function frequentTerms(jdNorm: string, exclude: Set<string>): string[] {
  const words = jdNorm.trim().split(' ').filter(Boolean);
  const counts = new Map<string, number>();
  const bump = (t: string) => counts.set(t, (counts.get(t) || 0) + 1);
  for (let i = 0; i < words.length; i++) {
    const w = words[i];
    if (w.length > 2 && !STOP.has(w) && !/^\d+$/.test(w)) bump(w);
    const n = words[i + 1];
    if (n && !STOP.has(w) && !STOP.has(n) && w.length > 2 && n.length > 2 && !/\d/.test(w + n)) bump(`${w} ${n}`);
  }
  return [...counts.entries()]
    .filter(([t, c]) => c >= 2 && !exclude.has(t) && ![...exclude].some((e) => e.includes(t) || t.includes(e)))
    .sort((a, b) => b[1] - a[1] || b[0].split(' ').length - a[0].split(' ').length)
    .map(([t]) => t)
    .slice(0, 12);
}

const coverage = (rows: TermRow[]) => (rows.length ? rows.filter((r) => r.cv > 0).length / rows.length : 1);

export function analyse(cvRaw: string, jdRaw: string, titleOverride?: string): LocalReport {
  const cv = norm(cvRaw);
  const jd = norm(jdRaw);

  const rowsFor = (terms: string[]): TermRow[] =>
    uniq(terms.filter((t) => countTerm(jd, t) > 0))
      .map((term) => ({ term, jd: countTerm(jd, term), cv: countTerm(cv, term) }))
      .sort((a, b) => Number(a.cv > 0) - Number(b.cv > 0) || b.jd - a.jd);

  const hardSkills = rowsFor(HARD_SKILLS);
  const softSkills = rowsFor(SOFT_SKILLS);
  const known = new Set([...hardSkills, ...softSkills].map((r) => r.term));
  const otherKeywords = frequentTerms(jd, known)
    .map((term) => ({ term, jd: countTerm(jd, term), cv: countTerm(cv, term) }))
    .sort((a, b) => Number(a.cv > 0) - Number(b.cv > 0) || b.jd - a.jd);

  const jobTitle = (titleOverride || guessJobTitle(jdRaw)).trim();
  const titleWords = norm(jobTitle).trim().split(' ').filter((w) => w.length > 2 && !STOP.has(w));
  const titleFound = jobTitle ? countTerm(cv, norm(jobTitle).trim()) > 0 : false;
  const titlePartial = titleWords.length ? titleWords.filter((w) => countTerm(cv, w) > 0).length / titleWords.length : 0;
  const titleScore = !jobTitle ? 1 : titleFound ? 1 : titlePartial * 0.6;

  // Weighted like Jobscan: hard skills first. Empty groups count as covered.
  const parts = { hard: coverage(hardSkills), title: titleScore, soft: coverage(softSkills), other: coverage(otherKeywords) };
  const matchRate = Math.round(100 * (parts.hard * 0.5 + parts.title * 0.15 + parts.soft * 0.15 + parts.other * 0.2));

  // ------------------------------------------------------ searchability
  const lines = cvRaw.split('\n').map((l) => l.trim()).filter(Boolean);
  const words = cvRaw.trim().split(/\s+/).filter(Boolean);
  const heading = (re: RegExp) => lines.some((l) => l.length < 40 && re.test(l));
  const hasEmail = /[\w.+-]+@[\w-]+(\.[\w-]+)+/.test(cvRaw);
  const hasPhone = /(\+?88)?[\s-]?0?1[3-9]\d{2}[\s-]?\d{3}[\s-]?\d{3}|\+?\d[\d\s().-]{8,}\d/.test(cvRaw);
  const hasLinkedIn = /linkedin\.com\//i.test(cvRaw);
  const hasExp = heading(/^(work\s+|professional\s+|relevant\s+)?experience|^employment|^internships?$/i);
  const hasEdu = heading(/^education|^academic/i);
  const hasSkills = heading(/skills|competencies/i);
  const dateStyles = new Set<string>();
  if (/\b(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\.?\s+\d{4}\b/i.test(cvRaw)) dateStyles.add('month');
  if (/\b\d{1,2}\/\d{4}\b/.test(cvRaw)) dateStyles.add('numeric');
  const hasDates = /\b(19|20)\d{2}\b/.test(cvRaw);

  const searchability: Check[] = [
    { id: 'email', label: 'Email address', ok: hasEmail, level: 'fail', detail: hasEmail ? 'Found.' : 'Add a professional email at the top so recruiters can reach you.' },
    { id: 'phone', label: 'Phone number', ok: hasPhone, level: 'fail', detail: hasPhone ? 'Found.' : 'Add a phone number (with +880) to your header.' },
    { id: 'linkedin', label: 'LinkedIn profile', ok: hasLinkedIn, level: 'warn', detail: hasLinkedIn ? 'Found.' : 'Add your LinkedIn URL. Most recruiters check it.' },
    { id: 'exp', label: 'Experience section', ok: hasExp, level: 'fail', detail: hasExp ? 'Standard heading found.' : 'Use a plain "Experience" heading so the ATS can find your roles.' },
    { id: 'edu', label: 'Education section', ok: hasEdu, level: 'fail', detail: hasEdu ? 'Standard heading found.' : 'Use a plain "Education" heading.' },
    { id: 'skills', label: 'Skills section', ok: hasSkills, level: 'warn', detail: hasSkills ? 'Found.' : 'Add a "Skills" section listing the tools and skills from the post.' },
    {
      id: 'title', label: 'Job title match', ok: !jobTitle || titleFound, level: 'warn',
      detail: !jobTitle ? 'No job title detected in the post.' : titleFound ? `"${jobTitle}" appears in your CV.` : `Use the exact title "${jobTitle}" in your summary or headline. ATS searches often start with the title.`,
    },
    {
      id: 'dates', label: 'Dates', ok: hasDates && dateStyles.size <= 1, level: 'warn',
      detail: !hasDates ? 'Add start and end dates (e.g. "Jan 2024 – Apr 2024") to each role.' : dateStyles.size > 1 ? 'Mixed date styles. Pick one, e.g. "Jan 2024".' : 'Dates found in one consistent style.',
    },
  ];

  // ------------------------------------------------------ recruiter tips
  const bulletLines = lines.filter((l) => l.length > 25 && !/^(education|experience|skills|summary|awards?)/i.test(l));
  // A number that is a result, not a year, date range or phone number.
  const measurable = bulletLines.filter((l) => {
    const stripped = l
      .replace(/[\w.+-]+@[\w-]+(\.[\w-]+)+/g, '')
      .replace(/\+?\d[\d\s().-]{8,}\d/g, '')
      .replace(/\b(19|20)\d{2}\b/g, '');
    return /\d|%|৳|\btk\b|\bbdt\b/i.test(stripped);
  }).length;
  const avoidFound = AVOID.filter((p) => countTerm(cv, p) > 0);
  const pronouns = (cvRaw.match(/\b(I|me|my|myself)\b/g) || []).length;
  const wordCount = words.length;

  const recruiterTips: Check[] = [
    {
      id: 'metrics', label: 'Measurable results', ok: measurable >= 3, level: 'warn',
      detail: `${measurable} line${measurable === 1 ? '' : 's'} with a number. Aim for at least 3, e.g. "cut review time by 15%" or "reached 900+ students".`,
    },
    {
      id: 'length', label: 'Word count', ok: wordCount >= 250 && wordCount <= 800, level: 'warn',
      detail: `${wordCount} words. ${wordCount < 250 ? 'Too thin: add results and activities.' : wordCount > 800 ? 'Long for a student or early-career CV: keep it to one page.' : 'A good length for one page.'}`,
    },
    {
      id: 'avoid', label: 'Words to avoid', ok: avoidFound.length === 0, level: 'warn',
      detail: avoidFound.length ? `Replace filler like ${avoidFound.slice(0, 4).map((p) => `"${p}"`).join(', ')} with what you achieved.` : 'No filler phrases found.',
    },
    {
      id: 'pronouns', label: 'Personal pronouns', ok: pronouns <= 2, level: 'warn',
      detail: pronouns <= 2 ? 'Written in the standard implied first person.' : `"I", "me" or "my" appear ${pronouns} times. Start bullets with a verb instead.`,
    },
  ];

  return { matchRate, parts, hardSkills, softSkills, otherKeywords, jobTitle, titleFound, searchability, recruiterTips, wordCount };
}
