import React, { useState } from 'react';
import { submissionService } from '../../services/submission-service';
import { auditService } from '../../services/audit-service';
import { CheckCircle2, XCircle, Clock, AlertCircle, ExternalLink } from 'lucide-react';
import { ProfileSubmission } from '../../types/database.types';

export const SubmissionsQueue: React.FC = () => {
  const [submissions, setSubmissions] = useState(() => submissionService.getAllSubmissions());
  const [feedback, setFeedback] = useState<string | null>(null);

  const handleAction = (id: string, action: 'approved' | 'rejected' | 'changes_requested') => {
    const res = submissionService.reviewSubmission(id, action, undefined, 'Admin Reviewer');
    if (res.success) {
      auditService.logAction(`SUBMISSION_${action.toUpperCase()}`, 'profile_submissions', id);
      setFeedback(res.message);
      setSubmissions(submissionService.getAllSubmissions());
    }
  };

  return (
    <div className="space-y-6">
      {feedback && (
        <div className="p-3.5 rounded-xl bg-emerald-950/40 border border-emerald-500/30 text-emerald-300 text-xs flex items-center justify-between">
          <span>{feedback}</span>
          <button onClick={() => setFeedback(null)} className="text-slate-400 hover:text-white">
            Dismiss
          </button>
        </div>
      )}

      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-base font-bold text-white tracking-tight">
            Public Submissions Review Queue
          </h2>
          <p className="text-xs text-slate-400">
            Submissions submitted without an account. Approving a submission establishes a canonical living profile.
          </p>
        </div>
        <span className="text-xs font-mono text-blue-400 px-2 py-1 rounded bg-blue-950/40 border border-blue-500/30">
          {submissions.filter(s => s.status === 'pending').length} Pending Review
        </span>
      </div>

      <div className="space-y-4">
        {submissions.map((sub) => (
          <div
            key={sub.id}
            className="p-5 rounded-2xl bg-slate-900/80 border border-slate-800 space-y-3"
          >
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-slate-800/80 pb-3">
              <div>
                <span className="font-semibold text-slate-100 text-sm">{sub.submitter_name}</span>
                <span className="text-slate-400 text-xs ml-2">({sub.batch_code})</span>
                {sub.student_id && (
                  <span className="text-[11px] font-mono text-blue-400 ml-2">
                    ID: {sub.student_id}
                  </span>
                )}
              </div>

              <div>
                <span className={`px-2 py-0.5 rounded text-[10px] font-mono font-medium border ${
                  sub.status === 'pending'
                    ? 'bg-amber-500/15 text-amber-300 border-amber-500/30'
                    : sub.status === 'approved'
                    ? 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30'
                    : 'bg-rose-500/15 text-rose-300 border-rose-500/30'
                }`}>
                  {sub.status.toUpperCase()}
                </span>
              </div>
            </div>

            {/* Submission Body */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              <div>
                <span className="text-slate-500 block text-[11px]">Contact</span>
                <span className="text-slate-300 font-mono">{sub.submitter_email}</span>
                {sub.submitter_phone && (
                  <span className="text-slate-400 font-mono block">{sub.submitter_phone}</span>
                )}
              </div>

              <div>
                <span className="text-slate-500 block text-[11px]">Proposed Career</span>
                <span className="text-slate-200 font-medium">
                  {sub.submission_data.current_role || 'Not specified'}
                </span>
                <span className="text-slate-400 block">
                  {sub.submission_data.current_company || 'No company'} • {sub.submission_data.city}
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
            {sub.status === 'pending' && (
              <div className="pt-2 flex items-center justify-end gap-2">
                <button
                  onClick={() => handleAction(sub.id, 'rejected')}
                  className="px-3 py-1.5 rounded-lg bg-rose-600/20 hover:bg-rose-600/30 text-rose-300 border border-rose-500/30 text-xs font-medium"
                >
                  Reject
                </button>
                <button
                  onClick={() => handleAction(sub.id, 'changes_requested')}
                  className="px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-medium"
                >
                  Request Changes
                </button>
                <button
                  onClick={() => handleAction(sub.id, 'approved')}
                  className="px-4 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold shadow-md shadow-emerald-600/20"
                >
                  Approve & Create Profile
                </button>
              </div>
            )}
          </div>
        ))}
      </div>
    </div>
  );
};
