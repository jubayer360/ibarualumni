import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowDown,
  ArrowUp,
  CheckCircle2,
  ChevronDown,
  Eye,
  EyeOff,
  Loader2,
  Mail,
  Pause,
  Pencil,
  Play,
  Plus,
  Send,
  ShieldCheck,
  Star,
  Trash2,
  X,
  XCircle,
} from 'lucide-react';
import {
  EmailSenderState,
  SECRET_FIELDS,
  SECRET_LABELS,
  SecretField,
  SenderKind,
  SenderSet,
  SenderSetInput,
  emailSenderService,
} from '../../services/email-sender-service';
import { EmailSetupGuide } from './EmailSetupGuide';

const inputClass =
  'w-full bg-[#141416]/70 border border-slate-800 focus:border-brand-500 rounded-xl px-3.5 py-2.5 text-sm text-white placeholder-slate-500 focus:outline-none transition-colors';
const cardClass = 'bg-[#0F0F11]/90 border border-slate-800 rounded-2xl backdrop-blur-xl';
const smallBtn =
  'inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold border border-slate-700 text-slate-200 hover:border-brand-500 hover:text-white disabled:opacity-50 cursor-pointer';

const SMTP_PRESETS: Array<{ id: string; label: string; host: string; port: number; secure: boolean }> = [
  { id: 'gmail', label: 'Gmail', host: 'smtp.gmail.com', port: 465, secure: true },
  { id: 'zoho', label: 'Zoho Mail', host: 'smtp.zoho.com', port: 465, secure: true },
  { id: 'brevo', label: 'Brevo', host: 'smtp-relay.brevo.com', port: 465, secure: true },
  { id: 'resend', label: 'Resend', host: 'smtp.resend.com', port: 465, secure: true },
];

function when(iso: string | null): string {
  if (!iso) return '';
  return new Date(iso).toLocaleString(undefined, { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' });
}

function errorText(e: unknown): string {
  return e instanceof Error ? e.message : String(e);
}

const emptyForm = (kind: SenderKind = 'gmail_api'): SenderSetInput => ({
  id: null,
  label: '',
  kind,
  sender_email: '',
  sender_name: 'IBA RU Network',
  smtp_host: kind === 'smtp' ? 'smtp.gmail.com' : '',
  smtp_port: kind === 'smtp' ? 465 : null,
  smtp_secure: true,
  smtp_username: '',
  secrets: {},
});

/* ------------------------------------------------------------------------ */
/* One saved secret: masked, with a reveal button for the Super Admin.       */
/* ------------------------------------------------------------------------ */

const SecretValue: React.FC<{ set: SenderSet; field: SecretField }> = ({ set, field }) => {
  const info = set.secrets[field];
  const [value, setValue] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');

  useEffect(() => {
    setValue(null);
  }, [set.updated_at]);

  const toggle = async () => {
    if (value !== null) return setValue(null);
    setBusy(true);
    setErr('');
    try {
      setValue((await emailSenderService.reveal(set.id, field)) ?? '');
    } catch (e) {
      setErr(errorText(e));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="min-w-0">
      <p className="text-[11px] text-slate-500">{SECRET_LABELS[field]}</p>
      <div className="flex items-center gap-1.5 min-w-0">
        {info?.saved ? (
          <>
            <span className="font-mono text-xs text-slate-200 break-all">{value !== null ? value : `••••••••${info.hint || ''}`}</span>
            <button
              type="button"
              onClick={toggle}
              disabled={busy}
              aria-label={value !== null ? 'Hide' : 'Show'}
              className="shrink-0 p-1 text-slate-400 hover:text-white cursor-pointer"
            >
              {busy ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : value !== null ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
            </button>
          </>
        ) : (
          <span className="text-xs text-amber-300">Not saved</span>
        )}
      </div>
      {err && <p className="text-[11px] text-red-300">{err}</p>}
    </div>
  );
};

const Field: React.FC<{ label: string; value: React.ReactNode }> = ({ label, value }) => (
  <div className="min-w-0">
    <p className="text-[11px] text-slate-500">{label}</p>
    <p className="text-xs text-slate-200 break-all">{value || '—'}</p>
  </div>
);

/* ------------------------------------------------------------------------ */
/* Add / edit form                                                            */
/* ------------------------------------------------------------------------ */

const SetForm: React.FC<{
  initial: SenderSetInput;
  existing: SenderSet | null;
  onCancel: () => void;
  onSaved: (state: EmailSenderState) => void;
}> = ({ initial, existing, onCancel, onSaved }) => {
  const [form, setForm] = useState<SenderSetInput>(initial);
  const [show, setShow] = useState<Partial<Record<SecretField, boolean>>>({});
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const isNew = !form.id;

  const set = <K extends keyof SenderSetInput>(key: K, value: SenderSetInput[K]) => setForm((f) => ({ ...f, [key]: value }));
  const setSecret = (field: SecretField, value: string) => setForm((f) => ({ ...f, secrets: { ...f.secrets, [field]: value } }));

  const switchKind = (kind: SenderKind) => {
    if (!isNew) return;
    setForm((f) => ({ ...emptyForm(kind), label: f.label, sender_email: f.sender_email, sender_name: f.sender_name }));
  };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSaving(true);
    try {
      const input = {
        ...form,
        smtp_username: form.kind === 'smtp' && !form.smtp_username.trim() ? form.sender_email : form.smtp_username,
      };
      onSaved(await emailSenderService.save(input));
    } catch (err) {
      setError(errorText(err));
    } finally {
      setSaving(false);
    }
  };

  return (
    <form onSubmit={submit} className={`${cardClass} p-4 sm:p-6 space-y-4 border-brand-500/40`}>
      <div className="flex items-center justify-between gap-3">
        <p className="text-base font-bold text-white">{isNew ? 'Add a sender set' : `Edit "${existing?.label}"`}</p>
        <button type="button" onClick={onCancel} aria-label="Close" className="p-1.5 text-slate-400 hover:text-white cursor-pointer">
          <X className="w-4 h-4" />
        </button>
      </div>

      <div>
        <p className="text-xs font-medium text-slate-300 mb-2">How this set sends</p>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
          {([
            ['gmail_api', 'Gmail API', 'Google Cloud OAuth keys. Best for a Gmail account.'],
            ['smtp', 'SMTP', 'Gmail app password, Zoho, Brevo, Resend or any SMTP server.'],
          ] as Array<[SenderKind, string, string]>).map(([kind, label, note]) => (
            <button
              key={kind}
              type="button"
              onClick={() => switchKind(kind)}
              disabled={!isNew && form.kind !== kind}
              className={`text-left rounded-xl border px-3.5 py-3 transition-colors ${
                form.kind === kind ? 'border-brand-500 bg-brand-600/15 text-white' : 'border-slate-800 bg-[#141416]/70 text-slate-300 hover:border-slate-600'
              } ${!isNew && form.kind !== kind ? 'opacity-40 cursor-not-allowed' : 'cursor-pointer'}`}
            >
              <span className="block text-sm font-semibold">{label}</span>
              <span className="block text-[11px] text-slate-400 mt-0.5">{note}</span>
            </button>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <label className="block">
          <span className="block text-xs font-medium text-slate-300 mb-1.5">Set name</span>
          <input value={form.label} onChange={(e) => set('label', e.target.value)} placeholder="e.g. Backup Gmail 2" className={inputClass} />
        </label>
        <label className="block">
          <span className="block text-xs font-medium text-slate-300 mb-1.5">Sender email (the From address)</span>
          <input
            type="email"
            value={form.sender_email}
            onChange={(e) => set('sender_email', e.target.value)}
            placeholder="name@gmail.com"
            className={inputClass}
          />
        </label>
        <label className="block sm:col-span-2">
          <span className="block text-xs font-medium text-slate-300 mb-1.5">Sender name (shown in the inbox)</span>
          <input value={form.sender_name} onChange={(e) => set('sender_name', e.target.value)} placeholder="IBA RU Network" className={inputClass} />
        </label>
      </div>

      {form.kind === 'smtp' && (
        <div className="space-y-3">
          <div>
            <p className="text-xs font-medium text-slate-300 mb-1.5">Quick fill</p>
            <div className="flex flex-wrap gap-2">
              {SMTP_PRESETS.map((p) => (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => setForm((f) => ({ ...f, smtp_host: p.host, smtp_port: p.port, smtp_secure: p.secure }))}
                  className="px-3 py-1.5 rounded-lg text-xs border border-slate-700 text-slate-300 hover:border-brand-500 hover:text-white cursor-pointer"
                >
                  {p.label}
                </button>
              ))}
            </div>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <label className="block sm:col-span-2">
              <span className="block text-xs font-medium text-slate-300 mb-1.5">SMTP server</span>
              <input value={form.smtp_host} onChange={(e) => set('smtp_host', e.target.value)} placeholder="smtp.gmail.com" className={`${inputClass} font-mono`} />
            </label>
            <label className="block">
              <span className="block text-xs font-medium text-slate-300 mb-1.5">Port</span>
              <input
                type="number"
                value={form.smtp_port ?? ''}
                onChange={(e) => set('smtp_port', e.target.value ? Number(e.target.value) : null)}
                placeholder="465"
                className={`${inputClass} font-mono`}
              />
            </label>
            <label className="block sm:col-span-2">
              <span className="block text-xs font-medium text-slate-300 mb-1.5">Username (blank = sender email)</span>
              <input
                value={form.smtp_username}
                onChange={(e) => set('smtp_username', e.target.value)}
                placeholder={form.sender_email || 'name@gmail.com'}
                className={`${inputClass} font-mono`}
              />
            </label>
            <label className="flex items-center gap-2 text-xs text-slate-300 sm:mt-6 cursor-pointer">
              <input type="checkbox" checked={form.smtp_secure} onChange={(e) => set('smtp_secure', e.target.checked)} className="accent-[#157F4A]" />
              Use SSL (port 465)
            </label>
          </div>
          <p className="text-[11px] text-amber-200/80">Supabase blocks ports 25 and 587, so use 465 with SSL on.</p>
        </div>
      )}

      <div className="space-y-3">
        {SECRET_FIELDS[form.kind].map((field) => {
          const saved = existing?.secrets[field];
          return (
            <label key={field} className="block">
              <span className="block text-xs font-medium text-slate-300 mb-1.5">
                {SECRET_LABELS[field]}
                {saved?.saved ? <span className="text-slate-500 font-normal"> (leave empty to keep the saved one)</span> : null}
              </span>
              <div className="relative">
                <input
                  type={show[field] ? 'text' : 'password'}
                  autoComplete="off"
                  spellCheck={false}
                  value={form.secrets[field] || ''}
                  onChange={(e) => setSecret(field, e.target.value)}
                  placeholder={saved?.saved ? `••••••••${saved.hint || ''}` : ''}
                  className={`${inputClass} pr-11 font-mono`}
                />
                <button
                  type="button"
                  onClick={() => setShow((s) => ({ ...s, [field]: !s[field] }))}
                  aria-label={show[field] ? 'Hide' : 'Show'}
                  className="absolute right-2 top-1/2 -translate-y-1/2 p-1.5 text-slate-400 hover:text-white cursor-pointer"
                >
                  {show[field] ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </label>
          );
        })}
      </div>

      {error && <p className="text-xs text-red-300 bg-red-500/10 border border-red-500/30 rounded-xl px-3 py-2">{error}</p>}

      <div className="flex justify-end gap-2">
        <button type="button" onClick={onCancel} className="px-4 py-2.5 rounded-xl text-sm text-slate-300 hover:text-white cursor-pointer">
          Cancel
        </button>
        <button
          type="submit"
          disabled={saving}
          className="px-5 py-2.5 rounded-xl text-sm font-semibold bg-[#157F4A] hover:bg-[#11663C] text-white disabled:opacity-50 cursor-pointer"
        >
          {saving ? 'Saving…' : isNew ? 'Save set' : 'Save changes'}
        </button>
      </div>
      <p className="text-[11px] text-slate-500">
        Saving a new set does not start using it. Send a test first, then make it active or add it to the fallback order.
      </p>
    </form>
  );
};

/* ------------------------------------------------------------------------ */
/* One set card                                                               */
/* ------------------------------------------------------------------------ */

const SetCard: React.FC<{
  set: SenderSet;
  position: number | null;
  nowSending: boolean;
  onState: (s: EmailSenderState) => void;
  onEdit: () => void;
}> = ({ set, position, nowSending, onState, onEdit }) => {
  const [busy, setBusy] = useState('');
  const [error, setError] = useState('');
  const [testOpen, setTestOpen] = useState(false);
  const [testTo, setTestTo] = useState('');
  const [testResult, setTestResult] = useState<{ ok: boolean; text: string } | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);

  const run = async (name: string, fn: () => Promise<EmailSenderState>) => {
    setBusy(name);
    setError('');
    try {
      onState(await fn());
    } catch (e) {
      setError(errorText(e));
    } finally {
      setBusy('');
    }
  };

  const sendTest = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy('test');
    setTestResult(null);
    try {
      const r = await emailSenderService.test(set.id, testTo.trim());
      if (r.status === 'sent') setTestResult({ ok: true, text: `Sent from ${r.from}. Check the inbox (and spam) of ${testTo.trim()}.` });
      else if (r.status === 'forbidden') setTestResult({ ok: false, text: 'Only the Super Admin can send test emails.' });
      else setTestResult({ ok: false, text: `${r.limit ? 'This account has hit its sending limit. ' : ''}${r.error}` });
      onState(await emailSenderService.get());
    } catch (err) {
      setTestResult({ ok: false, text: errorText(err) });
    } finally {
      setBusy('');
    }
  };

  return (
    <div className={`${cardClass} p-4 sm:p-5 ${set.is_active ? 'border-brand-500/60' : ''}`}>
      <div className="flex flex-wrap items-start gap-3">
        <div className={`shrink-0 w-10 h-10 rounded-xl flex items-center justify-center ${set.is_active ? 'bg-brand-600/20 text-brand-300' : 'bg-slate-800/60 text-slate-300'}`}>
          <Mail className="w-5 h-5" />
        </div>
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-1.5">
            <p className="text-sm font-bold text-white">{set.label}</p>
            <span className="text-[10px] uppercase tracking-wide px-1.5 py-0.5 rounded bg-slate-800 text-slate-300">
              {set.kind === 'gmail_api' ? 'Gmail API' : 'SMTP'}
            </span>
            {set.is_active && <span className="text-[10px] uppercase tracking-wide px-1.5 py-0.5 rounded bg-brand-600/30 text-brand-200">Active</span>}
            {!set.is_active && position !== null && (
              <span className="text-[10px] uppercase tracking-wide px-1.5 py-0.5 rounded bg-sky-500/15 text-sky-200">Fallback {position}</span>
            )}
            {nowSending && <span className="text-[10px] uppercase tracking-wide px-1.5 py-0.5 rounded bg-emerald-500/20 text-emerald-200">Sending now</span>}
            {set.paused_until && (
              <span className="text-[10px] uppercase tracking-wide px-1.5 py-0.5 rounded bg-amber-500/20 text-amber-200">Paused until {when(set.paused_until)}</span>
            )}
          </div>
          <p className="text-xs text-slate-400 mt-0.5 break-all">
            {set.sender_name} &lt;{set.sender_email}&gt;
          </p>
          <p className="text-[11px] text-slate-500 mt-0.5">
            {set.sent_today} sent today{set.last_sent_at ? ` · last sent ${when(set.last_sent_at)}` : ''}
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 mt-4 rounded-xl bg-[#141416]/60 border border-slate-800/80 p-3">
        {set.kind === 'smtp' && (
          <>
            <Field label="SMTP server" value={<span className="font-mono">{set.smtp_host}</span>} />
            <Field label="Port / SSL" value={<span className="font-mono">{`${set.smtp_port ?? '—'} · ${set.smtp_secure ? 'SSL on' : 'SSL off'}`}</span>} />
            <Field label="Username" value={<span className="font-mono">{set.smtp_username}</span>} />
          </>
        )}
        {SECRET_FIELDS[set.kind].map((field) => (
          <SecretValue key={field} set={set} field={field} />
        ))}
      </div>

      {set.last_error && (
        <div className="mt-3 flex items-start gap-2 rounded-xl border border-amber-500/30 bg-amber-500/10 px-3 py-2 text-[11px] text-amber-100">
          <AlertTriangle className="w-3.5 h-3.5 shrink-0 mt-0.5" />
          <span className="break-all">
            Last error {when(set.last_error_at)}: {set.last_error}
          </span>
        </div>
      )}

      <div className="flex flex-wrap items-center gap-2 mt-4">
        {!set.is_active && (
          <button type="button" className={smallBtn} disabled={!!busy} onClick={() => run('activate', () => emailSenderService.activate(set.id))}>
            {busy === 'activate' ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Star className="w-3.5 h-3.5" />} Make active
          </button>
        )}
        <button type="button" className={smallBtn} disabled={!!busy} onClick={() => setTestOpen((v) => !v)}>
          <Send className="w-3.5 h-3.5" /> Send test
        </button>
        <button type="button" className={smallBtn} disabled={!!busy} onClick={onEdit}>
          <Pencil className="w-3.5 h-3.5" /> Edit
        </button>
        {set.paused_until && (
          <button type="button" className={smallBtn} disabled={!!busy} onClick={() => run('resume', () => emailSenderService.resume(set.id))}>
            <Play className="w-3.5 h-3.5" /> Resume now
          </button>
        )}
        {!set.is_active &&
          (confirmDelete ? (
            <span className="inline-flex items-center gap-2 text-xs">
              <span className="text-slate-300">Delete this set and its keys?</span>
              <button
                type="button"
                disabled={!!busy}
                onClick={() => run('delete', () => emailSenderService.remove(set.id))}
                className="px-3 py-2 rounded-xl font-semibold bg-red-600/80 hover:bg-red-600 text-white disabled:opacity-60 cursor-pointer"
              >
                {busy === 'delete' ? 'Deleting…' : 'Delete'}
              </button>
              <button type="button" onClick={() => setConfirmDelete(false)} className="text-slate-400 hover:text-white cursor-pointer">
                Cancel
              </button>
            </span>
          ) : (
            <button type="button" onClick={() => setConfirmDelete(true)} className="inline-flex items-center gap-1.5 text-xs text-slate-400 hover:text-red-300 cursor-pointer ml-auto">
              <Trash2 className="w-3.5 h-3.5" /> Delete
            </button>
          ))}
      </div>

      {testOpen && (
        <form onSubmit={sendTest} className="mt-3 flex flex-col sm:flex-row gap-2">
          <input
            type="email"
            required
            value={testTo}
            onChange={(e) => setTestTo(e.target.value)}
            placeholder="Send a test to this address"
            className={inputClass}
          />
          <button
            type="submit"
            disabled={busy === 'test'}
            className="shrink-0 px-4 py-2.5 rounded-xl text-sm font-semibold bg-[#157F4A] hover:bg-[#11663C] text-white disabled:opacity-50 cursor-pointer"
          >
            {busy === 'test' ? 'Sending…' : 'Send test'}
          </button>
        </form>
      )}
      {testResult && (
        <div
          className={`mt-3 flex items-start gap-2 rounded-xl border px-3 py-2.5 text-xs ${
            testResult.ok ? 'border-brand-500/40 bg-brand-600/10 text-brand-100' : 'border-amber-500/40 bg-amber-500/10 text-amber-100'
          }`}
        >
          {testResult.ok ? <CheckCircle2 className="w-4 h-4 shrink-0" /> : <XCircle className="w-4 h-4 shrink-0" />}
          <span className="break-all">{testResult.text}</span>
        </div>
      )}
      {error && <p className="mt-3 text-xs text-red-300">{error}</p>}
      {set.updated_at && (
        <p className="mt-3 text-[11px] text-slate-600">
          Last changed {when(set.updated_at)}
          {set.updated_by ? ` by ${set.updated_by}` : ''}
        </p>
      )}
    </div>
  );
};

/* ------------------------------------------------------------------------ */
/* Fallback order                                                             */
/* ------------------------------------------------------------------------ */

const FallbackOrder: React.FC<{ state: EmailSenderState; onState: (s: EmailSenderState) => void }> = ({ state, onState }) => {
  const others = useMemo(() => state.sets.filter((s) => !s.is_active), [state.sets]);
  const initial = useMemo(
    () =>
      others
        .filter((s) => s.fallback_rank !== null)
        .sort((a, b) => (a.fallback_rank ?? 0) - (b.fallback_rank ?? 0))
        .map((s) => s.id),
    [others]
  );
  const [order, setOrder] = useState<string[]>(initial);
  const [autoSwitch, setAutoSwitch] = useState(state.auto_switch);
  const [pauseHours, setPauseHours] = useState(state.pause_hours);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [saved, setSaved] = useState(false);

  useEffect(() => setOrder(initial), [initial]);
  useEffect(() => {
    setAutoSwitch(state.auto_switch);
    setPauseHours(state.pause_hours);
  }, [state.auto_switch, state.pause_hours]);

  const byId = (id: string) => state.sets.find((s) => s.id === id);
  const active = state.sets.find((s) => s.is_active);
  const unused = others.filter((s) => !order.includes(s.id));

  const move = (index: number, delta: number) => {
    const next = [...order];
    const [item] = next.splice(index, 1);
    next.splice(index + delta, 0, item);
    setOrder(next);
  };

  const dirty =
    order.join(',') !== initial.join(',') || autoSwitch !== state.auto_switch || pauseHours !== state.pause_hours;

  const save = async () => {
    setBusy(true);
    setError('');
    setSaved(false);
    try {
      let next = state;
      if (order.join(',') !== initial.join(',')) next = await emailSenderService.order(order);
      if (autoSwitch !== state.auto_switch || pauseHours !== state.pause_hours) next = await emailSenderService.saveSettings(autoSwitch, pauseHours);
      onState(next);
      setSaved(true);
    } catch (e) {
      setError(errorText(e));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className={`${cardClass} p-4 sm:p-6 space-y-4`}>
      <div>
        <p className="text-base font-bold text-white">Automatic switching</p>
        <p className="text-xs text-slate-400 mt-1 leading-relaxed">
          Every email goes out from the active set. If it fails, the same email is tried with the fallback sets below, in this order. When a
          provider says the account hit its sending limit, that set is paused and the next one takes over until the pause ends.
        </p>
      </div>

      <label className="flex items-center gap-2 text-sm text-slate-200 cursor-pointer">
        <input type="checkbox" checked={autoSwitch} onChange={(e) => setAutoSwitch(e.target.checked)} className="accent-[#157F4A]" />
        Switch to the next set automatically
      </label>
      <label className="flex flex-wrap items-center gap-2 text-sm text-slate-200">
        Pause a set that hits its limit for
        <select
          value={pauseHours}
          onChange={(e) => setPauseHours(Number(e.target.value))}
          className="bg-[#141416] border border-slate-800 rounded-lg px-2 py-1 text-sm text-white"
        >
          {[1, 3, 6, 12, 24, 48].map((h) => (
            <option key={h} value={h}>
              {h} hour{h > 1 ? 's' : ''}
            </option>
          ))}
        </select>
        <span className="text-[11px] text-slate-500">(Gmail's daily limit resets over 24 hours)</span>
      </label>

      <ol className="space-y-2">
        {active && (
          <li className="flex items-center gap-3 rounded-xl border border-brand-500/40 bg-brand-600/10 px-3 py-2 text-sm">
            <span className="text-xs font-bold text-brand-200 w-16">Active</span>
            <span className="text-white truncate">{active.label}</span>
            <span className="text-xs text-slate-400 truncate">{active.sender_email}</span>
          </li>
        )}
        {order.map((id, i) => {
          const s = byId(id);
          if (!s) return null;
          return (
            <li key={id} className="flex items-center gap-3 rounded-xl border border-slate-800 bg-[#141416]/70 px-3 py-2 text-sm">
              <span className="text-xs font-bold text-sky-200 w-16">Then {i + 1}</span>
              <span className="text-white truncate flex-1 min-w-0">
                {s.label} <span className="text-xs text-slate-400">{s.sender_email}</span>
              </span>
              <button type="button" disabled={i === 0} onClick={() => move(i, -1)} aria-label="Move up" className="p-1 text-slate-400 hover:text-white disabled:opacity-30 cursor-pointer">
                <ArrowUp className="w-4 h-4" />
              </button>
              <button
                type="button"
                disabled={i === order.length - 1}
                onClick={() => move(i, 1)}
                aria-label="Move down"
                className="p-1 text-slate-400 hover:text-white disabled:opacity-30 cursor-pointer"
              >
                <ArrowDown className="w-4 h-4" />
              </button>
              <button type="button" onClick={() => setOrder(order.filter((x) => x !== id))} aria-label="Remove from fallback" className="p-1 text-slate-400 hover:text-red-300 cursor-pointer">
                <X className="w-4 h-4" />
              </button>
            </li>
          );
        })}
      </ol>

      {unused.length > 0 && (
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-xs text-slate-400">Not used as fallback:</span>
          {unused.map((s) => (
            <button
              key={s.id}
              type="button"
              onClick={() => setOrder([...order, s.id])}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs border border-slate-700 text-slate-300 hover:border-brand-500 hover:text-white cursor-pointer"
            >
              <Plus className="w-3 h-3" /> {s.label}
            </button>
          ))}
        </div>
      )}
      {others.length === 0 && <p className="text-xs text-slate-500">Add a second set to use it as a fallback.</p>}

      {error && <p className="text-xs text-red-300">{error}</p>}
      <div className="flex items-center justify-end gap-3">
        {saved && !dirty && <span className="text-xs text-brand-300">Saved</span>}
        <button
          type="button"
          onClick={save}
          disabled={!dirty || busy}
          className="px-5 py-2.5 rounded-xl text-sm font-semibold bg-[#157F4A] hover:bg-[#11663C] text-white disabled:opacity-50 cursor-pointer"
        >
          {busy ? 'Saving…' : 'Save switching'}
        </button>
      </div>
    </div>
  );
};

/* ------------------------------------------------------------------------ */
/* Section                                                                    */
/* ------------------------------------------------------------------------ */

export const AdminEmailSendingView: React.FC = () => {
  const [state, setState] = useState<EmailSenderState | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [editing, setEditing] = useState<{ input: SenderSetInput; existing: SenderSet | null } | null>(null);

  useEffect(() => {
    emailSenderService
      .get()
      .then(setState)
      .catch((e) => setError(errorText(e)))
      .finally(() => setLoading(false));
  }, []);

  const startEdit = (s: SenderSet) =>
    setEditing({
      existing: s,
      input: {
        id: s.id,
        label: s.label,
        kind: s.kind,
        sender_email: s.sender_email,
        sender_name: s.sender_name,
        smtp_host: s.smtp_host || '',
        smtp_port: s.smtp_port,
        smtp_secure: s.smtp_secure,
        smtp_username: s.smtp_username || '',
        secrets: {},
      },
    });

  if (loading) {
    return (
      <div className={`${cardClass} p-6 flex items-center gap-3 text-sm text-slate-400`}>
        <Loader2 className="w-4 h-4 animate-spin" /> Loading…
      </div>
    );
  }

  const nowSending = state?.sets.find((s) => s.id === state.now_sending) || null;
  const fallbackPosition = (s: SenderSet): number | null => {
    if (!state || s.fallback_rank === null || s.is_active) return null;
    const ranked = state.sets.filter((x) => !x.is_active && x.fallback_rank !== null).sort((a, b) => (a.fallback_rank ?? 0) - (b.fallback_rank ?? 0));
    return ranked.findIndex((x) => x.id === s.id) + 1;
  };

  return (
    <div className="max-w-4xl space-y-5">
      {error && <p className="text-sm text-red-300 bg-red-500/10 border border-red-500/30 rounded-xl px-3 py-2">{error}</p>}

      {state && (
        <>
          <div className={`${cardClass} p-4 sm:p-6`}>
            <div className="flex items-start gap-4">
              <div
                className={`shrink-0 w-11 h-11 rounded-xl flex items-center justify-center ${
                  nowSending ? 'bg-brand-600/20 text-brand-300' : 'bg-amber-500/15 text-amber-300'
                }`}
              >
                {nowSending ? <Mail className="w-5 h-5" /> : <Pause className="w-5 h-5" />}
              </div>
              <div className="min-w-0 flex-1">
                <p className="text-base font-bold text-white">
                  {nowSending ? `Emails go out from ${nowSending.label}` : 'Every set is paused or none is active'}
                </p>
                <p className="text-xs text-slate-400 mt-1 leading-relaxed break-all">
                  {nowSending
                    ? `${nowSending.sender_name} <${nowSending.sender_email}>. Sign-in and sign-up codes, approval emails and test emails all use this.`
                    : 'Emails will still be tried with the paused sets. Resume a set or add a new one.'}
                </p>
              </div>
              {!editing && (
                <button type="button" onClick={() => setEditing({ input: emptyForm(), existing: null })} className={smallBtn}>
                  <Plus className="w-3.5 h-3.5" /> Add set
                </button>
              )}
            </div>
          </div>

          {editing && (
            <SetForm
              key={editing.input.id || 'new'}
              initial={editing.input}
              existing={editing.existing}
              onCancel={() => setEditing(null)}
              onSaved={(s) => {
                setState(s);
                setEditing(null);
              }}
            />
          )}

          <div className="space-y-3">
            {state.sets.map((s) => (
              <SetCard
                key={s.id}
                set={s}
                position={fallbackPosition(s)}
                nowSending={s.id === state.now_sending}
                onState={setState}
                onEdit={() => startEdit(s)}
              />
            ))}
          </div>

          <FallbackOrder state={state} onState={setState} />
        </>
      )}

      <div className="flex items-start gap-2.5 text-[11px] text-slate-500 leading-relaxed px-1">
        <ShieldCheck className="w-4 h-4 shrink-0 text-slate-500" />
        <p>
          Keys and passwords are stored encrypted (Supabase Vault). Only the Super Admin can see them, one at a time with the eye button, and each
          view, change, switch and deletion is recorded in Activities.
        </p>
      </div>

      <details className={`${cardClass} p-4 sm:p-6 group`} open>
        <summary className="flex items-center justify-between cursor-pointer list-none">
          <span className="text-base font-bold text-white">Setup guide</span>
          <ChevronDown className="w-4 h-4 text-slate-400 group-open:rotate-180 transition-transform" />
        </summary>
        <EmailSetupGuide />
      </details>
    </div>
  );
};
