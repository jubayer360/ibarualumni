import React, { useEffect, useState } from 'react';
import { stagingService, StudentIdImportReport } from '../../services/staging-service';
import { claimService } from '../../services/claim-service';
import { auditService } from '../../services/audit-service';
import { supabaseDataService } from '../../services/supabase-data-service';
import { parseStudentIdList } from '../../lib/student-id';
import { Batch } from '../../types/database.types';
import { 
  ShieldCheck, 
  AlertCircle, 
  Copy, 
  Check, 
  UserCheck, 
  ShieldAlert, 
  Sparkles, 
  Upload, 
  RotateCcw, 
  Search, 
  FileSpreadsheet, 
  CheckCircle2, 
  XCircle,
  HelpCircle
} from 'lucide-react';

export const SeedStagingManager: React.FC = () => {
  const [metrics, setMetrics] = useState(() => stagingService.getStagingMetrics());
  const [duplicateGroups, setDuplicateGroups] = useState(() => stagingService.getDuplicateGroups());
  const [activeTab, setActiveTab] = useState<'duplicates' | 'all' | 'import' | 'claims'>('duplicates');
  const [feedback, setFeedback] = useState<string | null>(null);

  // Import State
  const [importInput, setImportInput] = useState('');
  const [batches, setBatches] = useState<Batch[]>([]);
  const [importBatchId, setImportBatchId] = useState('');
  const [importReport, setImportReport] = useState<StudentIdImportReport | null>(null);

  useEffect(() => {
    void supabaseDataService.fetchBatches().then((next) => {
      setBatches(next);
      setImportBatchId((current) => current || next[0]?.id || '');
    });
  }, []);

  // Claims Reset State
  const [claimSearch, setClaimSearch] = useState('');
  const [resetConfirmId, setResetConfirmId] = useState<string | null>(null);
  const [resetReason, setResetReason] = useState('Student requested email reconfiguration after losing access');

  const refreshData = () => {
    setMetrics(stagingService.getStagingMetrics());
    setDuplicateGroups(stagingService.getDuplicateGroups());
  };

  // 1-Click Auto Resolve Exact Copies (Category 1)
  const handleAutoResolveExact = () => {
    const res = stagingService.autoResolveExactDuplicates();
    auditService.logAction(
      'AUTO_RESOLVE_EXACT_DUPLICATES',
      'batch_members_staging',
      'batch-bb6',
      { resolvedPairs: res.resolvedCount }
    );
    setFeedback(`Successfully resolved ${res.resolvedCount} exact duplicate pairs. 1 canonical record retained per student ID.`);
    refreshData();
  };

  // Admin Resolve Name Discrepancy (Category 3)
  const handleResolveName = (studentId: string, chosenName: string) => {
    stagingService.resolveNameDiscrepancy(studentId, chosenName, 'Resolved by Admin via Staging Manager');
    auditService.logAction(
      'RESOLVE_NAME_DISCREPANCY',
      'batch_members_staging',
      studentId,
      { chosenOfficialName: chosenName }
    );
    setFeedback(`Canonical name for Student ID ${studentId} set to "${chosenName}".`);
    refreshData();
  };

  // Admin Resolve Conflicting Contacts (Category 2)
  const handleResolveContact = (studentId: string, primaryEmail: string, secondaryEmail?: string) => {
    stagingService.resolveContactConflict(studentId, primaryEmail, secondaryEmail, 'Contact ownership verified by Admin');
    auditService.logAction(
      'RESOLVE_CONTACT_CONFLICT',
      'batch_members_staging',
      studentId,
      { primaryEmail, secondaryEmail }
    );
    setFeedback(`Verified primary claim email for ${studentId} set to "${primaryEmail}". Profile claiming now unlocked.`);
    refreshData();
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
  };

  // Handle Authorized Claim Reset
  const handleAuthorizeClaimReset = (studentId: string) => {
    const res = claimService.revokeClaim(studentId, 'Super Admin', resetReason);
    if (res.success) {
      setFeedback(res.message);
      setResetConfirmId(null);
      refreshData();
    } else {
      setFeedback(`Error: ${res.message}`);
    }
  };

  const canonicalMembers = stagingService.getCanonicalBatchMembers();
  const filteredMembers = canonicalMembers.filter(m => 
    !claimSearch || 
    m.student_id.includes(claimSearch) || 
    m.official_name.toLowerCase().includes(claimSearch.toLowerCase())
  );

  return (
    <div className="space-y-6">
      {/* Top Banner & Staging Metrics */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <div className="p-4 rounded-xl bg-slate-900 border border-slate-800">
          <span className="text-[11px] font-mono text-slate-400 block">Total Staging Rows</span>
          <span className="text-2xl font-bold text-white font-mono">{metrics.totalRows}</span>
          <span className="text-[10px] text-slate-500 block mt-0.5">Staged Student IDs</span>
        </div>
        <div className="p-4 rounded-xl bg-slate-900 border border-slate-800">
          <span className="text-[11px] font-mono text-slate-400 block">Unique Canonical Persons</span>
          <span className="text-2xl font-bold text-blue-400 font-mono">{metrics.uniqueStudentIds}</span>
          <span className="text-[10px] text-slate-500 block mt-0.5">Eligible for Claims</span>
        </div>
        <div className="p-4 rounded-xl bg-slate-900 border border-slate-800">
          <span className="text-[11px] font-mono text-slate-400 block">Flagged Duplicates</span>
          <span className="text-2xl font-bold text-amber-400 font-mono">{metrics.flaggedDuplicates}</span>
          <span className="text-[10px] text-slate-500 block mt-0.5">Categorized in Review Queue</span>
        </div>
        <div className="p-4 rounded-xl bg-slate-900 border border-slate-800">
          <span className="text-[11px] font-mono text-slate-400 block">Staging Verified</span>
          <span className="text-xs font-semibold text-emerald-400 font-mono block mt-1">
            {metrics.resolvedCount === metrics.totalRows ? 'All Rows Cleared' : `${metrics.resolvedCount} / ${metrics.totalRows} Verified`}
          </span>
          <span className="text-[10px] text-slate-500 block mt-0.5">Isolated from Public</span>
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
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-4 rounded-xl bg-slate-900/60 border border-slate-800">
        <div className="flex flex-wrap items-center gap-2">
          <button
            onClick={() => setActiveTab('duplicates')}
            className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors cursor-pointer ${
              activeTab === 'duplicates'
                ? 'bg-blue-600 text-white shadow-sm'
                : 'text-slate-400 hover:text-white bg-slate-800'
            }`}
          >
            Duplicate Queue ({duplicateGroups.length})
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
          <button
            onClick={() => setActiveTab('all')}
            className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors cursor-pointer ${
              activeTab === 'all'
                ? 'bg-blue-600 text-white shadow-sm'
                : 'text-slate-400 hover:text-white bg-slate-800'
            }`}
          >
            All Raw Records ({stagingService.getStagingRecords().length})
          </button>
        </div>

        {activeTab === 'duplicates' && (
          <button
            onClick={handleAutoResolveExact}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-600/30 hover:bg-emerald-600/50 text-emerald-300 border border-emerald-500/40 text-xs font-semibold transition-all cursor-pointer"
          >
            <Sparkles className="w-3.5 h-3.5" />
            <span>1-Click Resolve Exact Duplicate Copies</span>
          </button>
        )}
      </div>

      {/* Tab 1: Import Student IDs & Inspect Errors */}
      {activeTab === 'import' && (
        <div className="p-6 rounded-2xl bg-slate-900/90 border border-slate-800 space-y-6">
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
                  className="w-full bg-[#070D1F] border border-slate-800 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-blue-500 cursor-pointer"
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
                <div className="text-[11px] text-slate-400 font-mono bg-[#070D1F] p-2 rounded-xl border border-slate-800">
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
                className="block w-full text-xs text-slate-300 file:mr-3 file:rounded-lg file:border-0 file:bg-blue-600 file:px-3 file:py-2 file:text-xs file:font-semibold file:text-white"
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
                className="w-full bg-[#070D1F] border border-slate-800 rounded-xl p-3 text-xs text-white font-mono focus:outline-none focus:border-blue-500"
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
                  <span className="text-[10px] font-mono text-slate-400 block">Total Parsed</span>
                  <span className="text-xl font-bold text-white font-mono">{importReport.totalRowsParsed}</span>
                </div>
                <div className="p-3 rounded-xl bg-emerald-950/20 border border-emerald-500/30">
                  <span className="text-[10px] font-mono text-emerald-400 block">Valid Rows Added</span>
                  <span className="text-xl font-bold text-emerald-400 font-mono">{importReport.validRowsAdded}</span>
                </div>
                <div className="p-3 rounded-xl bg-amber-950/20 border border-amber-500/30">
                  <span className="text-[10px] font-mono text-amber-400 block">Duplicate Flags</span>
                  <span className="text-xl font-bold text-amber-400 font-mono">{importReport.duplicateCount}</span>
                </div>
                <div className="p-3 rounded-xl bg-rose-950/20 border border-rose-500/30">
                  <span className="text-[10px] font-mono text-rose-400 block">Syntax / Format Errors</span>
                  <span className="text-xl font-bold text-rose-400 font-mono">{importReport.errorCount}</span>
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
                      <div key={idx} className="font-mono text-[11px]">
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
                    <span>Categorized {importReport.duplicates.length} Duplicates in Staging Queue:</span>
                  </div>
                  <div className="space-y-1.5 pl-6 text-xs text-amber-200">
                    {importReport.duplicates.map((dup, idx) => (
                      <div key={idx} className="font-mono text-[11px] flex items-center gap-2">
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

      {/* Tab 2: Authorized Claim Reset */}
      {activeTab === 'claims' && (
        <div className="p-6 rounded-2xl bg-slate-900/90 border border-slate-800 space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h3 className="text-base font-bold text-white flex items-center gap-2">
                <RotateCcw className="w-4 h-4 text-blue-400" />
                <span>Authorized Student ID Claim Reset</span>
              </h3>
              <p className="text-xs text-slate-400 mt-1">
                A student ID can be claimed only once. When authorized, Super Admins can safely revoke a claim to re-open verification while preserving full audit history.
              </p>
            </div>

            <div className="relative w-full sm:w-64">
              <Search className="w-3.5 h-3.5 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                placeholder="Search by student ID or name..."
                value={claimSearch}
                onChange={(e) => setClaimSearch(e.target.value)}
                className="w-full bg-[#070D1F] border border-slate-800 rounded-xl pl-9 pr-3 py-1.5 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-blue-500"
              />
            </div>
          </div>

          <div className="overflow-x-auto rounded-xl border border-slate-800">
            <table className="w-full text-left text-xs">
              <thead className="bg-[#070D1F] text-slate-400 font-mono text-[11px] border-b border-slate-800">
                <tr>
                  <th className="py-2.5 px-3">Student ID</th>
                  <th className="py-2.5 px-3">Official Name</th>
                  <th className="py-2.5 px-3">Seed Email</th>
                  <th className="py-2.5 px-3">Claim Status</th>
                  <th className="py-2.5 px-3">Claimed Date</th>
                  <th className="py-2.5 px-3 text-right">Authorized Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/60 font-mono text-[11px] text-slate-300">
                {filteredMembers.length === 0 && (
                  <tr>
                    <td colSpan={6} className="py-8 px-3 text-center font-sans text-slate-500">
                      No student IDs are staged yet. Import a roster to manage claims.
                    </td>
                  </tr>
                )}
                {filteredMembers.slice(0, 25).map((m) => {
                  const isClaimed = m.claim_status === 'claimed';

                  return (
                    <tr key={m.id} className="hover:bg-slate-900/50">
                      <td className="py-2.5 px-3 font-bold text-blue-400">{m.student_id}</td>
                      <td className="py-2.5 px-3 font-sans font-medium text-white">{m.official_name}</td>
                      <td className="py-2.5 px-3 text-slate-400">{m.seed_email}</td>
                      <td className="py-2.5 px-3">
                        <span className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                          isClaimed 
                            ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/30' 
                            : 'bg-slate-800 text-slate-400 border border-slate-700'
                        }`}>
                          {isClaimed ? 'CLAIMED' : 'UNCLAIMED'}
                        </span>
                      </td>
                      <td className="py-2.5 px-3 text-slate-500">
                        {m.claimed_at ? new Date(m.claimed_at).toLocaleDateString() : '—'}
                      </td>
                      <td className="py-2.5 px-3 text-right">
                        {isClaimed ? (
                          resetConfirmId === m.student_id ? (
                            <div className="flex items-center justify-end gap-2 font-sans">
                              <input
                                type="text"
                                placeholder="Reason for reset"
                                value={resetReason}
                                onChange={(e) => setResetReason(e.target.value)}
                                className="bg-[#070D1F] border border-slate-700 rounded-lg px-2 py-1 text-[11px] text-white w-48"
                              />
                              <button
                                onClick={() => handleAuthorizeClaimReset(m.student_id)}
                                className="px-2.5 py-1 rounded-lg bg-red-600 hover:bg-red-500 text-white text-[11px] font-bold cursor-pointer"
                              >
                                Confirm Revoke
                              </button>
                              <button
                                onClick={() => setResetConfirmId(null)}
                                className="px-2 py-1 rounded-lg bg-slate-800 text-slate-400 text-[11px]"
                              >
                                Cancel
                              </button>
                            </div>
                          ) : (
                            <button
                              onClick={() => setResetConfirmId(m.student_id)}
                              className="px-2.5 py-1 rounded-lg bg-amber-600/20 hover:bg-amber-600/40 text-amber-300 border border-amber-500/30 text-[11px] font-medium font-sans cursor-pointer transition-colors"
                            >
                              Revoke & Reset Claim
                            </button>
                          )
                        ) : (
                          <span className="text-[10px] text-slate-500 font-sans">Ready for 1st Claim</span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Tab 3: Duplicate Resolution Queue */}
      {activeTab === 'duplicates' && (
        <div className="space-y-4">
          {duplicateGroups.length === 0 && (
            <p className="rounded-2xl border border-slate-800 bg-slate-900 px-5 py-8 text-center text-xs text-slate-500">
              No duplicate student IDs are waiting for review.
            </p>
          )}
          {duplicateGroups.map((group) => {
            const isContactConflict = group.duplicateType === 'conflicting_contact';
            const isNameDiscrepancy = group.duplicateType === 'name_discrepancy';
            const isExact = group.duplicateType === 'exact_duplicate';

            return (
              <div
                key={group.studentId}
                className="p-5 rounded-2xl bg-slate-900 border border-slate-800 space-y-4"
              >
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-slate-800 pb-3">
                  <div className="flex items-center gap-3">
                    <span className="px-2.5 py-1 rounded bg-blue-950/60 border border-blue-500/40 text-blue-300 font-mono text-xs font-bold">
                      Student ID: {group.studentId}
                    </span>
                    <span className={`px-2.5 py-0.5 rounded text-[11px] font-mono uppercase font-semibold ${
                      isExact
                        ? 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/20'
                        : isContactConflict
                        ? 'bg-rose-500/15 text-rose-300 border border-rose-500/30'
                        : 'bg-amber-500/15 text-amber-300 border border-amber-500/30'
                    }`}>
                      {group.duplicateType.replace('_', ' ')}
                    </span>
                  </div>

                  <span className="text-xs font-mono text-slate-400">
                    {group.records.length} Raw Excel Rows Flagged
                  </span>
                </div>

                {/* Rows Display */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  {group.records.map((rec, rIdx) => (
                    <div
                      key={rec.id}
                      className="p-3.5 rounded-xl bg-slate-950/70 border border-slate-800/80 space-y-1.5 text-xs font-mono"
                    >
                      <div className="flex items-center justify-between text-slate-400 text-[10px]">
                        <span>Row Entry #{rIdx + 1}</span>
                        <span>Hash: {rec.row_hash}</span>
                      </div>
                      <div className="text-slate-100 font-bold font-sans text-sm">
                        {rec.raw_name}
                      </div>
                      <div className="text-blue-300 truncate">{rec.raw_email}</div>
                      <div className="text-slate-400">{rec.raw_phone}</div>
                    </div>
                  ))}
                </div>

                {/* Resolution Controls */}
                <div className="pt-2 border-t border-slate-800 flex flex-wrap items-center justify-between gap-3">
                  <p className="text-xs text-slate-400 italic">
                    {group.records[0].resolution_notes}
                  </p>

                  <div className="flex items-center gap-2">
                    {isNameDiscrepancy && (
                      <>
                        <button
                          onClick={() => handleResolveName(group.studentId, group.records[0].raw_name)}
                          className="px-3 py-1.5 rounded-lg bg-blue-600/30 hover:bg-blue-600/50 text-blue-200 border border-blue-500/40 text-xs font-medium cursor-pointer"
                        >
                          Use "{group.records[0].raw_name}"
                        </button>
                        <button
                          onClick={() => handleResolveName(group.studentId, group.records[1]?.raw_name || group.records[0].raw_name)}
                          className="px-3 py-1.5 rounded-lg bg-blue-600/30 hover:bg-blue-600/50 text-blue-200 border border-blue-500/40 text-xs font-medium cursor-pointer"
                        >
                          Use "{group.records[1]?.raw_name}"
                        </button>
                      </>
                    )}

                    {isContactConflict && (
                      <>
                        <button
                          onClick={() => handleResolveContact(group.studentId, group.records[0].raw_email, group.records[1]?.raw_email)}
                          className="px-3 py-1.5 rounded-lg bg-rose-600/30 hover:bg-rose-600/50 text-rose-200 border border-rose-500/40 text-xs font-medium cursor-pointer"
                        >
                          Verify "{group.records[0].raw_email}" as Primary
                        </button>
                        <button
                          onClick={() => handleResolveContact(group.studentId, group.records[1]?.raw_email || group.records[0].raw_email, group.records[0].raw_email)}
                          className="px-3 py-1.5 rounded-lg bg-rose-600/30 hover:bg-rose-600/50 text-rose-200 border border-rose-500/40 text-xs font-medium cursor-pointer"
                        >
                          Verify "{group.records[1]?.raw_email}" as Primary
                        </button>
                      </>
                    )}

                    {isExact && (
                      <span className="text-xs text-emerald-400 font-mono flex items-center gap-1">
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        <span>Ready for 1-Click Auto-Deduplication</span>
                      </span>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Tab 4: All Raw Records */}
      {activeTab === 'all' && (
        <div className="rounded-xl border border-slate-800 overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-900 text-slate-400 font-mono text-[11px] border-b border-slate-800">
                <tr>
                  <th className="py-2.5 px-3">Student ID</th>
                  <th className="py-2.5 px-3">Raw Name</th>
                  <th className="py-2.5 px-3">Email Address</th>
                  <th className="py-2.5 px-3">Phone</th>
                  <th className="py-2.5 px-3">Duplicate Category</th>
                  <th className="py-2.5 px-3">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/60 font-mono text-[11px] text-slate-300">
                {stagingService.getStagingRecords().length === 0 && (
                  <tr>
                    <td colSpan={6} className="py-8 px-3 text-center font-sans text-slate-500">
                      No student ID rows are staged. Import a roster to add them.
                    </td>
                  </tr>
                )}
                {stagingService.getStagingRecords().map((rec) => (
                  <tr key={rec.id} className="hover:bg-slate-900/50">
                    <td className="py-2 px-3 text-blue-400 font-bold">{rec.student_id}</td>
                    <td className="py-2 px-3 font-sans font-medium text-slate-100">{rec.raw_name}</td>
                    <td className="py-2 px-3 text-slate-400">{rec.raw_email}</td>
                    <td className="py-2 px-3 text-slate-400">{rec.raw_phone}</td>
                    <td className="py-2 px-3">
                      {rec.duplicate_type === 'none' ? (
                        <span className="text-slate-500">None</span>
                      ) : (
                        <span className="text-amber-400">{rec.duplicate_type}</span>
                      )}
                    </td>
                    <td className="py-2 px-3">
                      {rec.resolved ? (
                        <span className="text-emerald-400">Resolved</span>
                      ) : (
                        <span className="text-rose-400">Needs Review</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
};
