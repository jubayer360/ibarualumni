import React, { useEffect, useMemo, useState } from 'react';
import { StudentIdImportReport } from '../../services/staging-service';
import { auditService } from '../../services/audit-service';
import { supabaseDataService } from '../../services/supabase-data-service';
import { parseStudentIdList } from '../../lib/student-id';
import { Batch } from '../../types/database.types';
import { RosterStudentEditor } from './RosterStudentEditor';
import {
  AlertCircle,
  Upload,
  RotateCcw,
  Search,
  FileSpreadsheet,
  XCircle,
  Pencil,
  Trash2
} from 'lucide-react';

type RegistryRow = {
  id: string;
  student_id: string;
  official_name: string | null;
  seed_email: string | null;
  seed_phone: string | null;
  claim_status: string;
  claimed_at: string | null;
  batch_id: string | null;
  batch_name: string | null;
};

export const SeedStagingManager: React.FC = () => {
  const [activeTab, setActiveTab] = useState<'all' | 'import' | 'claims'>('all');
  const [feedback, setFeedback] = useState<string | null>(null);

  // Import State
  const [importInput, setImportInput] = useState('');
  const [batches, setBatches] = useState<Batch[]>([]);
  const [importBatchId, setImportBatchId] = useState('');
  const [importReport, setImportReport] = useState<StudentIdImportReport | null>(null);

  // Live roster (All Raw Records)
  const [registryRows, setRegistryRows] = useState<RegistryRow[]>([]);
  const [registryLoading, setRegistryLoading] = useState(false);
  const [registryError, setRegistryError] = useState<string | null>(null);
  const [rosterSearch, setRosterSearch] = useState('');
  const [editingRoster, setEditingRoster] = useState<RegistryRow | null>(null);
  const [busyRegistryId, setBusyRegistryId] = useState<string | null>(null);

  const loadRegistry = async () => {
    setRegistryLoading(true);
    setRegistryError(null);
    const result = await supabaseDataService.fetchAllRegistryStudents();
    setRegistryLoading(false);
    if (!result.ok) {
      setRegistryError(result.error || 'Could not load student IDs.');
      return;
    }
    setRegistryRows(result.students);
  };

  useEffect(() => {
    void supabaseDataService.fetchBatches().then((next) => {
      setBatches(next);
      setImportBatchId((current) => current || next[0]?.id || '');
    });
    void loadRegistry();
  }, []);

  // Claims Reset State
  const [claimSearch, setClaimSearch] = useState('');
  const [resetConfirmId, setResetConfirmId] = useState<string | null>(null);
  const [resetReason, setResetReason] = useState('Student requested email reconfiguration after losing access');
  const [resetBusy, setResetBusy] = useState(false);

  const rosterStats = useMemo(() => {
    const claimed = registryRows.filter((row) => row.claim_status === 'claimed').length;
    return {
      total: registryRows.length,
      claimed,
      available: registryRows.length - claimed,
    };
  }, [registryRows]);

  const filteredRegistry = useMemo(() => {
    const query = rosterSearch.trim().toLowerCase();
    if (!query) return registryRows;
    return registryRows.filter((row) =>
      [row.student_id, row.official_name, row.seed_email, row.seed_phone, row.batch_name, row.claim_status]
        .join(' ')
        .toLowerCase()
        .includes(query)
    );
  }, [registryRows, rosterSearch]);

  const filteredClaimRows = useMemo(() => {
    const query = claimSearch.trim().toLowerCase();
    const rows = registryRows.filter((row) => row.claim_status === 'claimed');
    if (!query) return rows;
    return rows.filter((row) =>
      [row.student_id, row.official_name, row.seed_email, row.batch_name]
        .join(' ')
        .toLowerCase()
        .includes(query)
    );
  }, [registryRows, claimSearch]);

  const handleDeleteRegistry = async (row: RegistryRow) => {
    if (!window.confirm(`Delete student ID ${row.student_id} from the roster?`)) return;
    setRegistryError(null);
    setBusyRegistryId(row.id);
    const result = await supabaseDataService.deleteRegistryStudent(row.id);
    setBusyRegistryId(null);
    if (!result.ok) {
      setRegistryError(result.error || 'Could not delete the student ID.');
      return;
    }
    setFeedback(`${row.student_id} deleted.`);
    await loadRegistry();
  };

  const handleAuthorizeClaimReset = async (studentId: string) => {
    const reason = resetReason.trim();
    if (!reason) {
      setFeedback('Error: Enter a reason for the claim reset.');
      return;
    }
    setResetBusy(true);
    const result = await supabaseDataService.resetRegistryClaim(studentId, reason);
    setResetBusy(false);
    if (!result.ok) {
      setFeedback(`Error: ${result.error || 'Could not reset the claim.'}`);
      return;
    }
    setFeedback(`Claim for Student ID ${studentId} was revoked. The ID is available again; the old profile was kept but unlinked.`);
    setResetConfirmId(null);
    await loadRegistry();
  };

  // Handle Import Submission
  const handleRunImport = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!importInput.trim()) return;

    const parsed = parseStudentIdList(importInput);
    const batch = batches.find((item) => item.id === importBatchId);
    if (!batch) {
      setFeedback('Choose a batch.');
      return;
    }
    const code = batch.code;
    if (parsed.ids.length === 0) {
      setImportReport({
        totalRowsParsed: parsed.errors.length,
        validRowsAdded: 0,
        errorCount: parsed.errors.length,
        duplicateCount: 0,
        errors: parsed.errors,
        duplicates: [],
      });
      setFeedback('No student IDs were added.');
      return;
    }

    const result = await supabaseDataService.importStudentCsv(
      `student-ids-${code}.csv`,
      batch.id,
      parsed.ids.map((studentId) => ({ student_id: studentId })),
    );
    const serverErrors = Array.isArray(result.errors)
      ? result.errors.flatMap((item) => {
          if (!item || typeof item !== 'object') return [];
          const row = item as { row?: number; error?: string; student_id?: string };
          return [{
            row: Number(row.row || 0),
            rawText: String(row.student_id || ''),
            error: String(row.error || 'Could not add this student ID.'),
          }];
        })
      : [];
    const duplicates = Array.isArray(result.duplicates)
      ? result.duplicates.flatMap((item) => {
          if (!item || typeof item !== 'object') return [];
          const row = item as { student_id?: string; type?: StudentIdImportReport['duplicates'][number]['type'] };
          const studentId = String(row.student_id || '');
          return [{
            studentId,
            type: row.type || 'exact_duplicate',
            message: `Student ID ${studentId} is already on the roster.`,
          }];
        })
      : [];

    setImportReport({
      totalRowsParsed: parsed.ids.length + parsed.errors.length,
      validRowsAdded: result.inserted ?? 0,
      errorCount: parsed.errors.length + serverErrors.length,
      duplicateCount: duplicates.length,
      errors: [...parsed.errors, ...serverErrors],
      duplicates,
    });
    auditService.logAction(
      'STUDENT_IDS_IMPORTED',
      'student_id_registry',
      batch.id,
      {
        batchCode: code,
        requested: parsed.ids.length,
        inserted: result.inserted ?? 0,
      },
      undefined,
      'Super Admin'
    );
    setFeedback(result.ok
      ? `${result.inserted ?? 0} student ID${(result.inserted ?? 0) === 1 ? '' : 's'} added to ${batch.name}.`
      : (result.error || 'Could not add those student IDs.'));
    if (result.ok) void loadRegistry();
  };

  return (
    <div className="space-y-6 font-[Arial,Helvetica,sans-serif]">
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <div className="p-4 rounded-xl bg-slate-900 border border-slate-800">
          <span className="text-[11px] text-slate-400 block">Total student IDs</span>
          <span className="text-2xl font-bold text-white">{rosterStats.total}</span>
          <span className="text-[10px] text-slate-500 block mt-0.5">On the live roster</span>
        </div>
        <div className="p-4 rounded-xl bg-slate-900 border border-slate-800">
          <span className="text-[11px] text-slate-400 block">Not signed up</span>
          <span className="text-2xl font-bold text-blue-400">{rosterStats.available}</span>
          <span className="text-[10px] text-slate-500 block mt-0.5">Available to claim</span>
        </div>
        <div className="p-4 rounded-xl bg-slate-900 border border-slate-800">
          <span className="text-[11px] text-slate-400 block">Signed up</span>
          <span className="text-2xl font-bold text-emerald-400">{rosterStats.claimed}</span>
          <span className="text-[10px] text-slate-500 block mt-0.5">Accounts linked</span>
        </div>
      </div>

      {feedback && (
        <div className="p-3.5 rounded-xl bg-emerald-950/40 border border-emerald-500/40 text-emerald-300 text-xs flex items-center justify-between">
          <span>{feedback}</span>
          <button onClick={() => setFeedback(null)} className="text-slate-400 hover:text-white text-xs cursor-pointer">
            Dismiss
          </button>
        </div>
      )}

      {/* Action Bar & Tab Navigation */}
      <div className="flex flex-wrap items-center gap-2 p-4 rounded-xl bg-slate-900/60 border border-slate-800">
        <button
          onClick={() => setActiveTab('all')}
          className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors cursor-pointer ${
            activeTab === 'all'
              ? 'bg-blue-600 text-white shadow-sm'
              : 'text-slate-400 hover:text-white bg-slate-800'
          }`}
        >
          All Raw Records ({registryRows.length})
        </button>
        <button
          onClick={() => setActiveTab('import')}
          className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors cursor-pointer flex items-center gap-1.5 ${
            activeTab === 'import'
              ? 'bg-blue-600 text-white shadow-sm'
              : 'text-slate-400 hover:text-white bg-slate-800'
          }`}
        >
          <Upload className="w-3.5 h-3.5" />
          <span>Import Student IDs</span>
        </button>
        <button
          onClick={() => setActiveTab('claims')}
          className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors cursor-pointer flex items-center gap-1.5 ${
            activeTab === 'claims'
              ? 'bg-blue-600 text-white shadow-sm'
              : 'text-slate-400 hover:text-white bg-slate-800'
          }`}
        >
          <RotateCcw className="w-3.5 h-3.5" />
          <span>Authorized Claim Reset</span>
        </button>
      </div>

      {/* Tab 1: Import Student IDs & Inspect Errors */}
      {activeTab === 'import' && (
        <div className="p-6 rounded-2xl bg-slate-900/90 border border-slate-800 space-y-6 font-[Arial,Helvetica,sans-serif]">
          <div>
            <h3 className="text-base font-bold text-white flex items-center gap-2">
              <FileSpreadsheet className="w-4 h-4 text-blue-400" />
              <span>Super Admin Student ID Import & Validation</span>
            </h3>
            <p className="text-xs text-slate-400 mt-1">
              Add student IDs to a batch. One ID per line. The student enters their name and contact details when they sign up.
            </p>
          </div>

          <form onSubmit={handleRunImport} className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1" htmlFor="target-batch">
                  Target batch
                </label>
                <select
                  id="target-batch"
                  value={importBatchId}
                  onChange={(e) => setImportBatchId(e.target.value)}
                  className="w-full bg-[#070D1F] border border-slate-800 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-blue-500 cursor-pointer font-[Arial,Helvetica,sans-serif]"
                >
                  {batches.length === 0 && <option value="">No batches yet</option>}
                  {batches.map((batch) => (
                    <option key={batch.id} value={batch.id}>
                      {batch.name}
                    </option>
                  ))}
                </select>
              </div>
              <div className="sm:col-span-2">
                <label className="block text-xs font-semibold text-slate-300 mb-1">
                  What to paste
                </label>
                <div className="text-[11px] text-slate-400 bg-[#070D1F] p-2 rounded-xl border border-slate-800">
                  One student ID per line. Digits only.
                </div>
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-300 mb-1">
                Upload a list of student IDs
              </label>
              <input
                type="file"
                accept=".csv,text/csv"
                onChange={(event) => {
                  const file = event.target.files?.[0];
                  event.target.value = '';
                  if (!file) return;
                  const reader = new FileReader();
                  reader.onload = () => {
                    const text = typeof reader.result === 'string' ? reader.result : '';
                    setImportInput(text);
                    const match = file.name.match(/BB\d+/i);
                    if (!match) return;
                    const found = batches.find((batch) => batch.code.toUpperCase() === match[0].toUpperCase());
                    if (found) setImportBatchId(found.id);
                  };
                  reader.readAsText(file);
                }}
                className="block w-full text-xs text-slate-300 file:mr-3 file:rounded-lg file:border-0 file:bg-blue-600 file:px-3 file:py-2 file:text-xs file:font-semibold file:text-white font-[Arial,Helvetica,sans-serif]"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-300 mb-1">
                Student IDs
              </label>
              <textarea
                rows={6}
                value={importInput}
                onChange={(e) => setImportInput(e.target.value)}
                placeholder={'2113285102\n2113285103'}
                className="w-full bg-[#070D1F] border border-slate-800 rounded-xl p-3 text-xs text-white focus:outline-none focus:border-blue-500 font-[Arial,Helvetica,sans-serif]"
              />
            </div>

            <div className="flex items-center justify-end gap-3">
              <button
                type="button"
                onClick={() => setImportInput('')}
                className="px-4 py-2 rounded-xl text-xs font-medium text-slate-400 hover:text-white"
              >
                Clear
              </button>
              <button
                type="submit"
                className="px-5 py-2 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-xs font-bold transition-all shadow-md shadow-blue-600/30 cursor-pointer flex items-center gap-2"
              >
                <Upload className="w-3.5 h-3.5" />
                <span>Add student IDs</span>
              </button>
            </div>
          </form>

          {/* Import Inspection Report */}
          {importReport && (
            <div className="pt-6 border-t border-slate-800 space-y-4">
              <h4 className="text-sm font-bold text-white">Import Inspection Report</h4>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-center">
                <div className="p-3 rounded-xl bg-[#070D1F] border border-slate-800">
                  <span className="text-[10px] text-slate-400 block">Total Parsed</span>
                  <span className="text-xl font-bold text-white">{importReport.totalRowsParsed}</span>
                </div>
                <div className="p-3 rounded-xl bg-emerald-950/20 border border-emerald-500/30">
                  <span className="text-[10px] text-emerald-400 block">Valid Rows Added</span>
                  <span className="text-xl font-bold text-emerald-400">{importReport.validRowsAdded}</span>
                </div>
                <div className="p-3 rounded-xl bg-amber-950/20 border border-amber-500/30">
                  <span className="text-[10px] text-amber-400 block">Duplicate Flags</span>
                  <span className="text-xl font-bold text-amber-400">{importReport.duplicateCount}</span>
                </div>
                <div className="p-3 rounded-xl bg-rose-950/20 border border-rose-500/30">
                  <span className="text-[10px] text-rose-400 block">Syntax / Format Errors</span>
                  <span className="text-xl font-bold text-rose-400">{importReport.errorCount}</span>
                </div>
              </div>

              {/* Error Details */}
              {importReport.errors.length > 0 && (
                <div className="p-4 rounded-xl bg-rose-950/30 border border-rose-500/40 space-y-2">
                  <div className="flex items-center gap-2 text-rose-300 font-semibold text-xs">
                    <XCircle className="w-4 h-4 text-rose-400 flex-shrink-0" />
                    <span>Inspection Rejected {importReport.errors.length} Rows With Errors:</span>
                  </div>
                  <div className="space-y-1.5 pl-6 text-xs text-rose-200">
                    {importReport.errors.map((err, idx) => (
                      <div key={idx} className="text-[11px]">
                        Line {err.row}: <span className="font-bold text-rose-300">{err.error}</span>
                        <div className="text-slate-400 text-[10px] truncate max-w-xl">Raw: "{err.rawText}"</div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Duplicates Details */}
              {importReport.duplicates.length > 0 && (
                <div className="p-4 rounded-xl bg-amber-950/30 border border-amber-500/40 space-y-2">
                  <div className="flex items-center gap-2 text-amber-300 font-semibold text-xs">
                    <AlertCircle className="w-4 h-4 text-amber-400 flex-shrink-0" />
                    <span>{importReport.duplicates.length} student ID{importReport.duplicates.length === 1 ? '' : 's'} already on the roster:</span>
                  </div>
                  <div className="space-y-1.5 pl-6 text-xs text-amber-200">
                    {importReport.duplicates.map((dup, idx) => (
                      <div key={idx} className="text-[11px] flex items-center gap-2">
                        <span className="px-1.5 py-0.5 rounded bg-amber-500/20 text-amber-300 text-[10px] uppercase font-bold">
                          {dup.type}
                        </span>
                        <span>ID {dup.studentId}:</span>
                        <span className="text-slate-300">{dup.message}</span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {/* Tab 2: Authorized Claim Reset — live claimed roster rows */}
      {activeTab === 'claims' && (
        <div className="p-6 rounded-2xl bg-slate-900/90 border border-slate-800 space-y-6 font-[Arial,Helvetica,sans-serif]">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h3 className="text-base font-bold text-white flex items-center gap-2">
                <RotateCcw className="w-4 h-4 text-blue-400" />
                <span>Authorized Student ID Claim Reset</span>
              </h3>
              <p className="text-xs text-slate-400 mt-1">
                Shows student IDs that already have an account. Revoking frees the ID so someone can sign up again, or so you can edit or delete the roster row. The old profile is kept but unlinked.
              </p>
            </div>

            <div className="relative w-full sm:w-64">
              <Search className="w-3.5 h-3.5 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                placeholder="Search by student ID or name..."
                value={claimSearch}
                onChange={(e) => setClaimSearch(e.target.value)}
                className="w-full bg-[#070D1F] border border-slate-800 rounded-xl pl-9 pr-3 py-1.5 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-blue-500 font-[Arial,Helvetica,sans-serif]"
              />
            </div>
          </div>

          {registryLoading && <p className="text-xs text-slate-400">Loading claimed student IDs...</p>}
          {registryError && <p className="text-xs text-rose-300">{registryError}</p>}

          <div className="overflow-x-auto rounded-xl border border-slate-800">
            <table className="w-full text-left text-xs font-[Arial,Helvetica,sans-serif]">
              <thead className="bg-[#070D1F] text-slate-400 text-[11px] border-b border-slate-800">
                <tr>
                  <th className="py-2.5 px-3">Student ID</th>
                  <th className="py-2.5 px-3">Name</th>
                  <th className="py-2.5 px-3">Email</th>
                  <th className="py-2.5 px-3">Batch</th>
                  <th className="py-2.5 px-3">Claimed Date</th>
                  <th className="py-2.5 px-3 text-right">Authorized Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/60 text-[11px] text-slate-300">
                {!registryLoading && filteredClaimRows.length === 0 && (
                  <tr>
                    <td colSpan={6} className="py-8 px-3 text-center text-slate-500">
                      {claimSearch.trim()
                        ? 'No claimed student IDs match that search.'
                        : 'No student IDs are claimed yet. When someone signs up with a roster ID, it appears here.'}
                    </td>
                  </tr>
                )}
                {filteredClaimRows.map((m) => (
                  <tr key={m.id} className="hover:bg-slate-900/50">
                    <td className="py-2.5 px-3 font-bold text-blue-400">{m.student_id}</td>
                    <td className={`py-2.5 px-3 font-medium ${m.official_name ? 'text-white' : 'text-slate-500'}`}>
                      {m.official_name || '—'}
                    </td>
                    <td className="py-2.5 px-3 text-slate-400">{m.seed_email || '—'}</td>
                    <td className="py-2.5 px-3 text-slate-400">{m.batch_name || '—'}</td>
                    <td className="py-2.5 px-3 text-slate-500">
                      {m.claimed_at ? new Date(m.claimed_at).toLocaleDateString() : '—'}
                    </td>
                    <td className="py-2.5 px-3 text-right">
                      {resetConfirmId === m.student_id ? (
                        <div className="flex flex-wrap items-center justify-end gap-2">
                          <input
                            type="text"
                            placeholder="Reason for reset"
                            value={resetReason}
                            onChange={(e) => setResetReason(e.target.value)}
                            className="bg-[#070D1F] border border-slate-700 rounded-lg px-2 py-1 text-[11px] text-white w-48 font-[Arial,Helvetica,sans-serif]"
                          />
                          <button
                            type="button"
                            disabled={resetBusy}
                            onClick={() => void handleAuthorizeClaimReset(m.student_id)}
                            className="px-2.5 py-1 rounded-lg bg-red-600 hover:bg-red-500 text-white text-[11px] font-bold cursor-pointer disabled:opacity-50"
                          >
                            {resetBusy ? 'Revoking...' : 'Confirm Revoke'}
                          </button>
                          <button
                            type="button"
                            disabled={resetBusy}
                            onClick={() => setResetConfirmId(null)}
                            className="px-2 py-1 rounded-lg bg-slate-800 text-slate-400 text-[11px] cursor-pointer"
                          >
                            Cancel
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setResetConfirmId(m.student_id)}
                          className="px-2.5 py-1 rounded-lg bg-amber-600/20 hover:bg-amber-600/40 text-amber-300 border border-amber-500/30 text-[11px] font-medium cursor-pointer transition-colors"
                        >
                          Revoke & Reset Claim
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Tab 4: All Raw Records — live roster from student_id_registry */}
      {activeTab === 'all' && (
        <div className="rounded-xl border border-slate-800 overflow-hidden space-y-0 font-[Arial,Helvetica,sans-serif]">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-4 bg-slate-900 border-b border-slate-800">
            <p className="text-xs text-slate-400">
              Every added student ID. Name and contact stay blank until the student signs up.
            </p>
            <div className="relative w-full sm:w-64">
              <Search className="w-3.5 h-3.5 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                placeholder="Search by student ID, name, or batch"
                value={rosterSearch}
                onChange={(e) => setRosterSearch(e.target.value)}
                className="w-full bg-[#070D1F] border border-slate-800 rounded-xl pl-9 pr-3 py-1.5 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-blue-500 font-[Arial,Helvetica,sans-serif]"
              />
            </div>
          </div>
          {registryError && <p className="px-4 py-2 text-xs text-rose-300">{registryError}</p>}
          {registryLoading && <p className="px-4 py-2 text-xs text-slate-400">Loading student IDs...</p>}
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs font-[Arial,Helvetica,sans-serif]">
              <thead className="bg-slate-900 text-slate-400 text-[11px] border-b border-slate-800">
                <tr>
                  <th className="py-2.5 px-3">Student ID</th>
                  <th className="py-2.5 px-3">Name</th>
                  <th className="py-2.5 px-3">Email</th>
                  <th className="py-2.5 px-3">Phone</th>
                  <th className="py-2.5 px-3">Batch</th>
                  <th className="py-2.5 px-3">Status</th>
                  <th className="py-2.5 px-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/60 text-[11px] text-slate-300">
                {!registryLoading && filteredRegistry.length === 0 && (
                  <tr>
                    <td colSpan={7} className="py-8 px-3 text-center text-slate-500">
                      {rosterSearch.trim()
                        ? 'No student IDs match that search.'
                        : 'No student IDs on the roster yet. Import or add IDs from Batches.'}
                    </td>
                  </tr>
                )}
                {filteredRegistry.map((rec) => {
                  const signedUp = rec.claim_status === 'claimed';
                  return (
                    <tr key={rec.id} className="hover:bg-slate-900/50">
                      <td className="py-2 px-3 text-blue-400 font-bold">{rec.student_id}</td>
                      <td className={`py-2 px-3 font-medium ${rec.official_name ? 'text-slate-100' : 'text-slate-500'}`}>
                        {rec.official_name || '—'}
                      </td>
                      <td className="py-2 px-3 text-slate-400">{rec.seed_email || '—'}</td>
                      <td className="py-2 px-3 text-slate-400">{rec.seed_phone || '—'}</td>
                      <td className="py-2 px-3 text-slate-400">{rec.batch_name || '—'}</td>
                      <td className="py-2 px-3">
                        <span className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                          signedUp
                            ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/30'
                            : 'bg-slate-800 text-slate-400 border border-slate-700'
                        }`}>
                          {signedUp ? 'Signed up' : 'Not signed up'}
                        </span>
                      </td>
                      <td className="py-2 px-3 text-right">
                        {signedUp ? (
                          <span
                            className="inline-block max-w-[11rem] text-left text-[10px] leading-snug text-slate-400"
                            title="This student ID already has an account. Editing or deleting it could break that login, so you must first open Authorized Claim Reset and revoke the claim. After that, Edit and Delete become available again."
                          >
                            Account linked — use Authorized Claim Reset before edit or delete
                          </span>
                        ) : (
                          <div className="inline-flex items-center justify-end gap-1.5">
                            <button
                              type="button"
                              onClick={() => setEditingRoster(rec)}
                              className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-blue-600/20 text-blue-200 border border-blue-500/30 cursor-pointer"
                            >
                              <Pencil className="w-3 h-3" />
                              Edit
                            </button>
                            <button
                              type="button"
                              disabled={busyRegistryId === rec.id}
                              onClick={() => void handleDeleteRegistry(rec)}
                              className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-red-600/15 text-red-300 border border-red-500/30 cursor-pointer disabled:opacity-50"
                            >
                              <Trash2 className="w-3 h-3" />
                              Delete
                            </button>
                          </div>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {editingRoster && (
            <RosterStudentEditor
              registryId={editingRoster.id}
              studentId={editingRoster.student_id}
              batchId={editingRoster.batch_id}
              onClose={() => setEditingRoster(null)}
              onSaved={() => {
                setEditingRoster(null);
                setFeedback('Student ID updated.');
                void loadRegistry();
              }}
            />
          )}
        </div>
      )}
    </div>
  );
};
