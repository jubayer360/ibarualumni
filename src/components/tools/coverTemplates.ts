/**
 * Cover page templates. PLACEHOLDERS: replace or add entries in TEMPLATES
 * when the official formats arrive. Each template is plain HTML + CSS for one
 * A4 page, filled from the fields below, so a new format is one object here.
 *
 * - `fields`: which inputs the form shows (keys of CoverValues).
 * - `html(v, ctx)`: the page body. Always pass user text through `ctx.esc`.
 * - `css`: page styles. The page box is `.page` (210mm × 297mm).
 */
import type React from 'react';
import { escapeHtml } from './ui';

export interface CoverValues {
  kind: string; // "Assignment" / "Report" / "Term Paper"
  title: string;
  /** Optional line under the title. */
  subtitle?: string;
  courseTitle: string;
  courseCode: string;
  submittedToName: string;
  submittedToDesignation: string;
  studentName: string;
  studentId: string;
  batch: string;
  groupMembers: string; // one per line
  date: string;
  institute: string;
  university: string;
  /** Optional extras printed at the foot of the page. */
  wordCount?: string;
  declaration?: string; // 'yes' to print the declaration of originality
}

export type FieldKey = keyof CoverValues;

export interface Background {
  id: string;
  label: string;
  /** CSS for .page background / decoration. */
  css: string;
  /** Inline style for the small page thumbnail in the picker (34 × 48 px). */
  thumb: React.CSSProperties;
}

/*
 * One family of backgrounds: the same IBA green and a thin gold accent, the
 * same 10 mm margin, and light inks that print cleanly on any printer. Ids of
 * the older backgrounds are kept so saved drafts still open.
 */
const G = '#11663c';
const GOLD = '#b08d3a';
const corner = (pos: string) => `linear-gradient(${G},${G}) ${pos}/22mm 1.6pt no-repeat, linear-gradient(${G},${G}) ${pos}/1.6pt 22mm no-repeat`;

export const BACKGROUNDS: Background[] = [
  {
    id: 'plain',
    label: 'Plain',
    css: '.page{background:#fff;}',
    thumb: { background: '#fff' },
  },
  {
    id: 'frame',
    label: 'Classic frame',
    css: `.page{background:#fff;}
      .page::before,.page::after{content:"";position:absolute;pointer-events:none;}
      .page::before{inset:10mm;border:1.4pt solid ${G};}
      .page::after{inset:11.6mm;border:0.5pt solid ${G};}`,
    thumb: { background: '#fff', boxShadow: `inset 0 0 0 2px #fff, inset 0 0 0 3px ${G}, inset 0 0 0 4px #fff, inset 0 0 0 4.5px ${G}` },
  },
  {
    id: 'band',
    label: 'Header band',
    css: `.page{background:linear-gradient(${G},${G}) top/100% 12mm no-repeat, linear-gradient(${GOLD},${GOLD}) 0 12mm/100% 1.2mm no-repeat, linear-gradient(${G},${G}) bottom/100% 5mm no-repeat, #fff;}
      .page{padding-top:30mm;}`,
    thumb: { background: `linear-gradient(${G},${G}) top/100% 5px no-repeat, linear-gradient(${GOLD},${GOLD}) 0 5px/100% 1px no-repeat, linear-gradient(${G},${G}) bottom/100% 2px no-repeat, #fff` },
  },
  {
    id: 'navy',
    label: 'Side bar',
    css: `.page{background:linear-gradient(90deg, ${G} 0 10mm, ${GOLD} 10mm 11.2mm, #fff 11.2mm);}
      .page{padding-left:30mm;}`,
    thumb: { background: `linear-gradient(90deg, ${G} 0 4px, ${GOLD} 4px 5px, #fff 5px)` },
  },
  {
    id: 'soft',
    label: 'Corner marks',
    css: `.page{background:#fff;}
      .page::before{content:"";position:absolute;inset:10mm;pointer-events:none;background:${corner('top left')}, ${corner('top right')}, ${corner('bottom left')}, ${corner('bottom right')};}`,
    thumb: {
      background: ['top 3px left 3px', 'top 3px right 3px', 'bottom 3px left 3px', 'bottom 3px right 3px']
        .map((pos) => `linear-gradient(${G},${G}) ${pos}/7px 1.5px no-repeat, linear-gradient(${G},${G}) ${pos}/1.5px 7px no-repeat`)
        .join(', ') + ', #fff',
    },
  },
  {
    id: 'tint',
    label: 'Soft tint',
    css: `.page{background:#f3f8f5;}
      .page::before{content:"";position:absolute;inset:10mm;border:0.6pt solid ${G}99;pointer-events:none;}`,
    thumb: { background: '#f3f8f5', boxShadow: `inset 0 0 0 3px #f3f8f5, inset 0 0 0 3.6px ${G}99` },
  },
];

/** The member's own uploaded design, used as a full-page background. */
export function customBackground(imageUrl: string): Background {
  const url = imageUrl.replace(/["\\]/g, '');
  return {
    id: 'custom',
    label: 'My design',
    css: `.page{background:#fff url("${url}") center/100% 100% no-repeat;}`,
    thumb: { background: `#fff url("${url}") center/100% 100% no-repeat` },
  };
}

/** Extra CSS when the member's design is dark and the text should be white. */
export const LIGHT_TEXT_CSS = `
  body, .page { color: #fff; }
  .muted, .uni { color: #e5e7eb; }
  .kind, .box h3, .members h3, .to h3 { color: #fff !important; }
  .box { background: rgba(0,0,0,0.35) !important; border-color: rgba(255,255,255,0.5) !important; }
  .head { border-bottom-color: #fff !important; }
  .rule { background: #fff !important; }
  .members td { border-bottom-color: rgba(255,255,255,0.4) !important; }
`;

export interface CoverTemplate {
  id: string;
  name: string;
  fields: FieldKey[];
  html: (v: CoverValues, ctx: { esc: (s: string) => string; logo: string }) => string;
  css: string;
}

const lines = (s: string) => s.split('\n').map((l) => l.trim()).filter(Boolean);

const BASE_CSS = `
  @page { size: A4; margin: 0; }
  * { box-sizing: border-box; }
  html, body { margin: 0; padding: 0; }
  body { font-family: "Times New Roman", Times, serif; color: #111; }
  .page { position: relative; width: 210mm; height: 297mm; padding: 24mm 22mm; overflow: hidden; display: flex; flex-direction: column; align-items: center; text-align: center; }
  .logo { width: 30mm; height: 30mm; object-fit: contain; }
  .muted { color: #444; }
  .subtitle { font-size: 14pt; font-style: italic; color: #333; margin-top: 2mm; max-width: 160mm; }
  .extras { width: 100%; margin-top: 6mm; font-size: 9.5pt; line-height: 1.4; text-align: left; color: #222; }
  .extras .wc { text-align: right; font-size: 10.5pt; margin-bottom: 2mm; }
  .extras .decl { border-top: 0.5pt solid #999; padding-top: 2.5mm; }
  .extras .sign { display: flex; justify-content: space-between; gap: 10mm; margin-top: 7mm; }
  .extras .sign span { flex: 1; border-top: 0.5pt solid #444; padding-top: 1mm; font-size: 9pt; }
  table.meta { border-collapse: collapse; margin: 0 auto; text-align: left; font-size: 12.5pt; }
  table.meta td { padding: 2.5pt 6pt; vertical-align: top; }
  table.meta td:first-child { font-weight: 700; white-space: nowrap; }
`;

export const TEMPLATES: CoverTemplate[] = [
  {
    id: 'classic-assignment',
    name: 'Classic assignment',
    fields: ['kind', 'title', 'subtitle', 'courseTitle', 'courseCode', 'submittedToName', 'submittedToDesignation', 'studentName', 'studentId', 'batch', 'date', 'institute', 'university'],
    css: `${BASE_CSS}
      .inst { font-size: 18pt; font-weight: 700; margin-top: 6mm; }
      .uni { font-size: 14pt; margin-top: 1mm; }
      .kind { margin-top: 16mm; font-size: 13pt; letter-spacing: 3pt; text-transform: uppercase; color: #11663c; font-weight: 700; }
      .title { font-size: 22pt; font-weight: 700; margin-top: 4mm; line-height: 1.25; max-width: 150mm; }
      .course { margin-top: 6mm; font-size: 13pt; }
      .boxes { display: flex; gap: 10mm; width: 100%; margin-top: auto; text-align: left; }
      .box { flex: 1; border: 1px solid #999; border-radius: 3mm; padding: 5mm 6mm; font-size: 12pt; line-height: 1.5; background: rgba(255,255,255,0.85); }
      .box h3 { margin: 0 0 2mm; font-size: 12pt; text-transform: uppercase; letter-spacing: 1pt; color: #11663c; }
      .date { margin-top: 10mm; font-size: 12.5pt; }
    `,
    html: (v, { esc, logo }) => `
      <img class="logo" src="${logo}" alt="" />
      <div class="inst">${esc(v.institute)}</div>
      <div class="uni">${esc(v.university)}</div>
      <div class="kind">${esc(v.kind)}</div>
      <div class="title">${esc(v.title || 'Title of the assignment')}</div>${v.subtitle ? `<div class=\"subtitle\">${esc(v.subtitle)}</div>` : ''}
      <div class="course">${esc(v.courseTitle)}${v.courseCode ? ` <span class="muted">(${esc(v.courseCode)})</span>` : ''}</div>
      <div class="boxes">
        <div class="box"><h3>Submitted to</h3><strong>${esc(v.submittedToName)}</strong><br/>${esc(v.submittedToDesignation)}<br/>${esc(v.institute)}<br/>${esc(v.university)}</div>
        <div class="box"><h3>Submitted by</h3><strong>${esc(v.studentName)}</strong><br/>${v.studentId ? `ID: ${esc(v.studentId)}<br/>` : ''}${v.batch ? `${esc(v.batch)}<br/>` : ''}${esc(v.institute)}</div>
      </div>
      <div class="date">Date of submission: <strong>${esc(v.date)}</strong></div>
    `,
  },
  {
    id: 'group-report',
    name: 'Group report',
    fields: ['kind', 'title', 'subtitle', 'courseTitle', 'courseCode', 'submittedToName', 'submittedToDesignation', 'groupMembers', 'batch', 'date', 'institute', 'university'],
    css: `${BASE_CSS}
      .page { text-align: left; align-items: stretch; }
      .head { display: flex; align-items: center; gap: 6mm; padding-bottom: 5mm; border-bottom: 1.5pt solid #11663c; }
      .head .logo { width: 22mm; height: 22mm; }
      .head .inst { font-size: 16pt; font-weight: 700; }
      .head .uni { font-size: 12pt; }
      .kind { margin-top: 26mm; font-size: 12pt; letter-spacing: 3pt; text-transform: uppercase; color: #11663c; font-weight: 700; }
      .title { font-size: 26pt; font-weight: 700; margin-top: 3mm; line-height: 1.2; }
      .course { margin-top: 5mm; font-size: 13pt; }
      .members { margin-top: auto; font-size: 12pt; }
      .members h3, .to h3 { margin: 0 0 2mm; font-size: 11.5pt; text-transform: uppercase; letter-spacing: 1pt; color: #11663c; }
      .members table { border-collapse: collapse; width: 100%; }
      .members td { border-bottom: 0.5pt solid #bbb; padding: 2pt 0; }
      .to { margin-top: 8mm; font-size: 12pt; line-height: 1.5; }
      .date { margin-top: 6mm; font-size: 12pt; }
    `,
    html: (v, { esc, logo }) => `
      <div class="head"><img class="logo" src="${logo}" alt="" /><div><div class="inst">${esc(v.institute)}</div><div class="uni">${esc(v.university)}</div></div></div>
      <div class="kind">${esc(v.kind)}</div>
      <div class="title">${esc(v.title || 'Title of the report')}</div>${v.subtitle ? `<div class=\"subtitle\">${esc(v.subtitle)}</div>` : ''}
      <div class="course">${esc(v.courseTitle)}${v.courseCode ? ` · ${esc(v.courseCode)}` : ''}</div>
      <div class="members"><h3>Prepared by${v.batch ? ` · ${esc(v.batch)}` : ''}</h3>
        <table>${lines(v.groupMembers).map((m) => `<tr><td>${esc(m)}</td></tr>`).join('') || '<tr><td>Name, ID</td></tr>'}</table>
      </div>
      <div class="to"><h3>Submitted to</h3><strong>${esc(v.submittedToName)}</strong><br/>${[v.submittedToDesignation, v.institute].filter(Boolean).map(esc).join(', ')}</div>
      <div class="date">Date of submission: <strong>${esc(v.date)}</strong></div>
    `,
  },
  {
    id: 'minimal',
    name: 'Minimal',
    fields: ['kind', 'title', 'subtitle', 'courseTitle', 'courseCode', 'submittedToName', 'submittedToDesignation', 'studentName', 'studentId', 'batch', 'date', 'institute', 'university'],
    css: `${BASE_CSS}
      body { font-family: Calibri, Carlito, Arial, sans-serif; }
      .page { justify-content: center; }
      .kind { font-size: 11pt; letter-spacing: 4pt; text-transform: uppercase; color: #555; }
      .title { font-size: 28pt; font-weight: 700; margin: 5mm 0 4mm; line-height: 1.2; max-width: 160mm; }
      .rule { width: 30mm; height: 1.5pt; background: #11663c; margin: 4mm auto 8mm; }
      .course { font-size: 13pt; margin-bottom: 18mm; }
      .foot { position: absolute; bottom: 24mm; left: 22mm; right: 22mm; display: flex; justify-content: space-between; text-align: left; font-size: 11.5pt; line-height: 1.5; }
      .foot .logo { width: 16mm; height: 16mm; }
    `,
    html: (v, { esc, logo }) => `
      <div class="kind">${esc(v.kind)}</div>
      <div class="title">${esc(v.title || 'Title')}</div>${v.subtitle ? `<div class=\"subtitle\">${esc(v.subtitle)}</div>` : ''}
      <div class="rule"></div>
      <div class="course">${esc(v.courseTitle)}${v.courseCode ? ` (${esc(v.courseCode)})` : ''}</div>
      <table class="meta">
        <tr><td>Submitted to</td><td>${esc(v.submittedToName)}${v.submittedToDesignation ? `, ${esc(v.submittedToDesignation)}` : ''}</td></tr>
        <tr><td>Submitted by</td><td>${esc(v.studentName)}${v.studentId ? `, ID ${esc(v.studentId)}` : ''}</td></tr>
        ${v.batch ? `<tr><td>Batch</td><td>${esc(v.batch)}</td></tr>` : ''}
        <tr><td>Date</td><td>${esc(v.date)}</td></tr>
      </table>
      <div class="foot"><div><strong>${esc(v.institute)}</strong><br/>${esc(v.university)}</div><img class="logo" src="${logo}" alt="" /></div>
    `,
  },
];

/** For a finished design the member made elsewhere: their image is the whole page, no text on top. */
TEMPLATES.push({
  id: 'own-design',
  name: 'My design only',
  fields: [],
  css: BASE_CSS,
  html: () => '',
});

export const FIELD_LABELS: Record<FieldKey, { label: string; placeholder?: string; multiline?: boolean }> = {
  kind: { label: 'Type', placeholder: 'Assignment' },
  title: { label: 'Title', placeholder: 'Impact of Mobile Banking on Rural SMEs' },
  subtitle: { label: 'Subtitle (optional)', placeholder: 'A study of three districts in Rajshahi' },
  courseTitle: { label: 'Course title', placeholder: 'Principles of Marketing' },
  courseCode: { label: 'Course code', placeholder: 'M101' },
  submittedToName: { label: 'Submitted to', placeholder: 'Teacher name' },
  submittedToDesignation: { label: 'Their designation', placeholder: 'Assistant Professor' },
  studentName: { label: 'Your name' },
  studentId: { label: 'Student ID' },
  batch: { label: 'Batch', placeholder: 'BBA 10' },
  groupMembers: { label: 'Group members', placeholder: 'Name, ID (one per line)', multiline: true },
  date: { label: 'Date' },
  institute: { label: 'Institute' },
  university: { label: 'University' },
  wordCount: { label: 'Word count', placeholder: '2,450' },
  declaration: { label: 'Declaration' },
};

/** Word count and a declaration of originality, as many universities ask for on the cover. */
function extrasHtml(v: CoverValues): string {
  const wc = v.wordCount?.trim();
  if (!wc && v.declaration !== 'yes') return '';
  const group = lines(v.groupMembers || '').length > 1;
  return `<div class="extras">${wc ? `<div class="wc">Word count: <strong>${escapeHtml(wc)}</strong></div>` : ''}${v.declaration === 'yes' ? `<div class="decl"><strong>Declaration.</strong> ${group ? 'We declare' : 'I declare'} that this work is ${group ? 'our' : 'my'} own, that all sources used have been acknowledged, and that it has not been submitted for any other course.<div class="sign"><span>Signature</span><span>Date</span></div></div>` : ''}</div>`;
}

export function renderCover(template: CoverTemplate, values: CoverValues, logoUrl: string, background: Background, lightText = false): { html: string; css: string } {
  return {
    html: `<div class="page">${template.html(values, { esc: escapeHtml, logo: logoUrl })}${template.fields.length ? extrasHtml(values) : ''}</div>`,
    css: `${template.css}\n${background.css}\n${lightText ? LIGHT_TEXT_CSS : ''}\n@media print { .page { -webkit-print-color-adjust: exact; print-color-adjust: exact; } }`,
  };
}
