import React, { useEffect, useMemo, useState } from 'react';
import { StudentIdImportReport, buildStudentIdImportReport } from '../../services/staging-service';
import { auditService } from '../../services/audit-service';
import { supabaseDataService } from '../../services/supabase-data-service';
import { parseStudentIdList } from '../../lib/student-id';
import { Batch } from '../../types/database.types';
import { RosterStudentEditor } from './RosterStudentEditor';
import { ImportReportDialog } from './ImportReportDialog';
import { useConfirm } from '../shared/ConfirmDialog';
import { SavedDialog } from '../shared/SavedDialog';
import { profileService } from '../../services/profile-service';
import {
  Upload,
  RotateCcw,
  Search,
  FileSpreadsheet,
  Pencil,
  Trash2,
  ClipboardList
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
  const [activeTab, setActiveTab] = useState<'all' | 'import'>('all');
  const [feedback, setFeedback] = useState<string | null>(null);
  const [confirm, confirmDialog] = useConfirm();

  // Import State
  const [importInput, setImportInput] = useState('');
  const [batches, setBatches] = useState<Batch[]>([]);
  const [importBatchId, setImportBatchId] = useState('');
  const [importReport, setImportReport] = useState<StudentIdImportReport | null>(null);
  const [showImportReport, setShowImportReport] = useState(false);
  const [importing, setImporting] = useState(false);

  // Live roster (All Raw Records)
  const [registryRows, setRegistryRows] = useState<RegistryRow[]>([]);
  const [registryLoading, setRegistryLoading] = useState(false);
  const [registryError, setRegistryError] = useState<string | null>(null);
  const [rosterSearch, setRosterSearch] = useState('');
  const [editingRoster, setEditingRoster] = useState<RegistryRow | null>(null);
  const [savedStudentId, setSavedStudentId] = useState<string | null>(null);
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

  const handleDeleteRegistry = async (row: RegistryRow) => {
    const confirmed = await confirm({
      title: `Delete student ID ${row.student_id}?`,
      message: 'This removes the student ID from the roster. A signed-up student ID must have its sign-in reset first.',
      confirmLabel: 'Delete student ID',
    });
    if (!confirmed) return;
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

  const handleQuickResetClaim = async (studentId: string) => {
    const confirmed = await confirm({
      title: `Reset sign-in for student ID ${studentId}?`,
      message: 'This deletes the sign-up data for this student ID, removes the profile from the directory, and makes the student ID available to sign up again.',
      confirmLabel: 'Reset sign-in',
    });
    if (!confirmed) return;
    setFeedback(`Resetting sign-up for ${studentId}...`);
    const result = await supabaseDataService.resetRegistryClaim(studentId, 'Admin reset');
    if (!result.ok) {
      setFeedback(`Error: ${result.error || 'Could not reset sign-up.'}`);
      return;
    }
    setFeedback(`Student ID ${studentId} was successfully unlinked and is available again.`);
    void profileService.syncFromSupabase({ force: true });
    await loadRegistry();
  };

  // Handle Import Submission
  const handleRunImport = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!importInput.trim() || importing) return;

    const parsed = parseStudentIdList(importInput);
    const batch = batches.find((item) => item.id === importBatchId);
    if (!batch) {
      setFeedback('Choose a batch.');
      return;
    }
    const code = batch.code;
    setFeedback(null);
    if (parsed.ids.length === 0) {
      setImportReport(buildStudentIdImportReport(parsed, { ok: false, valid: 0 }, { batchName: batch.name }));
      setShowImportReport(true);
      return;
    }

    // Snapshot of the roster before the import, to say where a rejected ID already sits.
    const roster = new Map(registryRows.map((row) => [row.student_id, row]));
    setImporting(true);
    let result: Awaited<ReturnType<typeof supabaseDataService.importStudentCsv>>;
    try {
      result = await supabaseDataService.importStudentCsv(
        `student-ids-${code}.csv`,
        batch.id,
        parsed.rows.map((row) => ({
          student_id: row.student_id,
          official_name: row.official_name || undefined,
          name: row.official_name || undefined,
        })),
      );
    } finally {
      setImporting(false);
    }

    const report = buildStudentIdImportReport(parsed, result, { batchName: batch.name, roster });
    setImportReport(report);
    setShowImportReport(true);
    auditService.logAction(
      'STUDENT_IDS_IMPORTED',
      'student_id_registry',
      batch.id,
      {
        batchCode: code,
        requested: parsed.ids.length,
        inserted: result.inserted ?? 0,
        namesTaken: report.namesTaken ?? 0,
      },
      undefined,
      'Super Admin'
    );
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
          <span className="text-2xl font-bold text-brand-400">{rosterStats.available}</span>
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
              ? 'bg-brand-600 text-white shadow-sm'
              : 'text-slate-400 hover:text-white bg-slate-800'
          }`}
        >
          All Raw Records ({registryRows.length})
        </button>
        <button
          onClick={() => setActiveTab('import')}
          className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors cursor-pointer flex items-center gap-1.5 ${
            activeTab === 'import'
              ? 'bg-brand-600 text-white shadow-sm'
              : 'text-slate-400 hover:text-white bg-slate-800'
          }`}
        >
          <Upload className="w-3.5 h-3.5" />
          <span>Import Student IDs</span>
        </button>
      </div>

      {/* Tab 1: Import Student IDs & Inspect Errors */}
      {activeTab === 'import' && (
        <div className="p-6 rounded-2xl bg-slate-900/90 border border-slate-800 space-y-6 font-[Arial,Helvetica,sans-serif]">
          <div>
            <h3 className="text-base font-bold text-white flex items-center gap-2">
              <FileSpreadsheet className="w-4 h-4 text-brand-400" />
              <span>Super Admin Student ID Import & Validation</span>
            </h3>
            <p className="text-xs text-slate-400 mt-1">
              Add student IDs to a batch. One ID per line. The student enters their name and contact details when they sign up.
            </p>
          </div>

          <form onSubmit={handleRunImport} className="space-y-4">
            <div>
              <label className="block text-xs font-semibold text-slate-300 mb-1" htmlFor="target-batch">
                Target batch
              </label>
              <select
                id="target-batch"
                value={importBatchId}
                onChange={(e) => setImportBatchId(e.target.value)}
                className="w-full max-w-sm bg-[#0F0F11]/75 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-brand-500 cursor-pointer font-[Arial,Helvetica,sans-serif]"
              >
                {batches.length === 0 && <option value="">No batches yet</option>}
                {batches.map((batch) => (
                  <option key={batch.id} value={batch.id}>
                    {batch.name}
                  </option>
                ))}
              </select>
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
                className="block w-full text-xs text-slate-300 file:mr-3 file:rounded-lg file:border-0 file:bg-brand-600 file:px-3 file:py-2 file:text-xs file:font-semibold file:text-white font-[Arial,Helvetica,sans-serif]"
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
                placeholder={'2113285102\n2113285103, Karim'}
                className="w-full bg-[#0F0F11]/75 border border-slate-800 rounded-xl p-3 text-xs text-white focus:outline-none focus:border-brand-500 font-[Arial,Helvetica,sans-serif]"
              />
              <p className="text-[11px] text-slate-400 mt-1.5 leading-relaxed">
                Enter one student ID per line (e.g. <span className="font-mono text-slate-300">1111111111</span>) or with name (e.g. <span className="font-mono text-slate-300">1111111111, Karim</span>). If the student ID is already there, only the name will be taken. If both are already there, it will be flagged as duplicate and rejected.
              </p>
            </div>

            <div className="flex items-center justify-end gap-3">
              {importReport && (
                <button
                  type="button"
                  onClick={() => setShowImportReport(true)}
                  className="mr-auto inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-medium text-brand-300 hover:text-white cursor-pointer"
                >
                  <ClipboardList className="w-3.5 h-3.5" />
                  View last import report
                </button>
              )}
              <button
                type="button"
                onClick={() => setImportInput('')}
                className="px-4 py-2 rounded-xl text-xs font-medium text-slate-400 hover:text-white cursor-pointer"
              >
                Clear
              </button>
              <button
                type="submit"
                disabled={importing}
                className="px-5 py-2 rounded-xl bg-brand-600 hover:bg-brand-500 text-white text-xs font-bold transition-all shadow-md shadow-brand-600/30 cursor-pointer flex items-center gap-2 disabled:opacity-60 disabled:cursor-wait"
              >
                <Upload className="w-3.5 h-3.5" />
                <span>{importing ? 'Adding...' : 'Add student IDs'}</span>
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Tab: All Raw Records — live roster from student_id_registry */}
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
                className="w-full bg-[#0F0F11]/75 border border-slate-800 rounded-xl pl-9 pr-3 py-1.5 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-brand-500 font-[Arial,Helvetica,sans-serif]"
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
                      <td className="py-2 px-3 text-brand-400 font-bold">{rec.student_id}</td>
                      <td className={`py-2 px-3 font-medium ${rec.official_name ? 'text-slate-100' : 'text-slate-500'}`}>
                        {rec.official_name || '—'}
                      </td>
                      <td className={`py-2 px-3 ${rec.seed_email ? 'text-slate-300' : 'text-amber-300/80'}`}>{rec.seed_email || 'No email'}</td>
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
                        <div className="inline-flex items-center justify-end gap-1.5">
                          {signedUp && (
                            <button
                              type="button"
                              onClick={() => void handleQuickResetClaim(rec.student_id)}
                              className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-amber-600/15 text-amber-300 border border-amber-500/30 cursor-pointer hover:bg-amber-600/25"
                              title="Unlink this sign-up so the student ID can be used again"
                            >
                              <RotateCcw className="w-3 h-3" />
                              Reset Sign-up
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => setEditingRoster(rec)}
                            className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-brand-600/20 text-brand-200 border border-brand-500/30 cursor-pointer"
                          >
                            <Pencil className="w-3 h-3" />
                            Edit
                          </button>
                          {!signedUp && (
                            <button
                              type="button"
                              disabled={busyRegistryId === rec.id}
                              onClick={() => void handleDeleteRegistry(rec)}
                              className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-red-600/15 text-red-300 border border-red-500/30 cursor-pointer disabled:opacity-50"
                            >
                              <Trash2 className="w-3 h-3" />
                              Delete
                            </button>
                          )}
                        </div>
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
              officialName={editingRoster.official_name}
              seedEmail={editingRoster.seed_email}
              batchId={editingRoster.batch_id}
              onClose={() => setEditingRoster(null)}
              onSaved={() => {
                setSavedStudentId(editingRoster.student_id);
                setEditingRoster(null);
                setFeedback('Student record updated.');
                void loadRegistry();
              }}
            />
          )}
        </div>
      )}
      {showImportReport && importReport && (
        <ImportReportDialog report={importReport} onClose={() => setShowImportReport(false)} />
      )}
      {savedStudentId && (
        <SavedDialog
          title="Changes saved"
          message={`Student record ${savedStudentId} is up to date.`}
          onClose={() => setSavedStudentId(null)}
        />
      )}
      {confirmDialog}
    </div>
  );
};
