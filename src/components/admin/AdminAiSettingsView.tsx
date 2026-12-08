import React, { useEffect, useState } from 'react';
import { CheckCircle2, Eye, EyeOff, ExternalLink, KeyRound, Loader2, ShieldCheck, Trash2, XCircle, Zap } from 'lucide-react';
import { AiSettings, GEMINI_MODELS, KeyTestStatus, aiSettingsService } from '../../services/ai-settings-service';

const inputClass =
  'w-full bg-[#141416]/70 border border-slate-800 focus:border-brand-500 rounded-xl px-3.5 py-2.5 text-sm text-white placeholder-slate-500 focus:outline-none transition-colors';
const cardClass = 'bg-[#0F0F11]/90 border border-slate-800 rounded-2xl backdrop-blur-xl';
const CUSTOM = '__custom__';

const TEST_TEXT: Record<KeyTestStatus, { ok: boolean; text: string }> = {
  ok: { ok: true, text: 'The key works. Members get the AI review on their next check.' },
  not_configured: { ok: false, text: 'No key is saved yet.' },
  invalid_key: { ok: false, text: 'Google rejected this key. Check it was copied in full, or create a new one.' },
  model_unavailable: { ok: false, text: 'The key is fine, but this model is not available to it. Pick another model.' },
  busy: { ok: false, text: 'The key works but has hit its limit for now. Try again in a few minutes.' },
  forbidden: { ok: false, text: 'Your account cannot manage this key.' },
  error: { ok: false, text: 'Could not reach Gemini to test the key. Try again in a moment.' },
};

function when(iso: string | null): string {
  if (!iso) return '';
  return new Date(iso).toLocaleString(undefined, { day: 'numeric', month: 'short', year: 'numeric', hour: 'numeric', minute: '2-digit' });
}

export const AdminAiSettingsView: React.FC = () => {
  const [settings, setSettings] = useState<AiSettings | null>(null);
  const [loading, setLoading] = useState(true);
  const [key, setKey] = useState('');
  const [showKey, setShowKey] = useState(false);
  const [modelChoice, setModelChoice] = useState(GEMINI_MODELS[0].id);
  const [customModel, setCustomModel] = useState('');
  const [saving, setSaving] = useState(false);
  const [testing, setTesting] = useState(false);
  const [removing, setRemoving] = useState(false);
  const [confirmRemove, setConfirmRemove] = useState(false);
  const [error, setError] = useState('');
  const [test, setTest] = useState<KeyTestStatus | null>(null);

  const apply = (s: AiSettings) => {
    setSettings(s);
    const known = GEMINI_MODELS.some((m) => m.id === s.model);
    setModelChoice(known ? s.model : CUSTOM);
    setCustomModel(known ? '' : s.model);
  };

  useEffect(() => {
    aiSettingsService
      .get()
      .then(apply)
      .catch((e) => setError(e instanceof Error ? e.message : String(e)))
      .finally(() => setLoading(false));
  }, []);

  const model = modelChoice === CUSTOM ? customModel.trim() : modelChoice;
  const keyChanged = key.trim() !== '';
  const modelChanged = settings ? model !== settings.model : false;

  const runTest = async () => {
    setTesting(true);
    setTest(null);
    setTest(await aiSettingsService.test().catch(() => 'error' as KeyTestStatus));
    setTesting(false);
  };

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setTest(null);
    if (!settings?.configured && !keyChanged) return setError('Paste the Gemini API key first.');
    if (!model) return setError('Choose a model.');
    setSaving(true);
    try {
      apply(await aiSettingsService.save(key.trim(), model));
      setKey('');
      setShowKey(false);
      setSaving(false);
      await runTest();
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
      setSaving(false);
    }
  };

  const remove = async () => {
    setRemoving(true);
    setError('');
    setTest(null);
    try {
      apply(await aiSettingsService.clear());
      setConfirmRemove(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setRemoving(false);
    }
  };

  if (loading) {
    return (
      <div className={`${cardClass} p-6 flex items-center gap-3 text-sm text-slate-400`}>
        <Loader2 className="w-4 h-4 animate-spin" /> Loading…
      </div>
    );
  }

  const testInfo = test ? TEST_TEXT[test] : null;

  return (
    <div className="max-w-3xl space-y-5">
      {/* Status */}
      <div className={`${cardClass} p-4 sm:p-6`}>
        <div className="flex items-start gap-4">
          <div
            className={`shrink-0 w-11 h-11 rounded-xl flex items-center justify-center ${
              settings?.configured ? 'bg-brand-600/20 text-brand-300' : 'bg-amber-500/15 text-amber-300'
            }`}
          >
            <KeyRound className="w-5 h-5" />
          </div>
          <div className="min-w-0 flex-1">
            <p className="text-base font-bold text-white">
              {settings?.configured ? 'AI review is on' : settings ? 'AI review is off' : 'Gemini key'}
            </p>
            {settings?.configured ? (
              <p className="text-xs text-slate-400 mt-1 leading-relaxed">
                Key ending <span className="font-mono text-slate-200">••••{settings.key_hint || '????'}</span> · model{' '}
                <span className="font-mono text-slate-200">{settings.model}</span>
                {settings.updated_at && (
                  <>
                    <br />
                    Last changed {when(settings.updated_at)}
                    {settings.updated_by ? ` by ${settings.updated_by}` : ''}
                  </>
                )}
              </p>
            ) : settings ? (
              <p className="text-xs text-slate-400 mt-1 leading-relaxed">
                Members still get the keyword match. Add a key below to switch on the AI recruiter review.
              </p>
            ) : null}
          </div>
          {settings?.configured && (
            <button
              type="button"
              onClick={runTest}
              disabled={testing}
              className="shrink-0 inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold border border-slate-700 text-slate-200 hover:border-brand-500 hover:text-white disabled:opacity-60 cursor-pointer"
            >
              {testing ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Zap className="w-3.5 h-3.5" />}
              {testing ? 'Testing…' : 'Test key'}
            </button>
          )}
        </div>

        {testInfo && (
          <div
            className={`mt-4 flex items-start gap-2 rounded-xl border px-3 py-2.5 text-xs ${
              testInfo.ok ? 'border-brand-500/40 bg-brand-600/10 text-brand-100' : 'border-amber-500/40 bg-amber-500/10 text-amber-100'
            }`}
          >
            {testInfo.ok ? <CheckCircle2 className="w-4 h-4 shrink-0" /> : <XCircle className="w-4 h-4 shrink-0" />}
            <span>{testInfo.text}</span>
          </div>
        )}
      </div>

      {/* Form */}
      {settings && (
        <form onSubmit={save} className={`${cardClass} p-4 sm:p-6 space-y-5`}>
          <div>
            <label className="block text-xs font-medium text-slate-300 mb-1.5">
              {settings.configured ? 'New API key (leave empty to keep the current one)' : 'Gemini API key'}
            </label>
            <div className="relative">
              <input
                type={showKey ? 'text' : 'password'}
                autoComplete="off"
                spellCheck={false}
                value={key}
                onChange={(e) => setKey(e.target.value)}
                placeholder={settings.configured ? `••••••••••••${settings.key_hint || ''}` : 'AIza…'}
                className={`${inputClass} pr-11 font-mono`}
              />
              <button
                type="button"
                onClick={() => setShowKey((v) => !v)}
                aria-label={showKey ? 'Hide key' : 'Show key'}
                className="absolute right-2 top-1/2 -translate-y-1/2 p-1.5 text-slate-400 hover:text-white cursor-pointer"
              >
                {showKey ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
            <a
              href="https://aistudio.google.com/app/apikey"
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1 text-[11px] text-brand-300 hover:text-brand-200 mt-2"
            >
              Get a free key from Google AI Studio <ExternalLink className="w-3 h-3" />
            </a>
          </div>

          <div>
            <p className="text-xs font-medium text-slate-300 mb-2">Model</p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {[...GEMINI_MODELS, { id: CUSTOM, label: 'Other model', note: 'Type any Gemini model name.' }].map((m) => {
                const selected = modelChoice === m.id;
                return (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => setModelChoice(m.id)}
                    className={`text-left rounded-xl border px-3.5 py-3 cursor-pointer transition-colors ${
                      selected ? 'border-brand-500 bg-brand-600/15 text-white' : 'border-slate-800 bg-[#141416]/70 text-slate-300 hover:border-slate-600'
                    }`}
                  >
                    <span className="block text-sm font-semibold">{m.label}</span>
                    <span className="block text-[11px] text-slate-400 mt-0.5">{m.note}</span>
                  </button>
                );
              })}
            </div>
            {modelChoice === CUSTOM && (
              <input
                value={customModel}
                onChange={(e) => setCustomModel(e.target.value)}
                placeholder="e.g. gemini-3.6-flash"
                className={`${inputClass} mt-2 font-mono`}
              />
            )}
          </div>

          {error && <p className="text-xs text-red-300 bg-red-500/10 border border-red-500/30 rounded-xl px-3 py-2">{error}</p>}

          <div className="flex flex-col-reverse sm:flex-row sm:items-center sm:justify-between gap-3">
            {settings.configured ? (
              confirmRemove ? (
                <div className="flex items-center gap-2 text-xs">
                  <span className="text-slate-300">Turn off the AI review?</span>
                  <button
                    type="button"
                    onClick={remove}
                    disabled={removing}
                    className="px-3 py-2 rounded-xl font-semibold bg-red-600/80 hover:bg-red-600 text-white disabled:opacity-60 cursor-pointer"
                  >
                    {removing ? 'Removing…' : 'Remove key'}
                  </button>
                  <button type="button" onClick={() => setConfirmRemove(false)} className="px-3 py-2 rounded-xl text-slate-300 hover:text-white cursor-pointer">
                    Cancel
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => setConfirmRemove(true)}
                  className="inline-flex items-center gap-1.5 text-xs text-slate-400 hover:text-red-300 cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" /> Remove key
                </button>
              )
            ) : (
              <span />
            )}
            <button
              type="submit"
              disabled={saving || (settings.configured && !keyChanged && !modelChanged)}
              className="px-5 py-2.5 rounded-xl text-sm font-semibold bg-[#157F4A] hover:bg-[#11663C] text-white disabled:opacity-50 cursor-pointer"
            >
              {saving ? 'Saving…' : settings.configured ? 'Save changes' : 'Save and switch on'}
            </button>
          </div>
        </form>
      )}

      <div className="flex items-start gap-2.5 text-[11px] text-slate-500 leading-relaxed px-1">
        <ShieldCheck className="w-4 h-4 shrink-0 text-slate-500" />
        <p>
          The key is stored encrypted in the database and is never shown again, to anyone. Only the CV checker on the server reads it. Members' emails,
          phone numbers and links are removed before a CV is sent to Gemini. Every change is recorded in Activities.
        </p>
      </div>
    </div>
  );
};
