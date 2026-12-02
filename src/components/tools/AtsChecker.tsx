import React, { useMemo, useState } from 'react';
import { CheckCircle2, AlertTriangle, XCircle, FileText, ScanSearch, Sparkles, Upload } from 'lucide-react';
import { LocalReport, TermRow, Check, analyse, guessJobTitle } from './atsLocal';
import { getSupabase } from '../../lib/supabase';
import { getStudentSession } from '../../lib/session';
import { loadToolState } from '../../services/member-tools-service';
import { Field, Notice, Panel, SectionTitle, ghostBtn, greenBtn, inputCls } from './ui';
import { CvData, cvToText } from './cv';

interface AtsResult {
  score: number;
  summary: string;
  matched_keywords: string[];
  missing_keywords: string[];
  missing_skills: string[];
  suggestions: string[];
}

/** Text from a .txt or .pdf file, read in the browser. */
async function readFileText(file: File): Promise<string> {
  if (file.type === 'application/pdf' || file.name.toLowerCase().endsWith('.pdf')) {
    const pdfjs = await import('pdfjs-dist');
    const worker = await import('pdfjs-dist/build/pdf.worker.min.mjs?url');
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

const UploadButton: React.FC<{ onText: (t: string) => void; onError: (m: string) => void }> = ({ onText, onError }) => (
  <label className={`${ghostBtn} relative`}>
    <Upload className="w-3.5 h-3.5" /> Upload PDF or .txt
    <input
      type="file"
      accept=".pdf,.txt,application/pdf,text/plain"
      className="absolute inset-0 opacity-0 cursor-pointer"
      onChange={async (e) => {
        const file = e.target.files?.[0];
        e.target.value = '';
        if (!file) return;
        if (file.size > 5 * 1024 * 1024) return onError('That file is over 5 MB.');
        try {
          const text = await readFileText(file);
          if (text.length < 40) onError('No text found in that file. If it is a scanned PDF, paste the text instead.');
          else onText(text);
        } catch {
          onError('Could not read that file. Paste the text instead.');
        }
      }}
    />
  </label>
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

export const AtsChecker: React.FC<{ onOpenCv?: () => void }> = ({ onOpenCv }) => {
  const [jd, setJd] = useState('');
  const [cv, setCv] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notSetUp, setNotSetUp] = useState(false);
  const [result, setResult] = useState<AtsResult | null>(null);
  const [title, setTitle] = useState('');
  const [report, setReport] = useState<LocalReport | null>(null);
  const guessedTitle = useMemo(() => guessJobTitle(jd), [jd]);

  const useBuilderCv = async () => {
    setError('');
    try {
      const data = await loadToolState<CvData>('cv');
      if (data) setCv(cvToText(data));
      else setError('You have not saved a CV in the CV builder yet.');
    } catch {
      setError('Could not load your CV. Paste it instead.');
    }
  };

  /** Instant report in the browser: always available, nothing sent anywhere. */
  const scan = () => {
    setError('');
    setResult(null);
    setReport(analyse(cv, jd, title || guessedTitle));
    setTimeout(() => document.getElementById('ats-report')?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 50);
  };

  const check = async () => {
    setBusy(true);
    setError('');
    setResult(null);
    try {
      const client = getSupabase();
      if (!client) throw new Error('offline');
      const { data, error: fnError } = await client.functions.invoke('ats-check', {
        body: { token: getStudentSession()?.token, cv_text: stripContacts(cv), jd_text: stripContacts(jd) },
      });
      // A function that is not deployed yet is the same as "not set up".
      if (fnError) {
        // An undeployed function answers 404 without CORS headers, which the
        // browser reports as a failed fetch.
        const status = (fnError as { context?: { status?: number } }).context?.status;
        if (status === 404 || (fnError.name === 'FunctionsFetchError' && navigator.onLine)) setNotSetUp(true);
        else setError('The checker could not be reached. Try again in a moment.');
      } else if (data?.status === 'ok') setResult(data.result);
      else if (data?.status === 'not_configured') setNotSetUp(true);
      else if (data?.status === 'busy') setError('The checker is busy right now (free daily limit). Try again in a few minutes.');
      else if (data?.status === 'invalid_session') setError('Your session ended. Log in again.');
      else if (data?.status === 'invalid_input') setError('Paste a little more of both the job description and your CV.');
      else setError('Something went wrong. Try again.');
    } catch {
      setError('The checker could not be reached. Try again in a moment.');
    }
    setBusy(false);
  };

  const ready = jd.trim().length >= 80 && cv.trim().length >= 80;
  const scoreTone = result ? (result.score >= 75 ? 'text-brand-300' : result.score >= 50 ? 'text-amber-300' : 'text-red-300') : '';

  return (
    <div className="space-y-4">
      {notSetUp && (
        <Notice>
          The AI review is not switched on yet (an admin needs to add the AI key). The scan above works without it.
        </Notice>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <Panel>
          <SectionTitle action={<UploadButton onText={setJd} onError={setError} />}>Job description</SectionTitle>
          <Field label="Job title" hint={guessedTitle && !title ? `Detected: "${guessedTitle}". Type to change it.` : 'The exact title from the post. Recruiters often search by it.'} className="mb-3">
            <input value={title} onChange={(e) => setTitle(e.target.value)} placeholder={guessedTitle || 'Management Trainee Officer'} className={inputCls} />
          </Field>
          <Field label="Paste the full job post">
            <textarea rows={12} value={jd} onChange={(e) => setJd(e.target.value)} placeholder="Responsibilities, requirements, skills…" className={inputCls} />
          </Field>
        </Panel>
        <Panel>
          <SectionTitle action={<UploadButton onText={setCv} onError={setError} />}>Your CV</SectionTitle>
          <Field label="Paste your CV text">
            <textarea rows={12} value={cv} onChange={(e) => setCv(e.target.value)} className={inputCls} />
          </Field>
          <div className="flex flex-wrap gap-2 mt-3">
            <button type="button" onClick={useBuilderCv} className={ghostBtn}><FileText className="w-3.5 h-3.5" /> Use my CV from the builder</button>
            {onOpenCv && <button type="button" onClick={onOpenCv} className={ghostBtn}>Open CV builder</button>}
          </div>
        </Panel>
      </div>

      <div className="flex flex-wrap items-center gap-3">
        <button type="button" disabled={!ready} onClick={scan} className={`${greenBtn} px-5 py-2.5 text-sm`}>
          <ScanSearch className="w-4 h-4" /> Scan my CV
        </button>
        <p className="text-[11px] text-slate-500 max-w-xl">The scan runs on this device. Nothing is uploaded or stored.</p>
      </div>

      {report && <ReportView report={report} />}

      {report && (
        <Panel>
          <SectionTitle>AI review</SectionTitle>
          <p className="text-xs sm:text-sm text-slate-400 mb-3">
            Want a second opinion? The AI reads both texts like a recruiter and suggests specific edits. Your email, phone and links are removed before anything is sent.
          </p>
          <button type="button" disabled={!ready || busy} onClick={check} className={ghostBtn}>
            <Sparkles className="w-3.5 h-3.5" /> {busy ? 'Reviewing…' : 'Get AI review'}
          </button>
        </Panel>
      )}

      {error && <Notice tone="error">{error}</Notice>}

      {result && (
        <Panel>
          <div className="flex flex-col sm:flex-row gap-5">
            <div className="shrink-0 text-center sm:w-36">
              <p className={`font-display text-5xl font-black ${scoreTone}`}>{result.score}</p>
              <p className="text-xs uppercase tracking-[0.16em] font-bold text-slate-400 mt-1">Match score</p>
              <div className="h-2 rounded-full bg-slate-800 overflow-hidden mt-3">
                <div className="h-full bg-brand-500 rounded-full" style={{ width: `${result.score}%` }} />
              </div>
            </div>
            <div className="min-w-0 flex-1 space-y-4">
              <p className="text-sm text-slate-200 leading-relaxed">{result.summary}</p>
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

const ReportView: React.FC<{ report: LocalReport }> = ({ report }) => {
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

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <Panel><SectionTitle>Hard skills</SectionTitle><TermTable rows={report.hardSkills} empty="No specific tools or skills detected in the post." /></Panel>
        <Panel><SectionTitle>Soft skills</SectionTitle><TermTable rows={report.softSkills} empty="No soft skills named in the post." /></Panel>
        <Panel><SectionTitle>Other keywords</SectionTitle><TermTable rows={report.otherKeywords} empty="No other repeated keywords." /></Panel>
      </div>
    </div>
  );
};
