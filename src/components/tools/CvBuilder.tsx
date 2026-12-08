import React, { useEffect, useMemo, useRef, useState } from 'react';
import { AlertCircle, CheckCircle2, ChevronDown, ChevronUp, Copy, Lightbulb, Download, Plus, ScanSearch, Trash2 } from 'lucide-react';
import { getStudentSession } from '../../lib/session';
import { Field, Panel, SectionTitle, StickyActions, dangerBtn, ghostBtn, greenBtn, inputCls } from './ui';
import { downloadCvPdf } from './cvPdf';
import { useToolDraft, saveLabel } from './useToolDraft';
import { CV_ACCENTS, CV_TEMPLATES, cvAccentOf, cvCss, cvTemplateOf } from './cvTemplates';
import { STRONG_VERBS, checkCv } from './cvChecks';
import { CV_CSS, CvData, CvEntry, CvSectionKey, SECTION_LABELS, cvToHtml, cvToText, emptyEntry, initialCv } from './cv';
import { trackUsage } from '../../lib/usage';

/** A4 at 96dpi, scaled to fit the preview column. */
const PAGE_W = 794;
const PAGE_H = 1123;

export const PagePreview: React.FC<{ html: string; css: string; title: string; padded?: boolean | string }> = ({ html, css, title, padded = true }) => {
  const box = useRef<HTMLDivElement>(null);
  const [scale, setScale] = useState(0.5);
  useEffect(() => {
    const el = box.current;
    if (!el) return;
    const ro = new ResizeObserver(() => setScale(Math.min(1, el.clientWidth / PAGE_W)));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  const doc = `<!doctype html><html><head><meta charset="utf-8"><style>${css} html,body{background:#fff;} ${padded ? `body{padding:${typeof padded === 'string' ? padded : '14mm 16mm'};}` : ''}</style></head><body>${html}</body></html>`;
  return (
    <div ref={box} className="w-full overflow-hidden rounded-xl border border-white/10 bg-white" style={{ height: PAGE_H * scale }}>
      <iframe
        title={title}
        srcDoc={doc}
        style={{ width: PAGE_W, height: PAGE_H, transform: `scale(${scale})`, transformOrigin: '0 0', border: 0, background: '#fff' }}
      />
    </div>
  );
};

export const CvBuilder: React.FC<{ onOpenAts?: () => void }> = ({ onOpenAts }) => {
  const { value: cv, update, saveState } = useToolDraft<CvData>('cv', initialCv(getStudentSession()));
  const [tab, setTab] = useState<'edit' | 'preview'>('edit');
  const [copied, setCopied] = useState(false);
  const set = (patch: Partial<CvData>) => update((p) => ({ ...p, ...patch }));

  const html = cvToHtml(cv);
  const design = cvTemplateOf(cv.templateId);
  const accent = cvAccentOf(cv.accentId);
  const css = cvCss(CV_CSS, design, accent);
  const report = useMemo(() => checkCv(cv), [cv]);
  const [busy, setBusy] = useState(false);
  const download = async () => {
    setBusy(true);
    try {
      await downloadCvPdf(cv, design, accent, `${(cv.name || 'My').trim()} CV.pdf`);
      trackUsage('action', 'cv_pdf');
    } finally {
      setBusy(false);
    }
  };
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(cvToText(cv));
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      /* clipboard blocked */
    }
  };

  const actions = (
    <div className="flex flex-wrap gap-2">
      <button type="button" onClick={download} className={`${greenBtn} !text-sm !px-4 !py-2.5`}><Download className="w-4 h-4" /> {busy ? 'Preparing PDF…' : 'Download PDF'}</button>
      <button type="button" onClick={copy} className={ghostBtn}><Copy className="w-3.5 h-3.5" /> {copied ? 'Copied' : 'Copy as text'}</button>
      {onOpenAts && <button type="button" onClick={onOpenAts} className={ghostBtn}><ScanSearch className="w-3.5 h-3.5" /> Check against a job</button>}
    </div>
  );

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        {actions}
        <span className="text-[11px] text-slate-500">{saveLabel(saveState)}</span>
      </div>
      <p className="text-xs text-slate-400">"Download PDF" saves a ready PDF file straight to your device. The layout is one column with standard headings, which applicant tracking systems read best.</p>

      <Panel>
        <SectionTitle>Design</SectionTitle>
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-2">
          {CV_TEMPLATES.map((t) => {
            const on = t.id === design.id;
            return (
              <button
                key={t.id}
                type="button"
                aria-pressed={on}
                onClick={() => set({ templateId: t.id })}
                className={`group rounded-xl border p-2 text-left cursor-pointer transition-colors ${on ? 'border-brand-500/60 bg-brand-500/10' : 'border-slate-800 bg-slate-950/40 hover:border-slate-700'}`}
              >
                <CvThumb templateId={t.id} accent={accent.color} />
                <span className={`mt-2 block text-xs font-semibold ${on ? 'text-white' : 'text-slate-200'}`}>{t.name}</span>
                <span className="mt-0.5 block text-[10.5px] leading-snug text-slate-500">{t.blurb}</span>
              </button>
            );
          })}
        </div>
        {design.usesAccent && (
          <div className="mt-3 flex flex-wrap items-center gap-2">
            <span className="text-xs font-semibold text-slate-300 mr-1">Accent</span>
            {CV_ACCENTS.map((a) => (
              <button
                key={a.id}
                type="button"
                title={a.label}
                aria-label={a.label}
                aria-pressed={a.id === accent.id}
                onClick={() => set({ accentId: a.id })}
                className={`w-7 h-7 rounded-full border-2 cursor-pointer ${a.id === accent.id ? 'border-white' : 'border-transparent'}`}
                style={{ background: a.color, boxShadow: '0 0 0 1px rgba(255,255,255,0.15)' }}
              />
            ))}
          </div>
        )}
        <p className="mt-3 text-[11px] text-slate-500">All designs are one column with real text and standard headings, so applicant tracking systems can read them.</p>
      </Panel>

      <div className="lg:hidden inline-flex rounded-full bg-slate-900/80 border border-slate-800 p-1">
        {(['edit', 'preview'] as const).map((t) => (
          <button key={t} type="button" onClick={() => setTab(t)} className={`px-4 py-1.5 rounded-full text-xs font-semibold cursor-pointer ${tab === t ? 'bg-[#157F4A] text-white' : 'text-slate-300'}`}>
            {t === 'edit' ? 'Edit' : 'Preview'}
          </button>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] gap-4 sm:gap-5 items-start">
        <div className={`space-y-4 ${tab === 'preview' ? 'hidden lg:block' : ''}`}>
          <ContentScore report={report} />

          <Panel>
            <SectionTitle>Basics</SectionTitle>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <Field label="Full name"><input value={cv.name} onChange={(e) => set({ name: e.target.value })} className={inputCls} /></Field>
              <Field label="Headline"><input value={cv.headline} onChange={(e) => set({ headline: e.target.value })} placeholder="BBA (Finance) student, IBA RU" className={inputCls} /></Field>
              <Field label="Email"><input type="email" value={cv.email} onChange={(e) => set({ email: e.target.value })} className={inputCls} /></Field>
              <Field label="Phone"><input value={cv.phone} onChange={(e) => set({ phone: e.target.value })} className={inputCls} /></Field>
              <Field label="Location"><input value={cv.location} onChange={(e) => set({ location: e.target.value })} className={inputCls} /></Field>
              <Field label="Links" hint="LinkedIn, portfolio. One per line."><textarea rows={2} value={cv.links} onChange={(e) => set({ links: e.target.value })} className={inputCls} /></Field>
              <Field label="Summary" className="sm:col-span-2" hint="Two or three lines: who you are, what you are good at, what you want next.">
                <textarea rows={3} value={cv.summary} onChange={(e) => set({ summary: e.target.value })} className={inputCls} />
              </Field>
            </div>
          </Panel>

          {(['education', 'experience', 'activities'] as CvSectionKey[]).map((key) => (
            <EntriesEditor key={key} sectionKey={key} entries={cv[key]} onChange={(list) => set({ [key]: list } as Partial<CvData>)} />
          ))}

          <Panel>
            <SectionTitle>Skills, awards and certifications</SectionTitle>
            <div className="space-y-3">
              <Field label="Skills" hint='One group per line, e.g. "Tools: Excel, Power BI, SPSS".'>
                <textarea rows={4} value={cv.skills} onChange={(e) => set({ skills: e.target.value })} placeholder={'Tools: MS Excel, Power BI, SPSS\nLanguages: Bangla (native), English (fluent)'} className={inputCls} />
              </Field>
              <Field label="Awards and certifications" hint="One per line.">
                <textarea rows={3} value={cv.awards} onChange={(e) => set({ awards: e.target.value })} className={inputCls} />
              </Field>
            </div>
          </Panel>
        </div>

        <div className={`lg:sticky lg:top-24 ${tab === 'edit' ? 'hidden lg:block' : ''}`}>
          <PagePreview html={html} css={css} title="CV preview" padded={design.margin} />
          <button type="button" onClick={download} className={`${greenBtn} mt-3 w-full !text-sm !py-2.5`}>
            <Download className="w-4 h-4" /> Download this CV as PDF
          </button>
        </div>
      </div>

      <StickyActions note={saveLabel(saveState)}>
        <button type="button" onClick={download} className={greenBtn}><Download className="w-3.5 h-3.5" /> Download PDF</button>
        <button type="button" onClick={() => setTab(tab === 'edit' ? 'preview' : 'edit')} className={`${ghostBtn} lg:hidden`}>
          {tab === 'edit' ? 'Preview' : 'Edit'}
        </button>
      </StickyActions>
    </div>
  );
};

const EntriesEditor: React.FC<{ sectionKey: CvSectionKey; entries: CvEntry[]; onChange: (list: CvEntry[]) => void }> = ({ sectionKey, entries, onChange }) => {
  const L = SECTION_LABELS[sectionKey];
  const patch = (i: number, p: Partial<CvEntry>) => onChange(entries.map((e, j) => (j === i ? { ...e, ...p } : e)));
  const move = (i: number, d: -1 | 1) => {
    const next = [...entries];
    const [it] = next.splice(i, 1);
    next.splice(i + d, 0, it);
    onChange(next);
  };
  return (
    <Panel>
      <SectionTitle action={<button type="button" onClick={() => onChange([...entries, emptyEntry()])} className={ghostBtn}><Plus className="w-3.5 h-3.5" /> Add</button>}>
        {L.heading}
      </SectionTitle>
      {entries.length === 0 && <p className="text-xs text-slate-500">Nothing yet. Add one, or leave empty to hide this section.</p>}
      <div className="space-y-3">
        {entries.map((e, i) => (
          <div key={i} className="rounded-xl border border-slate-800 bg-slate-950/40 p-3 space-y-3">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <Field label={L.title}><input value={e.title} onChange={(ev) => patch(i, { title: ev.target.value })} placeholder={L.titlePh} className={inputCls} /></Field>
              <Field label={L.org}><input value={e.org} onChange={(ev) => patch(i, { org: ev.target.value })} placeholder={L.orgPh} className={inputCls} /></Field>
              <div className="grid grid-cols-2 gap-3">
                <Field label="Start"><input value={e.start} onChange={(ev) => patch(i, { start: ev.target.value })} placeholder="Jan 2024" className={inputCls} /></Field>
                <Field label="End"><input value={e.end} onChange={(ev) => patch(i, { end: ev.target.value })} placeholder="Present" className={inputCls} /></Field>
              </div>
              <Field label="Location"><input value={e.location} onChange={(ev) => patch(i, { location: ev.target.value })} className={inputCls} /></Field>
            </div>
            <Field label="Details" hint="One point per line. Start with a verb and add a number where you can.">
              <textarea rows={3} value={e.details} onChange={(ev) => patch(i, { details: ev.target.value })} className={inputCls} />
            </Field>
            <div className="flex gap-1">
              <button type="button" aria-label="Move up" disabled={i === 0} onClick={() => move(i, -1)} className={ghostBtn}><ChevronUp className="w-3.5 h-3.5" /></button>
              <button type="button" aria-label="Move down" disabled={i === entries.length - 1} onClick={() => move(i, 1)} className={ghostBtn}><ChevronDown className="w-3.5 h-3.5" /></button>
              <button type="button" onClick={() => onChange(entries.filter((_, j) => j !== i))} className={`${dangerBtn} ml-auto`}><Trash2 className="w-3.5 h-3.5" /> Remove</button>
            </div>
          </div>
        ))}
      </div>
    </Panel>
  );
};

/** A tiny sketch of each design, so the picker shows the look at a glance. */
const CvThumb: React.FC<{ templateId: string; accent: string }> = ({ templateId, accent }) => {
  const line = (w: string, c = '#d4d4d8', h = 2) => <span className="block rounded-full" style={{ width: w, height: h, background: c }} />;
  const ink = '#3f3f46';
  const head = (color: string) => {
    switch (templateId) {
      case 'modern': return <span className="block" style={{ borderBottom: `1.5px solid ${color}`, paddingBottom: 1 }}>{line('40%', color, 2.5)}</span>;
      case 'executive': return <span className="block" style={{ borderLeft: `2.5px solid ${color}`, paddingLeft: 3 }}>{line('40%', color, 2.5)}</span>;
      case 'compact': return <span className="block rounded-sm" style={{ background: `${color}22`, padding: '1.5px 3px' }}>{line('40%', color, 2)}</span>;
      case 'minimal': return line('30%', '#a1a1aa', 1.5);
      default: return <span className="block" style={{ borderBottom: `1px solid ${ink}`, paddingBottom: 1 }}>{line('40%', ink, 2.5)}</span>;
    }
  };
  const color = templateId === 'classic' ? ink : accent;
  const centered = templateId === 'classic' || templateId === 'compact';
  const gap = templateId === 'compact' ? 3 : templateId === 'minimal' ? 6 : 4.5;
  return (
    <span aria-hidden="true" className="block w-full aspect-[210/297] rounded-md bg-white p-2.5 overflow-hidden">
      {templateId === 'executive' && <span className="block -mx-2.5 -mt-2.5 mb-2" style={{ height: 4, background: accent }} />}
      <span className={`flex flex-col gap-1 ${centered ? 'items-center' : 'items-start'}`}>
        {line(templateId === 'minimal' ? '62%' : '55%', templateId === 'modern' ? accent : ink, templateId === 'minimal' ? 3 : 4)}
        {line('70%', '#a1a1aa', 1.5)}
      </span>
      {[0, 1, 2].map((i) => (
        <span key={i} className="block" style={{ marginTop: gap + 2 }}>
          {head(color)}
          <span className="mt-1 flex flex-col gap-[3px]">
            {line('92%')}{line('84%')}{i < 2 && line('70%')}
          </span>
        </span>
      ))}
    </span>
  );
};

/** Rezi/Enhancv-style content score that updates as you type. */
const ContentScore: React.FC<{ report: ReturnType<typeof checkCv> }> = ({ report }) => {
  const [open, setOpen] = useState(false);
  const tone = report.score >= 80 ? '#4ade80' : report.score >= 55 ? '#fbbf24' : '#fb7185';
  const fixes = report.checks.filter((c) => c.level !== 'good').length + report.bullets.length;
  return (
    <Panel>
      <button type="button" onClick={() => setOpen((o) => !o)} aria-expanded={open} className="w-full flex items-center gap-4 text-left cursor-pointer">
        <span className="relative w-14 h-14 shrink-0">
          <svg viewBox="0 0 36 36" className="w-14 h-14 -rotate-90" aria-hidden="true">
            <circle cx="18" cy="18" r="15.5" fill="none" stroke="rgba(255,255,255,0.08)" strokeWidth="3.5" />
            <circle cx="18" cy="18" r="15.5" fill="none" stroke={tone} strokeWidth="3.5" strokeLinecap="round" strokeDasharray={`${(report.score / 100) * 97.4} 97.4`} />
          </svg>
          <span className="absolute inset-0 flex items-center justify-center font-display text-base font-black text-white">{report.score}</span>
        </span>
        <span className="min-w-0 flex-1">
          <span className="block font-display text-base font-bold text-white">Content score</span>
          <span className="block text-xs text-slate-400">{fixes ? `${fixes} suggestion${fixes === 1 ? '' : 's'} to make your CV stronger` : 'Strong content. Tailor it to each job with the ATS checker.'}</span>
        </span>
        {open ? <ChevronUp className="w-4 h-4 text-slate-400" /> : <ChevronDown className="w-4 h-4 text-slate-400" />}
      </button>
      {open && (
        <div className="mt-4 space-y-4">
          <ul className="space-y-1.5">
            {report.checks.map((c) => (
              <li key={c.label} className="flex items-start gap-2 text-xs">
                {c.level === 'good' ? <CheckCircle2 className="w-4 h-4 text-brand-400 shrink-0" /> : c.level === 'fix' ? <AlertCircle className="w-4 h-4 text-red-300 shrink-0" /> : <Lightbulb className="w-4 h-4 text-amber-300 shrink-0" />}
                <span className={c.level === 'good' ? 'text-slate-400' : 'text-slate-200'}>{c.label}{c.detail && <span className="text-slate-500"> {c.detail}</span>}</span>
              </li>
            ))}
          </ul>
          {report.bullets.length > 0 && (
            <div>
              <p className="text-xs font-semibold text-slate-200 mb-2">Bullet points to improve</p>
              <ul className="space-y-2">
                {report.bullets.slice(0, 12).map((b, i) => (
                  <li key={i} className="rounded-lg border border-slate-800 bg-slate-950/40 px-3 py-2">
                    <p className="text-[11px] text-slate-500 truncate">{b.entry}</p>
                    <p className="text-xs text-slate-200 line-clamp-2">{b.bullet}</p>
                    <ul className="mt-1 space-y-0.5">{b.problems.map((p) => <li key={p} className="text-[11px] text-amber-200">• {p}</li>)}</ul>
                  </li>
                ))}
              </ul>
              <p className="text-[11px] text-slate-500 mt-2">Strong openers: {STRONG_VERBS.join(', ')}.</p>
            </div>
          )}
        </div>
      )}
    </Panel>
  );
};
