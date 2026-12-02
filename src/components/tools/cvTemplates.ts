/**
 * CV designs. Every template shares the same single-column markup from
 * cvToHtml (real text, standard section headings, no tables, columns, icons
 * or images), so all of them stay readable by applicant tracking systems.
 * Only the styling changes: typeface, header layout, section headings and a
 * restrained accent color, following current recruiter guidance.
 */

export interface CvAccent {
  id: string;
  label: string;
  color: string;
}

export const CV_ACCENTS: CvAccent[] = [
  { id: 'green', label: 'IBA green', color: '#11663c' },
  { id: 'navy', label: 'Navy', color: '#1f3a5f' },
  { id: 'burgundy', label: 'Burgundy', color: '#7a1f2b' },
  { id: 'teal', label: 'Teal', color: '#0f6670' },
  { id: 'charcoal', label: 'Charcoal', color: '#2b2f36' },
];

export interface CvTemplate {
  id: string;
  name: string;
  blurb: string;
  /** Page margins, used for print and the on-screen preview. */
  margin: string;
  /** Whether the accent color shows in this design. */
  usesAccent: boolean;
  css: (accent: string) => string;
}

export const CV_TEMPLATES: CvTemplate[] = [
  {
    id: 'classic',
    name: 'Classic',
    blurb: 'Centered serif header, ruled headings. The traditional business-school format.',
    margin: '14mm 16mm',
    usesAccent: false,
    css: () => `
      body { font-family: Georgia, "Times New Roman", Times, serif; font-size: 10.5pt; }
      h1 { font-size: 21pt; font-weight: 700; letter-spacing: 0.6pt; }
      h2 { font-size: 10.5pt; letter-spacing: 1.2pt; border-bottom: 1px solid #111; }
    `,
  },
  {
    id: 'modern',
    name: 'Modern',
    blurb: 'Left-aligned name in your accent color, clean sans-serif, colored headings.',
    margin: '14mm 16mm',
    usesAccent: true,
    css: (a) => `
      body { font-family: Calibri, Carlito, "Segoe UI", Arial, Helvetica, sans-serif; font-size: 10.5pt; }
      header { text-align: left; margin-bottom: 10pt; }
      h1 { font-size: 25pt; color: ${a}; letter-spacing: 0; font-weight: 700; }
      .headline { font-size: 11.5pt; color: #333; }
      .contact { color: #333; }
      .sep { color: ${a}; }
      h2 { color: ${a}; font-size: 11pt; letter-spacing: 1pt; border-bottom: 1.2pt solid ${a}; }
      .title { color: #111; }
    `,
  },
  {
    id: 'executive',
    name: 'Executive',
    blurb: 'Strong accent rule over a serif name, small-caps headings with a side marker.',
    margin: '12mm 16mm 14mm',
    usesAccent: true,
    css: (a) => `
      body { font-family: Cambria, Georgia, "Times New Roman", serif; font-size: 10.5pt; }
      header { text-align: left; border-top: 5pt solid ${a}; padding-top: 9pt; margin-bottom: 10pt; }
      h1 { font-size: 23pt; letter-spacing: 0.4pt; }
      .headline { font-size: 11.5pt; font-style: italic; color: #333; }
      .contact { color: #333; }
      h2 { font-variant: small-caps; text-transform: none; font-size: 13pt; letter-spacing: 0.6pt; border-bottom: 0;
           border-left: 3.5pt solid ${a}; padding: 0 0 0 6pt; color: ${a}; margin-bottom: 6pt; }
    `,
  },
  {
    id: 'compact',
    name: 'Compact',
    blurb: 'Tighter type and spacing to fit more on one page. Good for longer experience.',
    margin: '10mm 12mm',
    usesAccent: true,
    css: (a) => `
      body { font-family: Arial, Helvetica, sans-serif; font-size: 9.5pt; line-height: 1.3; }
      header { margin-bottom: 5pt; }
      h1 { font-size: 18pt; }
      .headline { font-size: 10pt; }
      .contact { font-size: 9pt; }
      section { margin-top: 6pt; }
      h2 { font-size: 9.5pt; letter-spacing: 1pt; border-bottom: 0; background: ${a}14; color: ${a};
           padding: 2pt 5pt; margin-bottom: 4pt; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
      .entry { margin-bottom: 4pt; }
      ul { margin-top: 1pt; padding-left: 12pt; }
      li { margin: 0; }
    `,
  },
  {
    id: 'minimal',
    name: 'Minimal',
    blurb: 'Light, airy and modern. Gray labels, generous spacing, no rules.',
    margin: '16mm 18mm',
    usesAccent: true,
    css: (a) => `
      body { font-family: "Helvetica Neue", Helvetica, Arial, sans-serif; font-size: 10pt; color: #222; line-height: 1.45; }
      header { text-align: left; margin-bottom: 12pt; }
      h1 { font-size: 26pt; font-weight: 300; letter-spacing: 0.5pt; }
      .headline { font-size: 11pt; color: ${a}; font-weight: 600; margin-top: 3pt; }
      .contact { color: #555; font-size: 9pt; margin-top: 5pt; }
      .sep { color: #bbb; }
      section { margin-top: 12pt; }
      h2 { font-size: 8.5pt; letter-spacing: 2.2pt; color: #777; border-bottom: 0; padding-bottom: 0; margin-bottom: 6pt; font-weight: 700; }
      .entry { margin-bottom: 8pt; }
    `,
  },
];

export function cvTemplateOf(id: string | undefined): CvTemplate {
  return CV_TEMPLATES.find((t) => t.id === id) || CV_TEMPLATES[0];
}

export function cvAccentOf(id: string | undefined): CvAccent {
  return CV_ACCENTS.find((a) => a.id === id) || CV_ACCENTS[0];
}

/** Full print CSS for a template: shared structure, then the design, then page margins. */
export function cvCss(base: string, template: CvTemplate, accent: CvAccent): string {
  return `${base}\n${template.css(accent.color)}\n@page { size: A4; margin: ${template.margin}; }`;
}
