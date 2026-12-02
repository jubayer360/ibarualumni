import React, { useState } from 'react';
import { FileText, ScanSearch, Upload } from 'lucide-react';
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
          The ATS checker is not set up yet. An admin needs to add the AI key; until then you can still compare by hand: look for the job description's key terms in your CV.
        </Notice>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <Panel>
          <SectionTitle action={<UploadButton onText={setJd} onError={setError} />}>Job description</SectionTitle>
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
        <button type="button" disabled={!ready || busy} onClick={check} className={`${greenBtn} px-5 py-2.5 text-sm`}>
          <ScanSearch className="w-4 h-4" /> {busy ? 'Checking…' : 'Check match'}
        </button>
        <p className="text-[11px] text-slate-500 max-w-xl">Your email, phone and links are removed before the text is sent for analysis. Nothing is stored.</p>
      </div>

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
