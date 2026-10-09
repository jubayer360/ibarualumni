import React, { useState } from 'react';
import { stagingService } from '../../services/staging-service';
import { auditService } from '../../services/audit-service';
import { ShieldCheck, AlertCircle, Copy, Check, UserCheck, ShieldAlert, Sparkles } from 'lucide-react';
import { BatchMemberStaging } from '../../types/database.types';

export const SeedStagingManager: React.FC = () => {
  const [metrics, setMetrics] = useState(() => stagingService.getStagingMetrics());
  const [duplicateGroups, setDuplicateGroups] = useState(() => stagingService.getDuplicateGroups());
  const [activeTab, setActiveTab] = useState<'duplicates' | 'all'>('duplicates');
  const [feedback, setFeedback] = useState<string | null>(null);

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

  return (
    <div className="space-y-6">
      {/* Top Banner & Staging Metrics */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <div className="p-4 rounded-xl bg-slate-900 border border-slate-800">
          <span className="text-[11px] font-mono text-slate-400 block">Total Seed Rows</span>
          <span className="text-2xl font-bold text-white font-mono">{metrics.totalRows}</span>
          <span className="text-[10px] text-slate-500 block mt-0.5">Uploaded BB6 Spreadsheet</span>
        </div>
        <div className="p-4 rounded-xl bg-slate-900 border border-slate-800">
          <span className="text-[11px] font-mono text-slate-400 block">Unique Student IDs</span>
          <span className="text-2xl font-bold text-blue-400 font-mono">{metrics.uniqueStudentIds}</span>
          <span className="text-[10px] text-slate-500 block mt-0.5">Target Canonical Persons</span>
        </div>
        <div className="p-4 rounded-xl bg-slate-900 border border-slate-800">
          <span className="text-[11px] font-mono text-slate-400 block">Flagged Duplicate Rows</span>
          <span className="text-2xl font-bold text-amber-400 font-mono">{metrics.flaggedDuplicates}</span>
          <span className="text-[10px] text-slate-500 block mt-0.5">10 Duplicate Groups</span>
        </div>
        <div className="p-4 rounded-xl bg-slate-900 border border-slate-800">
          <span className="text-[11px] font-mono text-slate-400 block">Staging Status</span>
          <span className="text-xs font-semibold text-emerald-400 font-mono block mt-1">
            {metrics.resolvedCount === metrics.totalRows ? 'All 54 Rows Cleared' : `${metrics.resolvedCount} / ${metrics.totalRows} Verified`}
          </span>
          <span className="text-[10px] text-slate-500 block mt-0.5">Isolated from Public</span>
        </div>
      </div>

      {feedback && (
        <div className="p-3 rounded-lg bg-emerald-950/40 border border-emerald-500/40 text-emerald-300 text-xs flex items-center justify-between">
          <span>{feedback}</span>
          <button onClick={() => setFeedback(null)} className="text-slate-400 hover:text-white text-xs">
            Dismiss
          </button>
        </div>
      )}

      {/* Action Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-4 rounded-xl bg-slate-900/60 border border-slate-800">
        <div className="flex items-center gap-2">
          <button
            onClick={() => setActiveTab('duplicates')}
            className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors ${
              activeTab === 'duplicates'
                ? 'bg-blue-600 text-white'
                : 'text-slate-400 hover:text-white bg-slate-800'
            }`}
          >
            Duplicate Resolution Queue ({duplicateGroups.length})
          </button>
          <button
            onClick={() => setActiveTab('all')}
            className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors ${
              activeTab === 'all'
                ? 'bg-blue-600 text-white'
                : 'text-slate-400 hover:text-white bg-slate-800'
            }`}
          >
            All 54 Raw Staging Records
          </button>
        </div>

        {activeTab === 'duplicates' && (
          <button
            onClick={handleAutoResolveExact}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-600/30 hover:bg-emerald-600/50 text-emerald-300 border border-emerald-500/40 text-xs font-semibold transition-all"
          >
            <Sparkles className="w-3.5 h-3.5" />
            1-Click Resolve Exact Duplicate Copies (6 Pairs)
          </button>
        )}
      </div>

      {/* Tab: Duplicate Resolution Groups */}
      {activeTab === 'duplicates' && (
        <div className="space-y-4">
          {duplicateGroups.map((group) => {
            const isContactConflict = group.duplicateType === 'conflicting_contact';
            const isNameDiscrepancy = group.duplicateType === 'name_discrepancy';
            const isExact = group.duplicateType === 'exact_duplicate';

            return (
              <div
                key={group.studentId}
                className="p-5 rounded-xl bg-slate-900/80 border border-slate-800 hover:border-slate-700 transition-colors"
              >
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-3 pb-3 border-b border-slate-800">
                  <div className="flex items-center gap-2">
                    <span className="font-mono text-sm font-bold text-blue-400">
                      ID: {group.studentId}
                    </span>
                    <span className="text-slate-500">•</span>
                    <span className="text-xs text-slate-300 font-medium">
                      Batch BB6 ({group.records.length} duplicate entries)
                    </span>
                  </div>

                  <div>
                    {isContactConflict && (
                      <span className="px-2 py-0.5 rounded text-[10px] font-mono bg-amber-500/15 text-amber-300 border border-amber-500/30">
                        Category 2: Conflicting Emails
                      </span>
                    )}
                    {isNameDiscrepancy && (
                      <span className="px-2 py-0.5 rounded text-[10px] font-mono bg-purple-500/15 text-purple-300 border border-purple-500/30">
                        Category 3: Name Spelling Discrepancy
                      </span>
                    )}
                    {isExact && (
                      <span className="px-2 py-0.5 rounded text-[10px] font-mono bg-blue-500/15 text-blue-300 border border-blue-500/30">
                        Category 1: Exact Duplicate Pair
                      </span>
                    )}
                  </div>
                </div>

                {/* Staging Rows Diff */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3 mb-3">
                  {group.records.map((rec, idx) => (
                    <div
                      key={rec.id}
                      className="p-3 rounded-lg bg-slate-950/60 border border-slate-800/80 text-xs space-y-1"
                    >
                      <div className="flex items-center justify-between text-slate-400 font-mono text-[10px]">
                        <span>Row #{idx + 1}</span>
                        <span>Hash: {rec.row_hash}</span>
                      </div>
                      <div className="text-slate-100 font-semibold">{rec.raw_name}</div>
                      <div className="text-slate-400 font-mono">{rec.raw_email}</div>
                      <div className="text-slate-500 font-mono">{rec.raw_phone}</div>
                    </div>
                  ))}
                </div>

                {/* Resolution Tools */}
                <div className="pt-2 flex flex-wrap items-center justify-between gap-3 text-xs">
                  <div className="text-slate-400 text-[11px]">
                    Status: {group.isResolved ? (
                      <span className="text-emerald-400 font-medium">✓ Resolved</span>
                    ) : (
                      <span className="text-amber-400 font-medium">⚠ Pending Admin Resolution</span>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    {/* Category 3: Name Discrepancy Resolution */}
                    {isNameDiscrepancy && !group.isResolved && (
                      <>
                        <span className="text-[11px] text-slate-400">Set Official Name:</span>
                        {group.records.map(rec => (
                          <button
                            key={rec.id}
                            onClick={() => handleResolveName(group.studentId, rec.raw_name)}
                            className="px-2.5 py-1 rounded bg-purple-600/30 hover:bg-purple-600/50 text-purple-300 border border-purple-500/30 text-[11px] font-medium"
                          >
                            "{rec.raw_name}"
                          </button>
                        ))}
                      </>
                    )}

                    {/* Category 2: Conflicting Emails Resolution */}
                    {isContactConflict && !group.isResolved && (
                      <>
                        <span className="text-[11px] text-slate-400">Verify Primary Email:</span>
                        {group.records.map((rec, idx) => {
                          const other = group.records.find((_, i) => i !== idx);
                          return (
                            <button
                              key={rec.id}
                              onClick={() => handleResolveContact(group.studentId, rec.raw_email, other?.raw_email)}
                              className="px-2.5 py-1 rounded bg-amber-600/30 hover:bg-amber-600/50 text-amber-300 border border-amber-500/30 text-[11px] font-mono"
                            >
                              Verify {rec.raw_email}
                            </button>
                          );
                        })}
                      </>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Tab: All 54 Raw Records */}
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
