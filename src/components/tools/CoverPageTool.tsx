import React, { useMemo, useRef, useState } from 'react';
import { Download, ImagePlus, RotateCcw, Trash2 } from 'lucide-react';
import ruLogo from './ru-logo-color.png';
import { getStudentSession } from '../../lib/session';
import { Field, Notice, Panel, SectionTitle, StickyActions, dangerBtn, ghostBtn, greenBtn, inputCls, printHtml } from './ui';
import { useToolDraft, saveLabel } from './useToolDraft';
import { PagePreview } from './CvBuilder';
import { BACKGROUNDS, CoverValues, FIELD_LABELS, TEMPLATES, customBackground, renderCover } from './coverTemplates';
import { trackUsage } from '../../lib/usage';

interface CoverDraft {
  templateId: string;
  backgroundId: string;
  /** White text, for a dark uploaded design. */
  lightText?: boolean;
  values: CoverValues;
}

// The uploaded design stays in this browser (it is too big for the saved
// draft), keyed by profile so a shared computer keeps designs apart.
const designKey = () => `iba_cover_design_${getStudentSession()?.profileId || 'guest'}`;

function loadDesign(): string {
  try { return localStorage.getItem(designKey()) || ''; } catch { return ''; }
}

/** Shrinks an uploaded image to A4 at about 150 dpi and returns it as a JPEG data URL. */
function readDesign(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      const scale = Math.min(1, 1754 / Math.max(img.width, img.height));
      const canvas = document.createElement('canvas');
      canvas.width = Math.round(img.width * scale);
      canvas.height = Math.round(img.height * scale);
      const ctx = canvas.getContext('2d');
      if (!ctx) return reject(new Error('canvas'));
      ctx.fillStyle = '#fff';
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
      URL.revokeObjectURL(url);
      resolve(canvas.toDataURL('image/jpeg', 0.85));
    };
    img.onerror = () => { URL.revokeObjectURL(url); reject(new Error('image')); };
    img.src = url;
  });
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
  const [design, setDesign] = useState(loadDesign);
  const [designError, setDesignError] = useState('');
  const fileRef = useRef<HTMLInputElement>(null);
  const background = draft.backgroundId === 'custom' && design
    ? customBackground(design)
    : BACKGROUNDS.find((b) => b.id === draft.backgroundId) || BACKGROUNDS[0];
  const logoUrl = useMemo(() => new URL(ruLogo, window.location.href).href, []);
  const { html, css } = renderCover(template, draft.values, logoUrl, background, !!draft.lightText && background.id === 'custom');

  const onUpload = async (file: File | undefined) => {
    if (!file) return;
    setDesignError('');
    if (!/^image\/(png|jpe?g|webp)$/.test(file.type) || file.size > 15 * 1024 * 1024) {
      setDesignError('Use a PNG, JPG or WebP image under 15 MB. To use a PDF or Word design, export its page as an image first.');
      return;
    }
    try {
      const dataUrl = await readDesign(file);
      try { localStorage.setItem(designKey(), dataUrl); } catch { /* still usable for this visit */ }
      setDesign(dataUrl);
      update((p) => ({ ...p, backgroundId: 'custom' }));
    } catch {
      setDesignError('That image could not be read. Try another file.');
    }
  };

  const removeDesign = () => {
    try { localStorage.removeItem(designKey()); } catch { /* ignore */ }
    setDesign('');
    update((p) => ({ ...p, backgroundId: p.backgroundId === 'custom' ? 'frame' : p.backgroundId, templateId: p.templateId === 'own-design' ? TEMPLATES[0].id : p.templateId }));
  };

  const setValue = (key: keyof CoverValues, value: string) => update((p) => ({ ...p, values: { ...p.values, [key]: value } }));

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-2">
          <button type="button" onClick={() => { printHtml(draft.values.title || 'Cover page', html, css); trackUsage('action', 'cover_print'); }} className={greenBtn}>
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
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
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
                  className={`flex w-[5.25rem] flex-col items-center gap-1.5 rounded-xl border p-2 text-[11px] font-semibold cursor-pointer transition-colors ${b.id === background.id ? 'border-brand-500/60 bg-brand-500/10 text-white' : 'border-slate-800 text-slate-300 hover:border-slate-700'}`}
                >
                  <span aria-hidden="true" className="block w-[34px] h-[48px] rounded-[2px] shadow-md shadow-black/40" style={b.thumb} />
                  {b.label}
                </button>
              ))}
              {design ? (
                <button
                  type="button"
                  aria-pressed={background.id === 'custom'}
                  onClick={() => update((p) => ({ ...p, backgroundId: 'custom' }))}
                  className={`flex w-[5.25rem] flex-col items-center gap-1.5 rounded-xl border p-2 text-[11px] font-semibold cursor-pointer transition-colors ${background.id === 'custom' ? 'border-brand-500/60 bg-brand-500/10 text-white' : 'border-slate-800 text-slate-300 hover:border-slate-700'}`}
                >
                  <span aria-hidden="true" className="block w-[34px] h-[48px] rounded-[2px] shadow-md shadow-black/40" style={customBackground(design).thumb} />
                  My design
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => fileRef.current?.click()}
                  className="flex w-[5.25rem] flex-col items-center justify-center gap-1.5 rounded-xl border border-dashed border-slate-700 p-2 text-[11px] font-semibold text-slate-300 hover:border-brand-500/60 hover:text-white cursor-pointer"
                >
                  <span aria-hidden="true" className="flex w-[34px] h-[48px] items-center justify-center rounded-[2px] border border-dashed border-slate-600">
                    <ImagePlus className="w-4 h-4" />
                  </span>
                  Upload own
                </button>
              )}
            </div>

            <div className="mt-4 rounded-xl border border-slate-800 bg-slate-950/40 p-3 space-y-2.5">
              <p className="text-xs font-semibold text-slate-200">Use your own design</p>
              <p className="text-[11px] leading-relaxed text-slate-400">
                Upload a page design (A4 portrait works best) as a PNG, JPG or WebP. Use it behind any template above,
                or pick <span className="text-slate-200 font-semibold">My design only</span> to print your finished cover as it is.
                It stays on this device.
              </p>
              <input ref={fileRef} type="file" accept="image/png,image/jpeg,image/webp" className="hidden"
                onChange={(e) => { void onUpload(e.target.files?.[0]); e.target.value = ''; }} />
              <div className="flex flex-wrap items-center gap-2">
                <button type="button" onClick={() => fileRef.current?.click()} className={ghostBtn}>
                  <ImagePlus className="w-3.5 h-3.5" /> {design ? 'Replace design' : 'Upload design'}
                </button>
                {design && (
                  <button type="button" onClick={removeDesign} className={dangerBtn}>
                    <Trash2 className="w-3.5 h-3.5" /> Remove
                  </button>
                )}
                {design && background.id === 'custom' && template.id !== 'own-design' && (
                  <label className="inline-flex items-center gap-2 text-xs text-slate-300 cursor-pointer">
                    <input type="checkbox" checked={!!draft.lightText} onChange={(e) => update((p) => ({ ...p, lightText: e.target.checked }))} className="accent-[#157F4A]" />
                    White text (dark design)
                  </label>
                )}
              </div>
              {designError && <Notice tone="error">{designError}</Notice>}
              {template.id === 'own-design' && !design && <Notice>Upload your design to use "My design only".</Notice>}
            </div>
          </Panel>

          {template.fields.length > 0 && <Panel>
            <SectionTitle>Details</SectionTitle>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {template.fields.map((key) => {
                const f = FIELD_LABELS[key];
                return (
                  <Field key={key} label={f.label} className={f.multiline || key === 'title' ? 'sm:col-span-2' : ''}>
                    {f.multiline ? (
                      <textarea rows={4} value={draft.values[key] ?? ''} placeholder={f.placeholder} onChange={(e) => setValue(key, e.target.value)} className={inputCls} />
                    ) : (
                      <input value={draft.values[key] ?? ''} placeholder={f.placeholder} onChange={(e) => setValue(key, e.target.value)} className={inputCls} />
                    )}
                  </Field>
                );
              })}
            </div>
            <div className="mt-4 pt-4 border-t border-slate-800 grid grid-cols-1 sm:grid-cols-2 gap-3 items-end">
              <Field label="Word count (optional)">
                <input inputMode="numeric" value={draft.values.wordCount ?? ''} placeholder="2,450" onChange={(e) => setValue('wordCount', e.target.value)} className={inputCls} />
              </Field>
              <label className="inline-flex items-center gap-2 text-xs text-slate-300 cursor-pointer pb-2.5">
                <input type="checkbox" checked={draft.values.declaration === 'yes'} onChange={(e) => setValue('declaration', e.target.checked ? 'yes' : '')} className="accent-[#157F4A]" />
                Add a declaration of originality with signature line
              </label>
            </div>
          </Panel>}
        </div>

        <div className="lg:sticky lg:top-24">
          <PagePreview html={html} css={css} title="Cover page preview" padded={false} />
          <button type="button" onClick={() => { printHtml(draft.values.title || 'Cover page', html, css); trackUsage('action', 'cover_print'); }} className={`${greenBtn} mt-3 w-full !text-sm !py-2.5`}>
            <Download className="w-4 h-4" /> Download this cover as PDF
          </button>
          <p className="text-[11px] text-slate-500 mt-2">Built-in designs are placeholders until the official IBA RU formats arrive. Your own design can be used any time.</p>
        </div>
      </div>
      <StickyActions note={saveLabel(saveState)}>
        <button type="button" onClick={() => { printHtml(draft.values.title || 'Cover page', html, css); trackUsage('action', 'cover_print'); }} className={greenBtn}>
          <Download className="w-3.5 h-3.5" /> Download PDF
        </button>
      </StickyActions>
    </div>
  );
};
