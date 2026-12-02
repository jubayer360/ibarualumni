import React, { useMemo } from 'react';
import { Download, RotateCcw } from 'lucide-react';
import ruLogo from './ru-logo-color.png';
import { getStudentSession } from '../../lib/session';
import { Field, Panel, SectionTitle, ghostBtn, greenBtn, inputCls, printHtml } from './ui';
import { useToolDraft, saveLabel } from './useToolDraft';
import { PagePreview } from './CvBuilder';
import { BACKGROUNDS, CoverValues, FIELD_LABELS, TEMPLATES, renderCover } from './coverTemplates';

interface CoverDraft {
  templateId: string;
  backgroundId: string;
  values: CoverValues;
}

function today(): string {
  return new Date().toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' });
}

function initialDraft(): CoverDraft {
  const s = getStudentSession();
  return {
    templateId: TEMPLATES[0].id,
    backgroundId: 'frame',
    values: {
      kind: 'Assignment',
      title: '',
      courseTitle: '',
      courseCode: '',
      submittedToName: '',
      submittedToDesignation: '',
      studentName: s?.displayName || '',
      studentId: s?.studentId || '',
      batch: s?.batchName || '',
      groupMembers: '',
      date: today(),
      institute: 'Institute of Business Administration',
      university: 'University of Rajshahi',
    },
  };
}

export const CoverPageTool: React.FC = () => {
  const { value: draft, update, saveState } = useToolDraft<CoverDraft>('cover', initialDraft());
  const template = TEMPLATES.find((t) => t.id === draft.templateId) || TEMPLATES[0];
  const background = BACKGROUNDS.find((b) => b.id === draft.backgroundId) || BACKGROUNDS[0];
  const logoUrl = useMemo(() => new URL(ruLogo, window.location.href).href, []);
  const { html, css } = renderCover(template, draft.values, logoUrl, background);

  const setValue = (key: keyof CoverValues, value: string) => update((p) => ({ ...p, values: { ...p.values, [key]: value } }));

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-2">
          <button type="button" onClick={() => printHtml(draft.values.title || 'Cover page', html, css)} className={greenBtn}>
            <Download className="w-3.5 h-3.5" /> Download PDF
          </button>
          <button type="button" onClick={() => update((p) => ({ ...p, values: { ...p.values, title: '', courseTitle: '', courseCode: '', submittedToName: '', submittedToDesignation: '', groupMembers: '', date: today() } }))} className={ghostBtn}>
            <RotateCcw className="w-3.5 h-3.5" /> New cover
          </button>
        </div>
        <span className="text-[11px] text-slate-500">{saveLabel(saveState)}</span>
      </div>
      <p className="text-xs text-slate-400">"Download PDF" opens the print dialog: choose <span className="text-slate-200 font-semibold">Save as PDF</span> and turn on <span className="text-slate-200 font-semibold">Background graphics</span> to keep the colours.</p>

      <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] gap-4 sm:gap-5 items-start">
        <div className="space-y-4">
          <Panel>
            <SectionTitle>Template</SectionTitle>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
              {TEMPLATES.map((t) => (
                <button
                  key={t.id}
                  type="button"
                  aria-pressed={t.id === template.id}
                  onClick={() => update((p) => ({ ...p, templateId: t.id }))}
                  className={`rounded-xl border px-3 py-2.5 text-sm font-semibold text-left cursor-pointer ${t.id === template.id ? 'border-brand-500/60 bg-brand-500/10 text-white' : 'border-slate-800 bg-slate-950/40 text-slate-300 hover:border-slate-700'}`}
                >
                  {t.name}
                </button>
              ))}
            </div>
            <p className="text-xs font-semibold text-slate-300 mt-4 mb-2">Background</p>
            <div className="flex flex-wrap gap-2">
              {BACKGROUNDS.map((b) => (
                <button
                  key={b.id}
                  type="button"
                  aria-pressed={b.id === background.id}
                  onClick={() => update((p) => ({ ...p, backgroundId: b.id }))}
                  className={`flex items-center gap-2 rounded-full border pl-1 pr-3 py-1 text-xs font-semibold cursor-pointer ${b.id === background.id ? 'border-brand-500/60 bg-brand-500/10 text-white' : 'border-slate-800 text-slate-300'}`}
                >
                  <span className="w-6 h-6 rounded-full border border-slate-600" style={{ background: b.swatch }} />
                  {b.label}
                </button>
              ))}
            </div>
          </Panel>

          <Panel>
            <SectionTitle>Details</SectionTitle>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {template.fields.map((key) => {
                const f = FIELD_LABELS[key];
                return (
                  <Field key={key} label={f.label} className={f.multiline || key === 'title' ? 'sm:col-span-2' : ''}>
                    {f.multiline ? (
                      <textarea rows={4} value={draft.values[key]} placeholder={f.placeholder} onChange={(e) => setValue(key, e.target.value)} className={inputCls} />
                    ) : (
                      <input value={draft.values[key]} placeholder={f.placeholder} onChange={(e) => setValue(key, e.target.value)} className={inputCls} />
                    )}
                  </Field>
                );
              })}
            </div>
          </Panel>
        </div>

        <div className="lg:sticky lg:top-24">
          <PagePreview html={html} css={css} title="Cover page preview" padded={false} />
          <p className="text-[11px] text-slate-500 mt-2">Placeholder designs. Official IBA RU formats will replace them.</p>
        </div>
      </div>
    </div>
  );
};
