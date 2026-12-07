/**
 * Builds the CV as a real, text-based PDF file and downloads it, with no print
 * dialog and none of the browser's date, URL or page-number headers.
 *
 * Everything is drawn as selectable text in one column, so applicant tracking
 * systems read it exactly like the on-screen preview. Each design from
 * cvTemplates.ts maps to a typeface, header layout and heading style here.
 */
import type { jsPDF as JsPDF } from 'jspdf';
import { CvData, CvEntry, SECTION_LABELS } from './cv';
import { CvAccent, CvTemplate } from './cvTemplates';

const MM = 72 / 25.4;
const A4_W = 595.28;
const A4_H = 841.89;

type Font = 'helvetica' | 'times';
interface Style {
  font: Font;
  size: number;
  lineH: number;
  margin: [number, number, number]; // top, sides, bottom (mm)
  center: boolean;
  nameSize: number;
  nameStyle: 'bold' | 'normal';
  nameColor: string;
  headlineColor: string;
  headlineItalic: boolean;
  topBar: boolean;
  heading: 'rule' | 'side' | 'band' | 'plain';
  headingSize: number;
  headingColor: string;
  ruleColor: string;
  sectionGap: number;
  entryGap: number;
}

function styleFor(t: CvTemplate, a: CvAccent): Style {
  const c = a.color;
  const base: Style = {
    font: 'helvetica', size: 10.5, lineH: 1.3, margin: [14, 16, 14], center: false,
    nameSize: 22, nameStyle: 'bold', nameColor: '#111111', headlineColor: '#333333', headlineItalic: false,
    topBar: false, heading: 'rule', headingSize: 10.5, headingColor: '#111111', ruleColor: '#111111',
    sectionGap: 10, entryGap: 6,
  };
  switch (t.id) {
    case 'modern':
      return { ...base, nameSize: 25, nameColor: c, headingColor: c, ruleColor: c, headingSize: 11 };
    case 'executive':
      return { ...base, font: 'times', margin: [12, 16, 14], nameSize: 23, headlineItalic: true, topBar: true, heading: 'side', headingSize: 12.5, headingColor: c, ruleColor: c };
    case 'compact':
      return { ...base, size: 9.5, lineH: 1.25, margin: [10, 12, 10], nameSize: 18, heading: 'band', headingSize: 9.5, headingColor: c, ruleColor: c, sectionGap: 7, entryGap: 4 };
    case 'minimal':
      return { ...base, size: 10, lineH: 1.4, margin: [16, 18, 16], nameSize: 26, nameStyle: 'normal', headlineColor: c, heading: 'plain', headingSize: 8.5, headingColor: '#777777', sectionGap: 13, entryGap: 8 };
    default: // classic
      return { ...base, font: 'times', center: true, nameSize: 21, heading: 'rule', headingSize: 10.5 };
  }
}

/** The built-in PDF fonts cover Latin-1, so swap typographic marks for safe ones. */
function clean(s: string): string {
  return (s || '')
    .replace(/[–—−]/g, '-')
    .replace(/[‘’‛]/g, "'")
    .replace(/[“”]/g, '"')
    .replace(/[•●▪]/g, '-')
    .replace(/…/g, '...')
    .replace(/[^\x09\x0A\x0D\x20-\x7E\xA0-\xFF]/g, '');
}

const lines = (text: string) => clean(text).split('\n').map((l) => l.replace(/^\s*[-*]\s*/, '').trim()).filter(Boolean);
const span = (e: CvEntry) => [clean(e.start), clean(e.end)].filter(Boolean).join(' - ');
const filled = (list: CvEntry[]) => list.filter((e) => e.title.trim() || e.org.trim());

export async function downloadCvPdf(cv: CvData, template: CvTemplate, accent: CvAccent, fileName: string) {
  const { jsPDF } = await import('jspdf');
  const doc: JsPDF = new jsPDF({ unit: 'pt', format: 'a4', compress: true });
  const s = styleFor(template, accent);
  const top = s.margin[0] * MM;
  const side = s.margin[1] * MM;
  const bottom = A4_H - s.margin[2] * MM;
  const W = A4_W - side * 2;
  const lh = (size: number) => size * s.lineH;
  let y = top;

  doc.setProperties({ title: clean(cv.name || 'CV'), subject: 'Curriculum vitae', creator: 'IBA RU Alumni Network' });

  const ensure = (h: number) => {
    if (y + h > bottom) {
      doc.addPage();
      y = top;
    }
  };
  const setText = (size: number, style: 'normal' | 'bold' | 'italic' = 'normal', color = '#111111') => {
    doc.setFont(s.font, style);
    doc.setFontSize(size);
    doc.setTextColor(color);
  };
  /** Wrapped paragraph; returns nothing, advances y. */
  const para = (text: string, x: number, width: number, size = s.size, style: 'normal' | 'bold' | 'italic' = 'normal', color = '#111111', align: 'left' | 'center' = 'left') => {
    setText(size, style, color);
    const rows: string[] = doc.splitTextToSize(text, width);
    rows.forEach((row) => {
      ensure(lh(size));
      doc.text(row, align === 'center' ? x + width / 2 : x, y + size, { align, baseline: 'alphabetic' });
      y += lh(size);
    });
  };

  // Header
  if (s.topBar) {
    doc.setFillColor(accent.color);
    doc.rect(side, y, W, 5, 'F');
    y += 14;
  }
  const align = s.center ? 'center' : 'left';
  para(clean(cv.name || 'Your Name'), side, W, s.nameSize, s.nameStyle, s.nameColor, align);
  y -= lh(s.nameSize) - s.nameSize * 1.15;
  if (cv.headline.trim()) para(clean(cv.headline), side, W, s.size + 1, s.headlineItalic ? 'italic' : (template.id === 'minimal' ? 'bold' : 'normal'), s.headlineColor, align);
  const contact = [cv.email, cv.phone, cv.location, ...lines(cv.links)].map(clean).filter((v) => v.trim()).join('  |  ');
  if (contact) {
    y += 2;
    para(contact, side, W, s.size - 1, 'normal', '#333333', align);
  }
  y += 4;

  const heading = (title: string) => {
    ensure(s.headingSize * 2 + lh(s.size) * 2);
    y += s.sectionGap;
    const label = s.heading === 'side' ? title : title.toUpperCase();
    setText(s.headingSize, 'bold', s.headingColor);
    if (s.heading === 'band') {
      doc.setFillColor(tint(accent.color, 0.9));
      doc.rect(side, y, W, s.headingSize + 6, 'F');
      doc.text(label, side + 5, y + s.headingSize + 1.5);
      y += s.headingSize + 10;
      return;
    }
    if (s.heading === 'side') {
      doc.setFillColor(accent.color);
      doc.rect(side, y + 1, 3.5, s.headingSize + 2, 'F');
      doc.text(label, side + 10, y + s.headingSize + 1);
      y += s.headingSize + 9;
      return;
    }
    doc.setCharSpace(s.heading === 'plain' ? 1.8 : 0.8);
    doc.text(label, side, y + s.headingSize);
    doc.setCharSpace(0);
    y += s.headingSize + 3;
    if (s.heading === 'rule') {
      doc.setDrawColor(s.ruleColor);
      doc.setLineWidth(template.id === 'modern' ? 1.2 : 0.75);
      doc.line(side, y, side + W, y);
      y += 6;
    } else {
      y += 4;
    }
  };

  const bullets = (items: string[]) => {
    items.forEach((b) => {
      setText(s.size);
      const indent = 12;
      const rows: string[] = doc.splitTextToSize(b, W - indent);
      ensure(lh(s.size));
      doc.setFillColor('#111111');
      doc.circle(side + 4, y + s.size * 0.62, 1.3, 'F');
      rows.forEach((row) => {
        ensure(lh(s.size));
        doc.text(row, side + indent, y + s.size);
        y += lh(s.size);
      });
    });
  };

  const entries = (list: CvEntry[]) => {
    filled(list).forEach((e, i) => {
      if (i) y += s.entryGap;
      ensure(lh(s.size) * 2);
      const date = span(e);
      setText(s.size);
      const dateW = date ? doc.getTextWidth(date) + 12 : 0;
      if (date) doc.text(date, side + W, y + s.size, { align: 'right' });
      const title = clean(e.title.trim());
      const org = clean(e.org.trim());
      setText(s.size, 'bold');
      const titleText = title + (title && org ? ',' : '');
      const titleW = doc.getTextWidth(titleText) + (org ? s.size * 0.5 : 0);
      setText(s.size);
      const orgW = doc.getTextWidth(org);
      if (titleW + orgW <= W - dateW) {
        setText(s.size, 'bold');
        doc.text(titleText, side, y + s.size);
        setText(s.size);
        doc.text(org, side + titleW, y + s.size);
        y += lh(s.size);
      } else {
        para(title, side, W - dateW, s.size, 'bold');
        if (org) para(org, side, W - dateW, s.size);
      }
      if (e.location.trim()) para(clean(e.location.trim()), side, W, s.size - 1, 'normal', '#333333');
      const b = lines(e.details);
      if (b.length) {
        y += 1;
        bullets(b);
      }
    });
  };

  if (cv.summary.trim()) {
    heading('Summary');
    para(clean(cv.summary.trim()), side, W);
  }
  (['education', 'experience', 'activities'] as const).forEach((key) => {
    if (!filled(cv[key]).length) return;
    heading(SECTION_LABELS[key].heading);
    entries(cv[key]);
  });
  const skills = lines(cv.skills);
  if (skills.length) {
    heading('Skills');
    skills.forEach((l) => {
      const i = l.indexOf(':');
      if (i > 0) {
        const label = l.slice(0, i + 1);
        setText(s.size, 'bold');
        const lw = doc.getTextWidth(label) + s.size * 0.5;
        setText(s.size);
        const rows: string[] = doc.splitTextToSize(l.slice(i + 1).trim(), W - lw);
        ensure(lh(s.size));
        setText(s.size, 'bold');
        doc.text(label, side, y + s.size);
        setText(s.size);
        rows.forEach((row, r) => {
          if (r) ensure(lh(s.size));
          doc.text(row, side + (r ? 0 : lw), y + s.size);
          y += lh(s.size);
        });
      } else {
        para(l, side, W);
      }
    });
  }
  const awards = lines(cv.awards);
  if (awards.length) {
    heading('Awards & Certifications');
    bullets(awards);
  }

  doc.save(fileName.replace(/[\\/:*?"<>|]+/g, '').trim() || 'CV.pdf');
}

/** Mix a hex color toward white (amount 0..1). */
function tint(hex: string, amount: number): string {
  const n = parseInt(hex.replace('#', ''), 16);
  const ch = (shift: number) => Math.round(((n >> shift) & 255) + (255 - ((n >> shift) & 255)) * amount);
  return `#${[16, 8, 0].map((sh) => ch(sh).toString(16).padStart(2, '0')).join('')}`;
}
