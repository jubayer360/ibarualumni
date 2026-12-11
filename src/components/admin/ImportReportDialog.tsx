import React, { useEffect, useRef, useState } from 'react';
import { AlertTriangle, CheckCircle2, Copy, X, XCircle } from 'lucide-react';
import { StudentIdImportReport } from '../../services/staging-service';
import { ModalPortal } from '../shared/ModalPortal';

interface ImportReportDialogProps {
  report: StudentIdImportReport;
  onClose: () => void;
}

function plural(count: number, word: string): string {
  return `${count} ${word}${count === 1 ? '' : 's'}`;
}

function rejectionReason(dup: StudentIdImportReport['duplicates'][number]): string {
  if (dup.type === 'duplicate_in_file') return 'Repeated in this list';
  const details = [
    dup.existingBatch ? `in ${dup.existingBatch}` : null,
    dup.existingName ? `as ${dup.existingName}` : null,
  ].filter(Boolean);
  const where = details.length ? `Already on the roster ${details.join(' ')}` : 'Already on the roster';
  if (dup.signedUp === true) return `${where} · signed up`;
  if (dup.signedUp === false) return `${where} · not signed up`;
  return where;
}

/** Popup shown after a student ID import, listing every rejected or invalid line. */
export const ImportReportDialog: React.FC<ImportReportDialogProps> = ({ report, onClose }) => {
  const closeRef = useRef<HTMLButtonElement>(null);
  const [copied, setCopied] = useState(false);
  // Parents pass an inline onClose; keep focus where the admin left it when they re-render.
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  useEffect(() => {
    closeRef.current?.focus();
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onCloseRef.current();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const added = report.validRowsAdded;
  const namesTaken = report.namesTaken ?? 0;
  const emailsAdded = report.emailsAdded ?? 0;
  const rejected = report.duplicateCount;
  const invalid = report.errorCount;
  const clean = !report.failure && rejected === 0 && invalid === 0;
  const nothingDone = added === 0 && namesTaken === 0 && emailsAdded === 0;

  const headline = report.failure
    ? 'Import failed'
    : nothingDone
      ? 'No student IDs were added'
      : clean
        ? (added === 0 ? 'Roster updated' : 'All student IDs were added')
        : `${plural(rejected + invalid, 'student ID')} not added`;

  const HeadIcon = clean ? CheckCircle2 : report.failure || nothingDone ? XCircle : AlertTriangle;
  const headTone = clean ? 'text-emerald-400' : report.failure || nothingDone ? 'text-rose-400' : 'text-amber-300';

  const copyRejected = async () => {
    try {
      await navigator.clipboard.writeText(report.duplicates.map((dup) => dup.studentId).join('\n'));
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1500);
    } catch {
      setCopied(false);
    }
  };

  const tiles = [
    { label: 'Added', value: added, tone: 'text-emerald-400 border-emerald-500/30 bg-emerald-950/20' },
    { label: 'Name filled in', value: namesTaken, tone: 'text-cyan-400 border-cyan-500/30 bg-cyan-950/20' },
    { label: 'Email added', value: emailsAdded, tone: 'text-emerald-400 border-emerald-500/30 bg-emerald-950/20' },
    { label: 'Rejected', value: rejected, tone: 'text-amber-300 border-amber-500/30 bg-amber-950/20' },
    { label: 'Invalid lines', value: invalid, tone: 'text-rose-400 border-rose-500/30 bg-rose-950/20' },
  ];

  return (
    <ModalPortal>
    <div
      className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-black/75 backdrop-blur-sm animate-overlay-fade"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="import-report-title"
        className="w-full max-w-2xl max-h-[85dvh] flex flex-col bg-[#0F0F11]/75 border border-slate-700 rounded-2xl shadow-2xl font-[Arial,Helvetica,sans-serif] animate-pop-in"
        onClick={(event) => event.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-3 border-b border-slate-800 px-5 py-4">
          <div className="flex items-start gap-3">
            <HeadIcon className={`w-5 h-5 shrink-0 mt-0.5 ${headTone}`} />
            <div>
              <h3 id="import-report-title" className="text-sm font-bold text-white">{headline}</h3>
              <p className="text-[11px] text-slate-400 mt-0.5">
                Import report{report.batchName ? ` · ${report.batchName}` : ''} · {plural(report.totalRowsParsed, 'line')} checked
              </p>
            </div>
          </div>
          <button type="button" onClick={onClose} aria-label="Close report" className="text-slate-400 hover:text-white cursor-pointer">
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="overflow-y-auto px-5 py-4 space-y-4">
          {report.failure && (
            <p className="p-3 rounded-xl bg-rose-950/40 border border-rose-500/40 text-rose-200 text-xs">
              {report.failure}
            </p>
          )}

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 text-center">
            {tiles.map((tile) => (
              <div key={tile.label} className={`p-3 rounded-xl border ${tile.tone}`}>
                <span className="text-[10px] block opacity-90">{tile.label}</span>
                <span className="text-xl font-bold">{tile.value}</span>
              </div>
            ))}
          </div>

          {report.duplicates.length > 0 && (
            <section className="rounded-xl border border-amber-500/40 bg-amber-950/20 overflow-hidden">
              <div className="flex items-center justify-between gap-2 px-3.5 py-2.5 border-b border-amber-500/20">
                <h4 className="text-xs font-bold text-amber-200">
                  Rejected: {plural(report.duplicates.length, 'student ID')} already listed
                </h4>
                <button
                  type="button"
                  onClick={() => void copyRejected()}
                  className="shrink-0 whitespace-nowrap inline-flex items-center gap-1 text-[11px] text-amber-200 hover:text-white cursor-pointer"
                >
                  <Copy className="w-3 h-3" />
                  {copied ? 'Copied' : 'Copy IDs'}
                </button>
              </div>
              <table className="w-full text-left text-[11px]">
                <thead className="text-amber-300/80">
                  <tr>
                    <th className="py-1.5 px-3.5 font-semibold w-14">Line</th>
                    <th className="py-1.5 px-3.5 font-semibold">Student ID</th>
                    <th className="py-1.5 px-3.5 font-semibold">Reason</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-amber-500/10 text-slate-200">
                  {report.duplicates.map((dup, idx) => (
                    <tr key={`${dup.studentId}-${idx}`}>
                      <td className="py-1.5 px-3.5 text-slate-400">{dup.line ?? '—'}</td>
                      <td className="py-1.5 px-3.5 font-mono font-bold text-amber-200">{dup.studentId}</td>
                      <td className="py-1.5 px-3.5 text-slate-300">{rejectionReason(dup)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </section>
          )}

          {report.errors.length > 0 && (
            <section className="rounded-xl border border-rose-500/40 bg-rose-950/20 overflow-hidden">
              <h4 className="px-3.5 py-2.5 border-b border-rose-500/20 text-xs font-bold text-rose-200">
                Not added: {plural(report.errors.length, 'line')} {report.errors.length === 1 ? 'needs' : 'need'} a correction
              </h4>
              <table className="w-full text-left text-[11px]">
                <thead className="text-rose-300/80">
                  <tr>
                    <th className="py-1.5 px-3.5 font-semibold w-14">Line</th>
                    <th className="py-1.5 px-3.5 font-semibold">Entry</th>
                    <th className="py-1.5 px-3.5 font-semibold">Problem</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-rose-500/10 text-slate-200">
                  {report.errors.map((err, idx) => (
                    <tr key={`${err.row}-${idx}`}>
                      <td className="py-1.5 px-3.5 text-slate-400">{err.row || '—'}</td>
                      <td className="py-1.5 px-3.5 font-mono text-rose-200 break-all">{err.rawText || '—'}</td>
                      <td className="py-1.5 px-3.5 text-slate-300">{err.error}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </section>
          )}

          {clean && (
            <p className="text-xs text-emerald-300">
              Every student ID in the list was processed. Nothing was rejected.
            </p>
          )}
        </div>

        <div className="flex justify-end border-t border-slate-800 px-5 py-3">
          <button
            ref={closeRef}
            type="button"
            onClick={onClose}
            className="px-4 py-1.5 rounded-lg bg-brand-600 hover:bg-brand-500 text-xs font-bold text-white cursor-pointer"
          >
            Close
          </button>
        </div>
      </div>
    </div>
    </ModalPortal>
  );
};
