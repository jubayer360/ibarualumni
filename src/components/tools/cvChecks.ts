import { AVOID } from './atsLocal';
import { CvData, CvSectionKey, cvToText } from './cv';

/**
 * Live content checks for the CV builder, modelled on the content scores in
 * Rezi and Enhancv and on standard recruiter advice: every bullet should open
 * with an action verb, show a result (ideally a number), stay one or two
 * lines long, and avoid pronouns and filler.
 */

export type CheckLevel = 'good' | 'fix' | 'tip';

export interface BulletIssue {
  section: CvSectionKey;
  entry: string;
  bullet: string;
  problems: string[];
}

export interface CvReport {
  score: number; // 0-100
  checks: Array<{ level: CheckLevel; label: string; detail?: string }>;
  bullets: BulletIssue[];
  bulletCount: number;
}

const WEAK_OPENERS = /^(responsible for|in charge of|worked on|working on|helped|helping|assisted|assisting|duties included|tasked with|involved in|participated in|was |were |did |handled)/i;
const PRONOUNS = /\b(i|me|my|we|our|us)\b/i;
const NUMBER = /(\d+(\.\d+)?\s?%|৳|tk\.?\s?\d|\$\s?\d|\b\d{1,3}(,\d{3})+\b|\b\d+(\.\d+)?\s?(k|m|bn|lac|lakh|crore|x)\b|\b\d+\+?\b)/i;
const YEAR_ONLY = /\b(19|20)\d{2}\b/g;

export const STRONG_VERBS = ['Led', 'Built', 'Launched', 'Increased', 'Reduced', 'Analysed', 'Designed', 'Organised', 'Negotiated', 'Delivered', 'Managed', 'Grew', 'Created', 'Improved', 'Coordinated', 'Presented'];

const lines = (s: string) => s.split('\n').map((l) => l.replace(/^[-•*\s]+/, '').trim()).filter(Boolean);

export function checkCv(cv: CvData): CvReport {
  const checks: CvReport['checks'] = [];
  const bullets: BulletIssue[] = [];
  let bulletCount = 0;
  let goodBullets = 0;

  for (const key of ['experience', 'activities'] as CvSectionKey[]) {
    for (const e of cv[key]) {
      for (const b of lines(e.details)) {
        bulletCount++;
        const words = b.split(/\s+/).length;
        const problems: string[] = [];
        if (WEAK_OPENERS.test(b)) problems.push('Starts weakly: open with an action verb (Led, Built, Increased…)');
        if (!NUMBER.test(b.replace(YEAR_ONLY, ''))) problems.push('No number: add a result, size or count');
        if (PRONOUNS.test(b)) problems.push('Drop "I", "my" and "we"');
        if (words > 32) problems.push(`Long (${words} words): keep it to one or two lines`);
        else if (words < 5) problems.push('Very short: say what you did and the result');
        const filler = AVOID.filter((p) => b.toLowerCase().includes(p));
        if (filler.length) problems.push(`Filler: "${filler[0]}"`);
        if (problems.length) bullets.push({ section: key, entry: e.title || e.org || 'Untitled', bullet: b, problems });
        else goodBullets++;
      }
    }
  }

  const add = (ok: boolean, label: string, fixLabel: string, detail?: string, level: CheckLevel = 'fix') =>
    checks.push(ok ? { level: 'good', label } : { level, label: fixLabel, detail });

  const words = cvToText(cv).split(/\s+/).filter(Boolean).length;
  const linked = /linkedin\.com\//i.test(cv.links);
  const summaryWords = cv.summary.trim() ? cv.summary.trim().split(/\s+/).length : 0;
  const hasExp = cv.experience.some((e) => e.title || e.org) || cv.activities.some((e) => e.title || e.org);
  const datesOk = [...cv.education, ...cv.experience, ...cv.activities].filter((e) => e.title || e.org).every((e) => e.start || e.end);
  const skillsCount = cv.skills.split(/[\n,;:]/).filter((s) => s.trim()).length;

  add(!!cv.email.trim() && !!cv.phone.trim(), 'Email and phone are there', 'Add your email and phone');
  add(linked, 'LinkedIn link included', 'Add your LinkedIn URL', 'Most recruiters check it.', 'tip');
  add(summaryWords >= 20 && summaryWords <= 70, 'Summary is a good length', summaryWords ? `Summary is ${summaryWords} words: aim for 20 to 70` : 'Add a two or three line summary', undefined, 'tip');
  add(hasExp, 'Experience or activities listed', 'Add internships, projects or club roles');
  add(bulletCount >= 3, `${bulletCount} bullet points`, 'Add bullet points under your roles', 'Two to five per role, each one a result.');
  add(datesOk, 'Every entry has dates', 'Some entries have no dates', 'Applicant tracking systems use dates to work out experience.');
  add(skillsCount >= 5, 'Skills section is filled', 'List at least five skills', 'Use the exact tool and skill names from job posts.');
  add(words >= 200 && words <= 750, `${words} words: fits one page`, words < 200 ? `Only ${words} words: add more detail` : `${words} words: trim to one page`, undefined, words < 200 ? 'fix' : 'tip');

  const sectionScore = checks.filter((c) => c.level === 'good').length / checks.length;
  const bulletScore = bulletCount ? goodBullets / bulletCount : 0;
  const score = Math.round((sectionScore * 0.5 + bulletScore * 0.5) * 100);
  return { score, checks, bullets, bulletCount };
}
