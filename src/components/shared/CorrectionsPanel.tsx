import React, { useCallback, useEffect, useState } from 'react';
import { ChevronDown, Flag, Lightbulb, Lock, PencilLine, Send, ShieldCheck } from 'lucide-react';
import { getStudentSession } from '../../lib/session';
import { sendQueuedEmails } from '../../services/notifications-service';
import { Correction, CorrectionField, CorrectionKind, CorrectionTarget, listCorrections, submitCorrection, withdrawCorrection } from '../../services/corrections-service';
import { personPhoto, toolErrorMessage } from '../../services/member-tools-service';
import { Avatar, Field, Notice, formatDate, greenBtn, inputCls } from '../tools/ui';

const FIELDS: Record<CorrectionTarget, Array<[CorrectionField, string]>> = {
  company: [['name', 'Company name'], ['logo', 'Logo'], ['website', 'Website'], ['location', 'Location'], ['description', 'Description'], ['other', 'Something else']],
  profile: [['role', 'Job title'], ['company', 'Company'], ['batch', 'Batch'], ['name', 'Name'], ['location', 'Location'], ['other', 'Something else']],
};

/**
 * "Suggestions & corrections" on a company page or a profile. Anyone signed in
 * can suggest a fix. Flagging something as wrong is kept for linked alumni:
 * people who work or worked at the company, or, on a profile, the person and
 * their colleagues. The server enforces the same rule.
 */
export const CorrectionsPanel: React.FC<{ type: CorrectionTarget; targetKey: string; label: string }> = ({ type, targetKey, label }) => {
  const signedIn = !!getStudentSession();
  const [open, setOpen] = useState(false);
  const [data, setData] = useState<{ can_flag: boolean; items: Correction[] } | null>(null);
  const [kind, setKind] = useState<CorrectionKind>('suggestion');
  const [field, setField] = useState<CorrectionField>(FIELDS[type][0][0]);
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [sent, setSent] = useState('');

  const load = useCallback(() => {
    if (!signedIn || !targetKey) return;
    listCorrections(type, targetKey).then(setData).catch(() => setData({ can_flag: false, items: [] }));
  }, [signedIn, type, targetKey]);
  useEffect(() => { load(); }, [load]);

  if (!signedIn || !targetKey) return null;

  const items = data?.items || [];
  const flags = items.filter((i) => i.kind === 'flag').length;
  const sugg = items.length - flags;
  const who = type === 'company' ? `alumni who work or worked at ${label}` : `${label.split(' ')[0]} and alumni who worked with them`;

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError('');
    setSent('');
    try {
      await submitCorrection({ type, key: targetKey, label, kind, field, message: message.trim() });
      sendQueuedEmails();
      setMessage('');
      setSent(kind === 'flag' ? 'Flag added. Linked alumni and the admins can see it.' : 'Thanks! Your suggestion is in.');
      load();
    } catch (err) {
      setError(toolErrorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <section aria-label="Suggestions and corrections" className="mt-8 rounded-2xl border border-white/10 bg-white/[0.03]">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
        className="w-full flex items-center gap-3 p-4 text-left cursor-pointer"
      >
        <span className="w-10 h-10 shrink-0 rounded-xl bg-sky-400/10 text-sky-300 flex items-center justify-center"><PencilLine className="w-5 h-5" /></span>
        <span className="min-w-0 flex-1">
          <span className="block text-sm font-bold text-white">Suggestions & corrections</span>
          <span className="block text-xs text-slate-400 mt-0.5">Spot something wrong or out of date? Tell us.</span>
        </span>
        {flags > 0 && <span className="inline-flex items-center gap-1 rounded-full bg-amber-400/10 text-amber-300 px-2 py-0.5 text-[11px] font-semibold"><Flag className="w-3 h-3" />{flags}</span>}
        {sugg > 0 && <span className="inline-flex items-center gap-1 rounded-full bg-sky-400/10 text-sky-300 px-2 py-0.5 text-[11px] font-semibold"><Lightbulb className="w-3 h-3" />{sugg}</span>}
        <ChevronDown className={`w-4 h-4 text-slate-400 transition-transform ${open ? 'rotate-180' : ''}`} />
      </button>

      {open && (
        <div className="px-4 pb-4 space-y-4 border-t border-white/[0.07] pt-4">
          <form onSubmit={submit} className="space-y-3">
            <div role="radiogroup" aria-label="Type" className="grid grid-cols-2 gap-2">
              <button type="button" role="radio" aria-checked={kind === 'suggestion'} onClick={() => setKind('suggestion')}
                className={`rounded-xl border px-3 py-2.5 text-left cursor-pointer transition-colors ${kind === 'suggestion' ? 'border-sky-400/50 bg-sky-400/10' : 'border-white/10 hover:border-white/25'}`}>
                <span className="flex items-center gap-1.5 text-sm font-semibold text-white"><Lightbulb className="w-4 h-4 text-sky-300" /> Suggest</span>
                <span className="block text-[11px] text-slate-400 mt-0.5">Anyone can suggest a fix.</span>
              </button>
              <button type="button" role="radio" aria-checked={kind === 'flag'} disabled={!data?.can_flag} onClick={() => setKind('flag')}
                className={`rounded-xl border px-3 py-2.5 text-left transition-colors ${!data?.can_flag ? 'opacity-60 cursor-not-allowed border-white/10' : kind === 'flag' ? 'border-amber-400/50 bg-amber-400/10 cursor-pointer' : 'border-white/10 hover:border-white/25 cursor-pointer'}`}>
                <span className="flex items-center gap-1.5 text-sm font-semibold text-white">{data?.can_flag ? <Flag className="w-4 h-4 text-amber-300" /> : <Lock className="w-4 h-4 text-slate-400" />} Flag as wrong</span>
                <span className="block text-[11px] text-slate-400 mt-0.5">{data?.can_flag ? 'You are linked here, so you can flag.' : `Only ${who}.`}</span>
              </button>
            </div>
            <Field label="What needs fixing?">
              <select value={field} onChange={(e) => setField(e.target.value as CorrectionField)} className={inputCls}>
                {FIELDS[type].map(([v, l]) => <option key={v} value={v}>{l}</option>)}
              </select>
            </Field>
            <Field label={kind === 'flag' ? 'What is wrong, and what is right?' : 'Your suggestion'}>
              <textarea required minLength={3} maxLength={1000} rows={3} value={message} onChange={(e) => setMessage(e.target.value)}
                placeholder={type === 'company' ? 'e.g. The logo is the old one. The new logo is on their website.' : 'e.g. Moved to Senior Officer at City Bank in 2025.'}
                className={inputCls} />
            </Field>
            {error && <Notice tone="error">{error}</Notice>}
            {sent && <Notice tone="success">{sent}</Notice>}
            <button type="submit" disabled={busy || message.trim().length < 3} className={greenBtn}>
              <Send className="w-3.5 h-3.5" /> {busy ? 'Sending…' : kind === 'flag' ? 'Add flag' : 'Send suggestion'}
            </button>
          </form>

          {items.length > 0 && (
            <ul className="space-y-2">
              {items.map((c) => (
                <li key={c.id} className={`flex gap-3 rounded-xl border p-3 ${c.kind === 'flag' ? 'border-amber-400/20 bg-amber-400/[0.04]' : 'border-white/10 bg-white/[0.02]'}`}>
                  <Avatar name={c.author?.full_name || '?'} src={personPhoto(c.author)} size={32} />
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
                      <span className="font-semibold text-slate-100 text-xs">{c.author?.full_name || 'A member'}</span>
                      {c.author_linked && <span className="inline-flex items-center gap-0.5 text-brand-300"><ShieldCheck className="w-3 h-3" /> Linked</span>}
                      <span className={`rounded-full px-1.5 py-px font-semibold ${c.kind === 'flag' ? 'bg-amber-400/10 text-amber-300' : 'bg-sky-400/10 text-sky-300'}`}>{c.kind === 'flag' ? 'Flag' : 'Suggestion'}</span>
                      <span className="text-slate-500">{FIELDS[type].find(([v]) => v === c.field)?.[1] || 'Other'} · {formatDate(c.created_at)}</span>
                    </div>
                    <p className="mt-1 text-xs text-slate-300 whitespace-pre-line break-words">{c.message}</p>
                    {c.mine && (
                      <button type="button" onClick={() => withdrawCorrection(c.id).then(load).catch(() => {})} className="mt-1 text-[11px] text-slate-500 hover:text-red-300 cursor-pointer">Withdraw</button>
                    )}
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </section>
  );
};
