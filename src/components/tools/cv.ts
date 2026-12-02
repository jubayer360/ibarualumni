import { escapeHtml } from './ui';
import { StudentSession } from '../../lib/session';

export interface CvEntry {
  title: string; // degree / job title / role
  org: string; // institution / company / club
  location: string;
  start: string;
  end: string;
  /** One bullet per line. */
  details: string;
}

export interface CvData {
  name: string;
  headline: string;
  email: string;
  phone: string;
  location: string;
  links: string;
  summary: string;
  education: CvEntry[];
  experience: CvEntry[];
  activities: CvEntry[];
  /** One group per line, e.g. "Tools: Excel, Power BI, SQL". */
  skills: string;
  /** One per line. */
  awards: string;
  /** Design (see cvTemplates.ts). Older drafts have none and get Classic. */
  templateId?: string;
  accentId?: string;
}

export type CvSectionKey = 'education' | 'experience' | 'activities';

export const SECTION_LABELS: Record<CvSectionKey, { heading: string; title: string; org: string; titlePh: string; orgPh: string }> = {
  education: { heading: 'Education', title: 'Degree', org: 'Institution', titlePh: 'BBA, Major in Finance', orgPh: 'Institute of Business Administration, University of Rajshahi' },
  experience: { heading: 'Experience', title: 'Role', org: 'Organization', titlePh: 'Intern, Brand Marketing', orgPh: 'Company name' },
  activities: { heading: 'Leadership & Activities', title: 'Role', org: 'Club, competition or project', titlePh: 'Campus Ambassador', orgPh: 'Organization' },
};

export const emptyEntry = (): CvEntry => ({ title: '', org: '', location: '', start: '', end: '', details: '' });

export function initialCv(session: StudentSession | null): CvData {
  return {
    name: session?.displayName || '',
    headline: session?.headline || '',
    email: session?.email || '',
    phone: session?.phone || '',
    location: [session?.district, 'Bangladesh'].filter(Boolean).join(', '),
    links: session?.linkedinUrl || '',
    summary: '',
    education: [
      { title: 'Bachelor of Business Administration (BBA)', org: 'Institute of Business Administration, University of Rajshahi', location: 'Rajshahi', start: '', end: '', details: 'CGPA: ' },
    ],
    experience: (session?.employment || []).map((e) => ({
      title: e.job_title,
      org: e.organization_name,
      location: '',
      start: e.start_year,
      end: e.is_current ? 'Present' : e.end_year,
      details: '',
    })),
    activities: [],
    skills: '',
    awards: '',
  };
}

const lines = (text: string) => text.split('\n').map((l) => l.replace(/^\s*[-•*]\s*/, '').trim()).filter(Boolean);
const span = (e: CvEntry) => [e.start, e.end].filter(Boolean).join(' – ');
const filled = (list: CvEntry[]) => list.filter((e) => e.title.trim() || e.org.trim());

/** Plain text in reading order: what an ATS parser sees. Also feeds the ATS checker. */
export function cvToText(cv: CvData): string {
  const out: string[] = [cv.name, cv.headline, [cv.email, cv.phone, cv.location, ...lines(cv.links)].filter(Boolean).join(' | ')];
  if (cv.summary.trim()) out.push('', 'SUMMARY', cv.summary.trim());
  (['education', 'experience', 'activities'] as CvSectionKey[]).forEach((key) => {
    const list = filled(cv[key]);
    if (!list.length) return;
    out.push('', SECTION_LABELS[key].heading.toUpperCase());
    list.forEach((e) => {
      out.push([e.title, e.org].filter(Boolean).join(', ') + (span(e) ? ` (${span(e)})` : '') + (e.location ? `, ${e.location}` : ''));
      lines(e.details).forEach((l) => out.push(`- ${l}`));
    });
  });
  if (cv.skills.trim()) out.push('', 'SKILLS', ...lines(cv.skills));
  if (cv.awards.trim()) out.push('', 'AWARDS & CERTIFICATIONS', ...lines(cv.awards).map((l) => `- ${l}`));
  return out.join('\n').trim();
}

/**
 * Single column, standard headings, real text, no tables or images: the
 * layout applicant tracking systems parse most reliably.
 */
export function cvToHtml(cv: CvData): string {
  const h = escapeHtml;
  const contact = [cv.email, cv.phone, cv.location, ...lines(cv.links)].filter(Boolean).map(h).join('<span class="sep">|</span>');
  const section = (title: string, body: string) => (body ? `<section><h2>${h(title)}</h2>${body}</section>` : '');
  const entries = (list: CvEntry[]) =>
    filled(list)
      .map((e) => {
        const bullets = lines(e.details);
        return `<div class="entry">
          <div class="row"><span class="title">${h(e.title)}${e.title && e.org ? ', ' : ''}<span class="org">${h(e.org)}</span></span><span class="date">${h(span(e))}</span></div>
          ${e.location ? `<div class="loc">${h(e.location)}</div>` : ''}
          ${bullets.length ? `<ul>${bullets.map((b) => `<li>${h(b)}</li>`).join('')}</ul>` : ''}
        </div>`;
      })
      .join('');
  const skills = lines(cv.skills)
    .map((l) => {
      const i = l.indexOf(':');
      return i > 0 ? `<p><strong>${h(l.slice(0, i))}:</strong>${h(l.slice(i + 1))}</p>` : `<p>${h(l)}</p>`;
    })
    .join('');
  const awards = lines(cv.awards);

  return `<main class="cv">
    <header><h1>${h(cv.name || 'Your Name')}</h1>${cv.headline ? `<p class="headline">${h(cv.headline)}</p>` : ''}<p class="contact">${contact}</p></header>
    ${section('Summary', cv.summary.trim() ? `<p>${h(cv.summary.trim())}</p>` : '')}
    ${section(SECTION_LABELS.education.heading, entries(cv.education))}
    ${section(SECTION_LABELS.experience.heading, entries(cv.experience))}
    ${section(SECTION_LABELS.activities.heading, entries(cv.activities))}
    ${section('Skills', skills)}
    ${section('Awards & Certifications', awards.length ? `<ul>${awards.map((a) => `<li>${h(a)}</li>`).join('')}</ul>` : '')}
  </main>`;
}

export const CV_CSS = `
  @page { size: A4; margin: 14mm 16mm; }
  * { box-sizing: border-box; }
  body { margin: 0; font-family: Calibri, Carlito, Arial, Helvetica, sans-serif; color: #111; font-size: 10.5pt; line-height: 1.35; }
  .cv { max-width: 178mm; margin: 0 auto; }
  header { text-align: center; margin-bottom: 8pt; }
  h1 { font-size: 20pt; margin: 0; letter-spacing: 0.5pt; }
  .headline { margin: 2pt 0 0; font-size: 11pt; }
  .contact { margin: 3pt 0 0; font-size: 9.5pt; }
  .sep { margin: 0 6pt; color: #666; }
  section { margin-top: 9pt; }
  h2 { font-size: 11pt; text-transform: uppercase; letter-spacing: 0.8pt; border-bottom: 1px solid #111; padding-bottom: 1.5pt; margin: 0 0 5pt; }
  .entry { margin-bottom: 6pt; page-break-inside: avoid; }
  .row { display: flex; justify-content: space-between; gap: 10pt; }
  .title { font-weight: 700; }
  .org { font-weight: 400; }
  .date { white-space: nowrap; }
  .loc { font-size: 9.5pt; color: #333; }
  ul { margin: 2pt 0 0; padding-left: 14pt; }
  li { margin: 1pt 0; }
  p { margin: 0 0 2pt; }
`;
