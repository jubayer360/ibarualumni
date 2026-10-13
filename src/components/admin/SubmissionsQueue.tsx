import React, { useState, useEffect } from 'react';
import { submissionService } from '../../services/submission-service';
import { auditService } from '../../services/audit-service';
import { organizationService } from '../../services/organization-service';
import { batchService } from '../../services/batch-service';
import { 
  CheckCircle2, 
  XCircle, 
  Clock, 
  AlertCircle, 
  ExternalLink, 
  Building2, 
  ShieldCheck, 
  AlertTriangle,
  Edit3,
  Trash2
} from 'lucide-react';
import { ProfileSubmission } from '../../types/database.types';
import { SubmissionDetailsModal } from './SubmissionDetailsModal';

export const SubmissionsQueue: React.FC = () => {
  const [submissions, setSubmissions] = useState(() => submissionService.getAllSubmissions());
  const [feedback, setFeedback] = useState<string | null>(null);
  const [selectedSubmission, setSelectedSubmission] = useState<ProfileSubmission | null>(null);
  const [isModalOpen, setIsModalOpen] = useState(false);

  useEffect(() => {
    const unsub = submissionService.subscribe(() => {
      setSubmissions(submissionService.getAllSubmissions());
    });
    return unsub;
  }, []);

  const handleOpenDetails = (sub: ProfileSubmission) => {
    setSelectedSubmission(sub);
    setIsModalOpen(true);
  };

  const handleAction = (id: string, action: 'approved' | 'rejected' | 'changes_requested') => {
    const res = submissionService.reviewSubmission(id, action, undefined, 'Admin Reviewer');
    if (res.success) {
      setFeedback(res.message);
      setSubmissions(submissionService.getAllSubmissions());
    } else {
      setFeedback(`Action blocked: ${res.message}`);
    }
  };

  const allOrganizations = organizationService.getAllOrganizations();

  return (
    <div className="space-y-6">
      {feedback && (
        <div className="p-3.5 rounded-xl bg-emerald-950/40 border border-emerald-500/30 text-emerald-300 text-xs flex items-center justify-between">
          <span>{feedback}</span>
          <button onClick={() => setFeedback(null)} className="text-slate-400 hover:text-white cursor-pointer">
            Dismiss
          </button>
        </div>
      )}

      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-base font-bold text-white tracking-tight">
            Public Submissions Governance & Review Queue
          </h2>
          <p className="text-xs text-slate-400 mt-0.5">
            Incoming candidate profiles. Canonical company links must be resolved by UUID before approval.
          </p>
        </div>
        <span className="text-xs font-mono text-blue-400 px-3 py-1.5 rounded-full bg-blue-950/40 border border-blue-500/30 self-start">
          {submissions.filter(s => s.status === 'pending').length} Pending Governance Review
        </span>
      </div>

      <div className="space-y-4">
        {submissions.map((sub) => {
          // Check reference resolution status
          const hasCompany = Boolean(sub.submission_data.current_company?.trim());
          const isResolved = Boolean(
            sub.submission_data.current_company_id ||
            (hasCompany && organizationService.findCanonicalOrganization(sub.submission_data.current_company!))
          );
          const hasUnresolvedRef = hasCompany && !isResolved;
          const batchName = batchService.getBatchByCode(sub.batch_code)?.name;

          return (
            <div
              key={sub.id}
              className="p-5 rounded-2xl bg-slate-900/80 border border-slate-800 space-y-3 relative hover:border-slate-700 transition-colors"
            >
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-slate-800/80 pb-3">
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="font-semibold text-slate-100 text-sm">{sub.submitter_name}</span>
                  {batchName && (
                    <span className="text-slate-400 text-xs">{batchName}</span>
                  )}
                  {sub.student_id && (
                    <span className="text-[11px] font-mono text-blue-400 px-1.5 py-0.2 rounded bg-blue-950/40 border border-blue-500/20">
                      ID: {sub.student_id}
                    </span>
                  )}
                  {hasUnresolvedRef && (
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-mono font-bold bg-amber-500/15 text-amber-300 border border-amber-500/40">
                      <AlertTriangle className="w-3 h-3 text-amber-400" />
                      <span>Unresolved Company</span>
                    </span>
                  )}
                  {isResolved && hasCompany && (
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-mono font-bold bg-emerald-500/15 text-emerald-300 border border-emerald-500/30">
                      <CheckCircle2 className="w-3 h-3 text-emerald-400" />
                      <span>Canonical UUID Linked</span>
                    </span>
                  )}
                </div>

                <div>
                  <span className={`px-2.5 py-0.5 rounded text-[10px] font-mono font-bold uppercase border ${
                    sub.status === 'pending'
                      ? 'bg-amber-500/15 text-amber-300 border-amber-500/30'
                      : sub.status === 'approved'
                      ? 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30'
                      : 'bg-rose-500/15 text-rose-300 border-rose-500/30'
                  }`}>
                    {sub.status}
                  </span>
                </div>
              </div>

              {/* Submission Body */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                <div>
                  <span className="text-slate-500 block text-[11px]">Contact & Phone</span>
                  <span className="text-slate-300 font-mono">{sub.submitter_email}</span>
                  {sub.submitter_phone && (
                    <span className="text-slate-400 font-mono block">
                      {sub.normalized_phone ? `${sub.normalized_phone} (Verified)` : sub.submitter_phone}
                    </span>
                  )}
                </div>

                <div>
                  <span className="text-slate-500 block text-[11px]">Career & Placement</span>
                  <span className="text-slate-200 font-medium">
                    {sub.submission_type === 'employment_update' ? 'Suggested role: ' : ''}
                    {sub.submission_data.current_role || sub.submission_data.employment?.[0]?.job_title || 'Not specified'}
                  </span>
                  <span className="text-slate-400 block">
                    {sub.submission_data.current_company || sub.submission_data.employment?.[0]?.organization_name || 'No company'} • {sub.submission_data.city || 'Directory'}
                  </span>
                </div>
              </div>

              {sub.submission_data.bio && (
                <p className="text-xs text-slate-400 italic bg-slate-950/40 p-2.5 rounded-lg border border-slate-800/60">
                  "{sub.submission_data.bio}"
                </p>
              )}

              {sub.reviewer_notes && (
                <div className="text-[11px] text-blue-300 font-mono bg-blue-950/20 p-2 rounded border border-blue-500/20">
                  Reviewer Note: {sub.reviewer_notes}
                </div>
              )}

              {/* Action Bar */}
              <div className="pt-2 flex flex-wrap items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => handleOpenDetails(sub)}
                  className="px-3 py-1.5 rounded-lg bg-blue-600/20 hover:bg-blue-600/30 text-blue-300 border border-blue-500/30 text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
                >
                  <Edit3 className="w-3.5 h-3.5" />
                  <span>Details & Governance Popup</span>
                </button>

                {sub.status === 'pending' && (
                  <>
                    <button
                      onClick={() => handleAction(sub.id, 'rejected')}
                      className="px-3 py-1.5 rounded-lg bg-rose-600/20 hover:bg-rose-600/30 text-rose-300 border border-rose-500/30 text-xs font-medium cursor-pointer"
                    >
                      Reject
                    </button>
                    <button
                      onClick={() => handleAction(sub.id, 'changes_requested')}
                      className="px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-medium cursor-pointer"
                    >
                      Request Changes
                    </button>
                    <button
                      onClick={() => {
                        if (hasUnresolvedRef) {
                          handleOpenDetails(sub);
                        } else {
                          handleAction(sub.id, 'approved');
                        }
                      }}
                      className={`px-4 py-1.5 rounded-lg text-white text-xs font-semibold shadow-md transition-all cursor-pointer ${
                        hasUnresolvedRef
                          ? 'bg-amber-600/80 hover:bg-amber-600 text-white'
                          : 'bg-emerald-600 hover:bg-emerald-500 shadow-emerald-600/20'
                      }`}
                    >
                      {hasUnresolvedRef ? 'Resolve Company to Approve' : 'Quick Approve & Publish'}
                    </button>
                  </>
                )}
              </div>
            </div>
          );
        })}
      </div>

      {/* Details & Governance Popup Modal */}
      <SubmissionDetailsModal
        submission={selectedSubmission}
        isOpen={isModalOpen}
        onClose={() => {
          setIsModalOpen(false);
          setSelectedSubmission(null);
        }}
        onActionComplete={(msg) => {
          setFeedback(msg);
          setSubmissions(submissionService.getAllSubmissions());
        }}
      />
    </div>
  );
};
