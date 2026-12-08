import React, { useMemo, useRef, useState } from 'react';
import { CheckCircle2, AlertTriangle, XCircle, FileText, ScanSearch, Upload, Loader2, Circle, MinusCircle } from 'lucide-react';
import { LocalReport, TermRow, Check, analyse, guessJobTitle } from './atsLocal';
import { getSupabase } from '../../lib/supabase';
import { getStudentSession } from '../../lib/session';
import { loadToolState } from '../../services/member-tools-service';
import { Field, Notice, Panel, SectionTitle, ghostBtn, greenBtn, inputCls } from './ui';
import { CvData, cvToText } from './cv';
import { trackUsage } from '../../lib/usage';

interface AtsResult {
  score: number;
  /** Added in the five-part scoring; older responses may not have them. */
  verdict?: string;
  breakdown?: Array<{ key: string; label: string; max: number; score: number }>;
  summary: string;
  matched_keywords: string[];
  missing_keywords: string[];
  missing_skills: string[];
  suggestions: string[];
}

/** Both texts need at least this much to be worth comparing (the server agrees). */
const MIN_CHARS = 80;

/** Text from a .txt or .pdf file, read in the browser. */
async function readFileText(file: File): Promise<string> {
  if (file.type === 'application/pdf' || file.name.toLowerCase().endsWith('.pdf')) {
    // The legacy build also runs on older iPhone Safari, where the modern
    // build fails before reading a single page.
    const pdfjs = await import('pdfjs-dist/legacy/build/pdf.mjs');
    const worker = await import('pdfjs-dist/legacy/build/pdf.worker.min.mjs?url');
    pdfjs.GlobalWorkerOptions.workerSrc = worker.default;
    const pdf = await pdfjs.getDocument({ data: await file.arrayBuffer() }).promise;
    const pages: string[] = [];
    for (let i = 1; i <= Math.min(pdf.numPages, 6); i++) {
      const page = await pdf.getPage(i);
      const content = await page.getTextContent();
      pages.push(content.items.map((it) => ('str' in it ? it.str : '')).join(' '));
    }
    return pages.join('\n').replace(/[ \t]+/g, ' ').trim();
  }
  return (await file.text()).trim();
}

/** Contact details never leave the browser (the server strips them again). */
function stripContacts(text: string): string {
  return text
    .replace(/[\w.+-]+@[\w-]+(\.[\w-]+)+/g, '[email]')
    .replace(/(https?:\/\/|www\.)\S+/gi, '[link]')
    .replace(/\+?\d[\d\s().-]{8,}\d/g, '[phone]');
}

const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));

const UploadButton: React.FC<{ onText: (t: string, name: string) => void; onError: (m: string) => void }> = ({ onText, onError }) => {
  const [reading, setReading] = useState(false);
  return (
    <label className={`${ghostBtn} relative ${reading ? 'opacity-70' : ''}`}>
      {reading ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Upload className="w-3.5 h-3.5" />}
      {reading ? 'Reading file…' : 'Upload PDF or .txt'}
      <input
        type="file"
        accept=".pdf,.txt,application/pdf,text/plain"
        disabled={reading}
        className="absolute inset-0 opacity-0 cursor-pointer"
        onChange={async (e) => {
          const file = e.target.files?.[0];
          e.target.value = '';
          if (!file) return;
          if (file.size > 5 * 1024 * 1024) return onError('That file is over 5 MB.');
          setReading(true);
          try {
            const text = await readFileText(file);
            if (text.length < 40) onError(`No text found in "${file.name}". If it is a scanned PDF, paste the text instead.`);
            else onText(text, file.name);
          } catch {
            onError(`Could not read "${file.name}". Paste the text instead.`);
          }
          setReading(false);
        }}
      />
    </label>
  );
};

/** Live "is this box ready" line under each text box. */
const Readiness: React.FC<{ text: string; source?: string; flagged: boolean }> = ({ text, source, flagged }) => {
  const n = text.trim().length;
  if (!n) return <p className={`mt-1.5 text-[11px] ${flagged ? 'text-red-300 font-semibold' : 'text-slate-500'}`}>{flagged ? 'This box is empty. Paste the text or upload a file.' : 'Paste the text or upload a file.'}</p>;
  if (n < MIN_CHARS) return <p className={`mt-1.5 text-[11px] ${flagged ? 'text-red-300 font-semibold' : 'text-amber-300'}`}>Only {n} characters. Add a bit more (at least {MIN_CHARS}).</p>;
  return (
    <p className="mt-1.5 text-[11px] text-brand-300 flex items-center gap-1">
      <CheckCircle2 className="w-3 h-3" /> {source ? `Loaded from ${source} · ` : ''}{n.toLocaleString()} characters
    </p>
  );
};

type StepState = 'wait' | 'run' | 'done' | 'skip' | 'fail';
interface Step { label: string; state: StepState; note?: string }

const STEP_LABELS = ['Reading the job post', 'Reading your CV', 'Matching keywords and skills', 'Checking ATS formatting', 'AI recruiter review'];

const StepIcon: React.FC<{ state: StepState }> = ({ state }) => {
  if (state === 'run') return <Loader2 className="w-4 h-4 shrink-0 animate-spin text-brand-300" />;
  if (state === 'done') return <CheckCircle2 className="w-4 h-4 shrink-0 text-brand-300" />;
  if (state === 'skip') return <MinusCircle className="w-4 h-4 shrink-0 text-slate-500" />;
  if (state === 'fail') return <AlertTriangle className="w-4 h-4 shrink-0 text-amber-300" />;
  return <Circle className="w-4 h-4 shrink-0 text-slate-600" />;
};

const Progress: React.FC<{ steps: Step[] }> = ({ steps }) => (
  <Panel>
    <ol className="space-y-2.5" aria-live="polite">
      {steps.map((s) => (
        <li key={s.label} className="flex items-start gap-2.5">
          <span className="mt-0.5"><StepIcon state={s.state} /></span>
          <div className="min-w-0">
            <p className={`text-sm font-semibold ${s.state === 'wait' ? 'text-slate-500' : 'text-white'}`}>{s.label}</p>
            {s.note && <p className="text-xs text-slate-400">{s.note}</p>}
          </div>
        </li>
      ))}
    </ol>
  </Panel>
);

const Chips: React.FC<{ items: string[]; tone: 'green' | 'red' | 'amber' }> = ({ items, tone }) => {
  const cls = tone === 'green' ? 'bg-brand-500/15 text-brand-200 border-brand-500/30' : tone === 'red' ? 'bg-red-500/15 text-red-200 border-red-500/30' : 'bg-amber-500/15 text-amber-200 border-amber-500/30';
  if (!items.length) return <p className="text-xs text-slate-500">None</p>;
  return (
    <div className="flex flex-wrap gap-1.5">
      {items.map((k, i) => <span key={i} className={`rounded-full border px-2.5 py-1 text-xs font-semibold ${cls}`}>{k}</span>)}
    </div>
  );
};

type AiOutcome = { ok: true; result: AtsResult } | { ok: false; kind: 'not_set_up' | 'error'; message: string };

/** Asks the ats-check Edge Function for a recruiter-style review. */
async function askAi(cv: string, jd: string): Promise<AiOutcome> {
  const notSetUp: AiOutcome = { ok: false, kind: 'not_set_up', message: 'Not switched on yet. Your keyword match below is complete without it.' };
  try {
    const client = getSupabase();
    if (!client) return { ok: false, kind: 'error', message: 'You seem to be offline. The keyword match below still works.' };
    const { data, error: fnError } = await client.functions.invoke('ats-check', {
      body: { token: getStudentSession()?.token, cv_text: stripContacts(cv), jd_text: stripContacts(jd) },
    });
    if (fnError) {
      // An undeployed function answers 404 without CORS headers, which the
      // browser reports as a failed fetch.
      const status = (fnError as { context?: { status?: number } }).context?.status;
      if (status === 404 || (fnError.name === 'FunctionsFetchError' && navigator.onLine)) return notSetUp;
      return { ok: false, kind: 'error', message: 'Could not reach the AI right now. Try again in a moment.' };
    }
    if (data?.status === 'ok') return { ok: true, result: data.result };
    if (data?.status === 'not_configured') return notSetUp;
    if (data?.status === 'busy') return { ok: false, kind: 'error', message: 'The AI is busy (free daily limit). Try again in a few minutes.' };
    if (data?.status === 'invalid_session') return { ok: false, kind: 'error', message: 'Your session ended. Log in again to get the AI review.' };
    return { ok: false, kind: 'error', message: 'The AI review failed. Try again.' };
  } catch {
    return { ok: false, kind: 'error', message: 'Could not reach the AI right now. Try again in a moment.' };
  }
}

export const AtsChecker: React.FC<{ onOpenCv?: () => void }> = ({ onOpenCv }) => {
  const [jd, setJd] = useState('');
  const [cv, setCv] = useState('');
  const [jdSource, setJdSource] = useState('');
  const [cvSource, setCvSource] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [flagged, setFlagged] = useState(false);
  const [steps, setSteps] = useState<Step[] | null>(null);
  const [result, setResult] = useState<AtsResult | null>(null);
  const [title, setTitle] = useState('');
  const [report, setReport] = useState<LocalReport | null>(null);
  const [texts, setTexts] = useState<{ cv: string; jd: string }>({ cv: '', jd: '' });
  const runId = useRef(0);
  const guessedTitle = useMemo(() => guessJobTitle(jd), [jd]);

  const useBuilderCv = async () => {
    setError('');
    try {
      const data = await loadToolState<CvData>('cv');
      if (data) {
        setCv(cvToText(data));
        setCvSource('the CV builder');
      } else setError('You have not saved a CV in the CV builder yet.');
    } catch {
      setError('Could not load your CV. Paste it instead.');
    }
  };

  const jdOk = jd.trim().length >= MIN_CHARS;
  const cvOk = cv.trim().length >= MIN_CHARS;

  const check = async () => {
    setError('');
    if (!jdOk || !cvOk) {
      // Say exactly what is missing instead of a dead button.
      setFlagged(true);
      setError(!jdOk && !cvOk ? 'Add the job description and your CV first.' : !jdOk ? 'Add the job description first (at least 80 characters).' : 'Add your CV first (at least 80 characters).');
      return;
    }
    const id = ++runId.current;
    const live = () => runId.current === id;
    const set = (i: number, state: StepState, note?: string) =>
      live() && setSteps((prev) => (prev ? prev.map((s, j) => (j === i ? { ...s, state, note } : s)) : prev));

    setBusy(true);
    setFlagged(false);
    setResult(null);
    setReport(null);
    setSteps(STEP_LABELS.map((label) => ({ label, state: 'wait' })));
    setTimeout(() => document.getElementById('ats-progress')?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 50);

    set(0, 'run');
    await wait(350);
    const jobTitle = title || guessedTitle;
    set(0, 'done', jobTitle ? `Job title: ${jobTitle}` : undefined);
    set(1, 'run');
    await wait(350);
    set(1, 'done', `${cv.trim().split(/\s+/).length.toLocaleString()} words`);
    set(2, 'run');
    await wait(400);
    const local = analyse(cv, jd, jobTitle);
    set(2, 'done', `${local.matchRate}% match`);
    set(3, 'run');
    await wait(300);
    const issues = [...local.searchability, ...local.recruiterTips].filter((c) => !c.ok).length;
    set(3, 'done', issues ? `${issues} item${issues === 1 ? '' : 's'} to fix` : 'No issues found');
    if (!live()) return;
    setTexts({ cv, jd });
    setReport(local);

    trackUsage('action', 'ats_check');
    set(4, 'run', 'Reading both texts like a recruiter…');
    const ai = await askAi(cv, jd);
    if (!live()) return;
    if (ai.ok) {
      trackUsage('action', 'ats_ai');
      setResult(ai.result);
      set(4, 'done', `AI score ${ai.result.score}`);
    } else set(4, ai.kind === 'not_set_up' ? 'skip' : 'fail', ai.message);
    setBusy(false);
  };

  const scoreTone = result ? (result.score >= 75 ? 'text-brand-300' : result.score >= 50 ? 'text-amber-300' : 'text-red-300') : '';

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <Panel>
          <SectionTitle action={<UploadButton onText={(t, n) => { setJd(t); setJdSource(n); setError(''); }} onError={setError} />}>Job description</SectionTitle>
          <Field label="Job title" hint={guessedTitle && !title ? `Detected: "${guessedTitle}". Type to change it.` : 'The exact title from the post. Recruiters often search by it.'} className="mb-3">
            <input value={title} onChange={(e) => setTitle(e.target.value)} placeholder={guessedTitle || 'Management Trainee Officer'} className={inputCls} />
          </Field>
          <Field label="Paste the full job post">
            <textarea rows={12} value={jd} onChange={(e) => { setJd(e.target.value); setJdSource(''); }} placeholder="Responsibilities, requirements, skills…" className={inputCls} />
          </Field>
          <Readiness text={jd} source={jdSource} flagged={flagged} />
        </Panel>
        <Panel>
          <SectionTitle action={<UploadButton onText={(t, n) => { setCv(t); setCvSource(n); setError(''); }} onError={setError} />}>Your CV</SectionTitle>
          <Field label="Paste your CV text">
            <textarea rows={12} value={cv} onChange={(e) => { setCv(e.target.value); setCvSource(''); }} className={inputCls} />
          </Field>
          <Readiness text={cv} source={cvSource} flagged={flagged} />
          <div className="flex flex-wrap gap-2 mt-3">
            <button type="button" onClick={useBuilderCv} className={ghostBtn}><FileText className="w-3.5 h-3.5" /> Use my CV from the builder</button>
            {onOpenCv && <button type="button" onClick={onOpenCv} className={ghostBtn}>Open CV builder</button>}
          </div>
        </Panel>
      </div>

      <div className="flex flex-wrap items-center gap-3">
        <button type="button" disabled={busy} onClick={check} className={`${greenBtn} px-5 py-2.5 text-sm`}>
          {busy ? <Loader2 className="w-4 h-4 animate-spin" /> : <ScanSearch className="w-4 h-4" />} {busy ? 'Checking…' : 'Check match'}
        </button>
        <p className="text-[11px] text-slate-500 max-w-xl">The keyword match runs on this device. For the AI review, your email, phone and links are removed first. Nothing is stored.</p>
      </div>

      {error && <Notice tone="error">{error}</Notice>}

      {steps && <div id="ats-progress" className="scroll-mt-24"><Progress steps={steps} /></div>}

      {report && <ReportView report={report} cv={texts.cv} jd={texts.jd} />}

      {result && (
        <Panel>
          <SectionTitle>AI recruiter review</SectionTitle>
          <div className="flex flex-col sm:flex-row gap-5">
            <div className="shrink-0 text-center sm:w-36">
              <p className={`font-display text-5xl font-black ${scoreTone}`}>{result.score}</p>
              <p className="text-xs uppercase tracking-[0.16em] font-bold text-slate-400 mt-1">AI score</p>
              <div className="h-2 rounded-full bg-slate-800 overflow-hidden mt-3">
                <div className="h-full bg-brand-500 rounded-full" style={{ width: `${result.score}%` }} />
              </div>
              {result.verdict && <p className={`text-sm font-semibold mt-2 ${scoreTone}`}>{result.verdict}</p>}
            </div>
            <div className="min-w-0 flex-1 space-y-4">
              <p className="text-sm text-slate-200 leading-relaxed">{result.summary}</p>
              {result.breakdown && result.breakdown.length > 0 && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-2.5">
                  {result.breakdown.map((b) => {
                    const pct = b.max ? Math.round((100 * b.score) / b.max) : 0;
                    return (
                      <div key={b.key}>
                        <div className="flex items-baseline justify-between gap-2 text-xs">
                          <span className="text-slate-300">{b.label}</span>
                          <span className="font-mono text-slate-400">{b.score}/{b.max}</span>
                        </div>
                        <div className="h-1.5 rounded-full bg-slate-800 overflow-hidden mt-1">
                          <div className="h-full rounded-full" style={{ width: `${pct}%`, background: tone(pct) }} />
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
              <div>
                <p className="text-xs font-semibold text-slate-300 mb-2">Missing keywords</p>
                <Chips items={result.missing_keywords} tone="red" />
              </div>
              <div>
                <p className="text-xs font-semibold text-slate-300 mb-2">Missing skills</p>
                <Chips items={result.missing_skills} tone="amber" />
              </div>
              <div>
                <p className="text-xs font-semibold text-slate-300 mb-2">Already matching</p>
                <Chips items={result.matched_keywords} tone="green" />
              </div>
              {result.suggestions.length > 0 && (
                <div>
                  <p className="text-xs font-semibold text-slate-300 mb-2">Suggestions</p>
                  <ol className="list-decimal pl-5 space-y-1.5 text-sm text-slate-200">
                    {result.suggestions.map((s, i) => <li key={i}>{s}</li>)}
                  </ol>
                </div>
              )}
            </div>
          </div>
        </Panel>
      )}
    </div>
  );
};

// ------------------------------------------------------------- report view

const tone = (n: number) => (n >= 75 ? '#4ade80' : n >= 50 ? '#fbbf24' : '#f87171');

const Gauge: React.FC<{ value: number }> = ({ value }) => {
  const r = 52;
  const c = 2 * Math.PI * r;
  return (
    <svg viewBox="0 0 128 128" className="w-32 h-32" role="img" aria-label={`Match rate ${value} percent`}>
      <circle cx="64" cy="64" r={r} fill="none" stroke="rgba(255,255,255,0.08)" strokeWidth="11" />
      <circle cx="64" cy="64" r={r} fill="none" stroke={tone(value)} strokeWidth="11" strokeLinecap="round"
        strokeDasharray={`${(value / 100) * c} ${c}`} transform="rotate(-90 64 64)" />
      <text x="64" y="62" textAnchor="middle" className="fill-white" style={{ font: '900 30px var(--font-display, sans-serif)' }}>{value}%</text>
      <text x="64" y="82" textAnchor="middle" className="fill-slate-400" style={{ font: '700 9px sans-serif', letterSpacing: '1.5px' }}>MATCH RATE</text>
    </svg>
  );
};

const Bar: React.FC<{ label: string; value: number; weight: string }> = ({ label, value, weight }) => (
  <div>
    <div className="flex justify-between text-xs"><span className="text-slate-300 font-semibold">{label} <span className="text-slate-500 font-normal">· {weight}</span></span><span className="text-slate-400">{Math.round(value * 100)}%</span></div>
    <div className="mt-1 h-1.5 rounded-full bg-slate-800 overflow-hidden"><div className="h-full rounded-full" style={{ width: `${value * 100}%`, background: tone(value * 100) }} /></div>
  </div>
);

const CheckList: React.FC<{ items: Check[] }> = ({ items }) => (
  <ul className="space-y-2">
    {items.map((c) => (
      <li key={c.id} className="flex items-start gap-2.5">
        {c.ok ? <CheckCircle2 className="w-4 h-4 mt-0.5 shrink-0 text-brand-300" />
          : c.level === 'fail' ? <XCircle className="w-4 h-4 mt-0.5 shrink-0 text-red-300" />
          : <AlertTriangle className="w-4 h-4 mt-0.5 shrink-0 text-amber-300" />}
        <div className="min-w-0">
          <p className="text-sm font-semibold text-white">{c.label}</p>
          <p className="text-xs text-slate-400">{c.detail}</p>
        </div>
      </li>
    ))}
  </ul>
);

const TermTable: React.FC<{ rows: TermRow[]; empty: string }> = ({ rows, empty }) => {
  if (!rows.length) return <p className="text-xs text-slate-500">{empty}</p>;
  return (
    <div className="overflow-hidden rounded-xl border border-slate-800">
      <table className="w-full text-xs">
        <thead className="bg-slate-900/80 text-slate-400">
          <tr><th className="text-left font-semibold px-3 py-2">Keyword</th><th className="font-semibold px-2 py-2 w-16">Post</th><th className="font-semibold px-2 py-2 w-16">Your CV</th></tr>
        </thead>
        <tbody>
          {rows.map((r) => (
            <tr key={r.term} className="border-t border-slate-800/80">
              <td className="px-3 py-1.5 text-slate-200 capitalize">
                {r.cv > 0 ? <CheckCircle2 className="inline w-3.5 h-3.5 mr-1.5 -mt-0.5 text-brand-300" /> : <XCircle className="inline w-3.5 h-3.5 mr-1.5 -mt-0.5 text-red-300" />}
                {r.term}
              </td>
              <td className="px-2 py-1.5 text-center text-slate-400">{r.jd}</td>
              <td className={`px-2 py-1.5 text-center font-semibold ${r.cv > 0 ? 'text-brand-300' : 'text-red-300'}`}>{r.cv}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
};

/**
 * The text with every keyword from the report marked: green where your CV has
 * it, red (in the job post only) where it is missing.
 */
const Highlighted: React.FC<{ text: string; rows: TermRow[]; showMissing: boolean }> = ({ text, rows, showMissing }) => {
  const parts = useMemo(() => {
    const terms = rows.filter((r) => r.cv > 0 || showMissing).map((r) => r.term).filter(Boolean);
    if (!terms.length || !text) return [{ t: text, m: null as null | boolean }];
    const matched = new Set(rows.filter((r) => r.cv > 0).map((r) => r.term.toLowerCase()));
    const esc = (x: string) => x.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    // Longest first, so "power bi" wins over "power".
    const re = new RegExp(`(?<![A-Za-z0-9])(${terms.sort((a, b) => b.length - a.length).map(esc).join('|')})s?(?![A-Za-z0-9])`, 'gi');
    const out: Array<{ t: string; m: null | boolean }> = [];
    let last = 0;
    for (const m of text.matchAll(re)) {
      const i = m.index ?? 0;
      if (i > last) out.push({ t: text.slice(last, i), m: null });
      const key = m[1].toLowerCase();
      out.push({ t: m[0], m: matched.has(key) });
      last = i + m[0].length;
    }
    if (last < text.length) out.push({ t: text.slice(last), m: null });
    return out;
  }, [text, rows, showMissing]);
  return (
    <div className="max-h-80 overflow-y-auto rounded-xl border border-slate-800 bg-slate-950/50 p-3 text-xs leading-relaxed text-slate-300 whitespace-pre-wrap break-words">
      {parts.map((p, i) =>
        p.m === null ? <React.Fragment key={i}>{p.t}</React.Fragment>
        : p.m ? <mark key={i} className="rounded px-0.5 bg-brand-500/25 text-brand-100 font-semibold">{p.t}</mark>
        : <mark key={i} className="rounded px-0.5 bg-red-500/20 text-red-100 underline decoration-red-400/70 decoration-dotted underline-offset-2">{p.t}</mark>,
      )}
    </div>
  );
};

const MatchedText: React.FC<{ report: LocalReport; cv: string; jd: string }> = ({ report, cv, jd }) => {
  const [tab, setTab] = useState<'jd' | 'cv'>('jd');
  const rows = useMemo(() => [...report.hardSkills, ...report.softSkills, ...report.otherKeywords], [report]);
  const hit = rows.filter((r) => r.cv > 0).length;
  if (!rows.length) return null;
  return (
    <Panel>
      <SectionTitle
        action={
          <div role="tablist" className="inline-flex rounded-full border border-white/10 p-0.5">
            {(['jd', 'cv'] as const).map((t) => (
              <button key={t} type="button" role="tab" aria-selected={tab === t} onClick={() => setTab(t)}
                className={`px-3 py-1 rounded-full text-[11px] font-semibold cursor-pointer ${tab === t ? 'bg-[#157F4A] text-white' : 'text-slate-300'}`}>
                {t === 'jd' ? 'Job post' : 'Your CV'}
              </button>
            ))}
          </div>
        }
      >
        Matched words
      </SectionTitle>
      <p className="mb-2 text-[11px] text-slate-400">
        <span className="rounded px-1 bg-brand-500/25 text-brand-100 font-semibold">Green</span> words are in both. {tab === 'jd' && <><span className="rounded px-1 bg-red-500/20 text-red-100">Red</span> words are in the post but not your CV. </>}{hit} of {rows.length} keywords matched.
      </p>
      <Highlighted text={tab === 'jd' ? jd : cv} rows={rows} showMissing={tab === 'jd'} />
    </Panel>
  );
};

const ReportView: React.FC<{ report: LocalReport; cv: string; jd: string }> = ({ report, cv, jd }) => {
  const missingHard = report.hardSkills.filter((r) => r.cv === 0).map((r) => r.term);
  const issues = [...report.searchability, ...report.recruiterTips].filter((c) => !c.ok).length;
  return (
    <div id="ats-report" className="space-y-4 scroll-mt-24">
      <Panel>
        <div className="flex flex-col sm:flex-row items-center sm:items-start gap-5">
          <Gauge value={report.matchRate} />
          <div className="min-w-0 flex-1 w-full space-y-2.5">
            <p className="text-sm text-slate-200">
              {report.matchRate >= 75 ? 'Strong match. Fix the flagged items and apply.' : report.matchRate >= 50 ? 'Partial match. Add the missing skills you genuinely have, then scan again. Aim for 75% or more.' : 'Weak match. Tailor your CV to this post before applying: add the missing skills you have and use the job title.'}
              {' '}{issues ? `${issues} item${issues === 1 ? '' : 's'} to fix below.` : 'No formatting issues found.'}
            </p>
            <Bar label="Hard skills" value={report.parts.hard} weight="50%" />
            <Bar label="Job title" value={report.parts.title} weight="15%" />
            <Bar label="Soft skills" value={report.parts.soft} weight="15%" />
            <Bar label="Other keywords" value={report.parts.other} weight="20%" />
          </div>
        </div>
        {missingHard.length > 0 && (
          <div className="mt-4 rounded-xl border border-red-500/25 bg-red-500/[0.06] p-3">
            <p className="text-xs font-semibold text-red-200 mb-1.5">Add these if you have them</p>
            <div className="flex flex-wrap gap-1.5">
              {missingHard.map((k) => <span key={k} className="rounded-full border border-red-500/30 bg-red-500/15 px-2.5 py-1 text-xs font-semibold text-red-100 capitalize">{k}</span>)}
            </div>
          </div>
        )}
      </Panel>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <Panel>
          <SectionTitle>Searchability</SectionTitle>
          <CheckList items={report.searchability} />
        </Panel>
        <Panel>
          <SectionTitle>Recruiter tips</SectionTitle>
          <CheckList items={report.recruiterTips} />
          <p className="mt-3 text-[11px] text-slate-500">Tips don't change the match rate, but recruiters notice them.</p>
        </Panel>
      </div>

      <MatchedText report={report} cv={cv} jd={jd} />

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <Panel><SectionTitle>Hard skills</SectionTitle><TermTable rows={report.hardSkills} empty="No specific tools or skills detected in the post." /></Panel>
        <Panel><SectionTitle>Soft skills</SectionTitle><TermTable rows={report.softSkills} empty="No soft skills named in the post." /></Panel>
        <Panel><SectionTitle>Other keywords</SectionTitle><TermTable rows={report.otherKeywords} empty="No other repeated keywords." /></Panel>
      </div>
    </div>
  );
};
