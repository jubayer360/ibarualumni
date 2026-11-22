import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { submissionService } from '../../services/submission-service';
import { adminProfileService } from '../../services/admin-profile-service';
import { profileService } from '../../services/profile-service';
import { organizationService } from '../../services/organization-service';
import { batchService } from '../../services/batch-service';
import { getSupabase } from '../../lib/supabase';
import { 
  CheckCircle2, 
  Clock, 
  Building2, 
  Edit3,
  RefreshCw,
  Mail,
  Phone,
  Inbox,
  MapPin
} from 'lucide-react';
import { ProfileSubmission } from '../../types/database.types';
import { SubmissionReviewModal } from './SubmissionReviewModal';

function formatRelativeTime(dateStr?: string): string {
  if (!dateStr) return '';
  const date = new Date(dateStr);
  if (isNaN(date.getTime())) return '';
  const now = new Date();
  const diffSec = Math.floor((now.getTime() - date.getTime()) / 1000);
  if (diffSec < 60) return 'Just now';
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `${diffMin}m ago`;
  const diffHours = Math.floor(diffMin / 60);
  if (diffHours < 24) return `${diffHours}h ago`;
  const diffDays = Math.floor(diffHours / 24);
  if (diffDays < 7) return `${diffDays}d ago`;
  return date.toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
}

export const SubmissionsQueue: React.FC = () => {
  const [submissions, setSubmissions] = useState<ProfileSubmission[]>(() => submissionService.getAllSubmissions());
  const [loading, setLoading] = useState<boolean>(true);
  const [isRefreshing, setIsRefreshing] = useState<boolean>(false);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [selectedSubmission, setSelectedSubmission] = useState<ProfileSubmission | null>(null);
  const [filter, setFilter] = useState<'pending' | 'all' | 'approved' | 'rejected'>('pending');
  const [lastSynced, setLastSynced] = useState<Date>(new Date());

  const loadLiveSubmissions = useCallback(async (isManual = false) => {
    if (isManual) setIsRefreshing(true);
    try {
      const live = await adminProfileService.listSubmissions();
      setSubmissions(live);
      submissionService.setSubmissions(live);
      setLastSynced(new Date());
    } catch (err) {
      console.warn('[SubmissionsQueue] Supabase live fetch error, using cache:', err);
      setSubmissions(submissionService.getAllSubmissions());
    } finally {
      setLoading(false);
      if (isManual) setIsRefreshing(false);
    }
  }, []);

  useEffect(() => {
    void loadLiveSubmissions();

    // 1. Supabase Realtime subscription on submissions table
    const client = getSupabase();
    let channel: any = null;
    if (client) {
      channel = client
        .channel('submissions-queue-live')
        .on(
          'postgres_changes',
          { event: '*', schema: 'public', table: 'submissions' },
          () => {
            void loadLiveSubmissions();
          }
        )
        .subscribe();
    }

    // 2. High-frequency 4-second polling backup for guaranteed real-time responsiveness
    const pollTimer = setInterval(() => {
      void loadLiveSubmissions();
    }, 4000);

    // 3. Tab focus & visibility change trigger instant refresh
    const handleVisibility = () => {
      if (document.visibilityState === 'visible') {
        void loadLiveSubmissions();
      }
    };
    window.addEventListener('visibilitychange', handleVisibility);
    window.addEventListener('focus', handleVisibility);

    return () => {
      if (channel && client) {
        client.removeChannel(channel);
      }
      clearInterval(pollTimer);
      window.removeEventListener('visibilitychange', handleVisibility);
      window.removeEventListener('focus', handleVisibility);
    };
  }, [loadLiveSubmissions]);

  const handleOpenDetails = (sub: ProfileSubmission) => {
    setSelectedSubmission(sub);
  };

  const handleAction = async (id: string, action: 'approved' | 'rejected' | 'changes_requested') => {
    try {
      const emailNote = await adminProfileService.decideSubmission(
        id,
        action === 'changes_requested' ? 'returned_for_changes' : action,
        action === 'approved' ? 'Quick approved and published by admin' : 'Rejected by admin'
      );
      setFeedback(action === 'approved' ? `Submission approved and published to the directory. ${emailNote}` : 'Submission rejected.');
      void profileService.syncFromSupabase({ force: true });
      await loadLiveSubmissions();
    } catch (err: any) {
      console.error('Action error:', err);
      setFeedback(`Action blocked: ${err?.message || 'The database rejected this action.'}`);
    }
  };

  const pendingCount = useMemo(() => submissions.filter(s => s.status === 'pending').length, [submissions]);
  const approvedCount = useMemo(() => submissions.filter(s => s.status === 'approved').length, [submissions]);
  const rejectedCount = useMemo(() => submissions.filter(s => s.status === 'rejected').length, [submissions]);

  const filteredSubmissions = useMemo(() => {
    if (filter === 'all') return submissions;
    return submissions.filter(s => s.status === filter);
  }, [submissions, filter]);

  return (
    <div className="space-y-6 animate-in fade-in duration-200">
      {/* Feedback Banner */}
      {feedback && (
        <div className="p-3.5 rounded-xl bg-emerald-950/60 border border-emerald-500/40 text-emerald-300 text-xs flex items-center justify-between shadow-lg shadow-emerald-950/30">
          <div className="flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-emerald-400 flex-shrink-0" />
            <span>{feedback}</span>
          </div>
          <button 
            type="button"
            onClick={() => setFeedback(null)} 
            className="text-slate-400 hover:text-white cursor-pointer px-2 py-0.5 text-xs font-semibold"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* Main Section Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-slate-900/60 p-5 rounded-2xl border border-slate-800">
        <div>
          <div className="flex items-center gap-2.5 flex-wrap">
            <h2 className="text-lg font-bold text-white tracking-tight">
              Submissions Review Queue
            </h2>
            {/* Live Indicator */}
            <div 
              className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-emerald-950/70 border border-emerald-500/40 text-[11px] font-mono text-emerald-300 shadow-sm shadow-emerald-900/40"
              title={`Live real-time sync active. Last synced at ${lastSynced.toLocaleTimeString()}`}
            >
              <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
              <span className="font-semibold">Live Sync</span>
            </div>
          </div>
          <p className="text-xs text-slate-400 mt-1">
            Real-time incoming alumni profiles. Review, edit credentials, and publish directly to the directory.
          </p>
        </div>

        <div className="flex items-center gap-2 self-start sm:self-auto flex-wrap">
          {/* Refresh Button */}
          <button
            type="button"
            onClick={() => void loadLiveSubmissions(true)}
            disabled={isRefreshing}
            className="px-3 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 hover:text-white border border-slate-700 text-xs font-medium flex items-center gap-1.5 transition-all cursor-pointer disabled:opacity-50"
            title="Refresh submissions from Supabase"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${isRefreshing ? 'animate-spin text-brand-400' : ''}`} />
            <span>{isRefreshing ? 'Refreshing...' : 'Refresh'}</span>
          </button>

          <span className="text-xs font-mono text-brand-400 px-3 py-1.5 rounded-xl bg-brand-950/50 border border-brand-500/30">
            {pendingCount} Pending
          </span>
        </div>
      </div>

      {/* Filter Tabs */}
      <div className="flex items-center gap-2 border-b border-slate-800 pb-3 overflow-x-auto text-xs">
        <button
          type="button"
          onClick={() => setFilter('pending')}
          className={`px-3.5 py-1.5 rounded-xl font-medium transition-all flex items-center gap-2 cursor-pointer ${
            filter === 'pending'
              ? 'bg-amber-500/20 text-amber-300 border border-amber-500/40 shadow-sm'
              : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800/60'
          }`}
        >
          <span>Pending Review</span>
          <span className={`px-1.5 py-0.2 rounded-full text-[10px] font-mono ${
            filter === 'pending' ? 'bg-amber-400/30 text-amber-200' : 'bg-slate-800 text-slate-400'
          }`}>
            {pendingCount}
          </span>
        </button>

        <button
          type="button"
          onClick={() => setFilter('all')}
          className={`px-3.5 py-1.5 rounded-xl font-medium transition-all flex items-center gap-2 cursor-pointer ${
            filter === 'all'
              ? 'bg-brand-600/20 text-brand-300 border border-brand-500/40 shadow-sm'
              : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800/60'
          }`}
        >
          <span>All Submissions</span>
          <span className={`px-1.5 py-0.2 rounded-full text-[10px] font-mono ${
            filter === 'all' ? 'bg-brand-400/30 text-brand-200' : 'bg-slate-800 text-slate-400'
          }`}>
            {submissions.length}
          </span>
        </button>

        <button
          type="button"
          onClick={() => setFilter('approved')}
          className={`px-3.5 py-1.5 rounded-xl font-medium transition-all flex items-center gap-2 cursor-pointer ${
            filter === 'approved'
              ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40 shadow-sm'
              : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800/60'
          }`}
        >
          <span>Approved</span>
          <span className={`px-1.5 py-0.2 rounded-full text-[10px] font-mono ${
            filter === 'approved' ? 'bg-emerald-400/30 text-emerald-200' : 'bg-slate-800 text-slate-400'
          }`}>
            {approvedCount}
          </span>
        </button>

        <button
          type="button"
          onClick={() => setFilter('rejected')}
          className={`px-3.5 py-1.5 rounded-xl font-medium transition-all flex items-center gap-2 cursor-pointer ${
            filter === 'rejected'
              ? 'bg-rose-500/20 text-rose-300 border border-rose-500/40 shadow-sm'
              : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800/60'
          }`}
        >
          <span>Rejected</span>
          <span className={`px-1.5 py-0.2 rounded-full text-[10px] font-mono ${
            filter === 'rejected' ? 'bg-rose-400/30 text-rose-200' : 'bg-slate-800 text-slate-400'
          }`}>
            {rejectedCount}
          </span>
        </button>
      </div>

      {/* Submissions List */}
      {loading && submissions.length === 0 ? (
        <div className="py-16 text-center space-y-3 bg-slate-900/40 rounded-2xl border border-slate-800">
          <RefreshCw className="w-7 h-7 text-brand-400 animate-spin mx-auto" />
          <p className="text-xs text-slate-400 font-mono">Loading live submissions from Supabase...</p>
        </div>
      ) : filteredSubmissions.length === 0 ? (
        <div className="py-16 text-center space-y-3 bg-slate-900/30 rounded-2xl border border-dashed border-slate-800">
          <div className="w-12 h-12 rounded-2xl bg-slate-800/80 border border-slate-700 flex items-center justify-center text-slate-400 mx-auto">
            <Inbox className="w-6 h-6" />
          </div>
          <h3 className="text-sm font-semibold text-slate-200">No submissions found</h3>
          <p className="text-xs text-slate-400 max-w-sm mx-auto">
            {filter === 'pending'
              ? 'All caught up! There are no pending submissions awaiting review right now.'
              : `No submissions with status "${filter}".`}
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {filteredSubmissions.map((sub) => {
            const hasCompany = Boolean(sub.submission_data?.current_company?.trim());
            const isResolved = Boolean(
              sub.submission_data?.current_company_id ||
              (hasCompany && organizationService.findCanonicalOrganization(sub.submission_data.current_company!))
            );
            const hasUnresolvedRef = hasCompany && !isResolved;
            const batchDisplayName = (sub as any).batch_name || batchService.getBatchByCode(sub.batch_code)?.name || sub.batch_code;
            const relativeTime = formatRelativeTime(sub.created_at || (sub as any).submitted_at);

            return (
              <div
                key={sub.id}
                className="p-5 sm:p-6 rounded-2xl bg-[#0F0F11]/90 border border-slate-800/90 space-y-3 relative hover:border-slate-700 transition-all shadow-md"
              >
                {/* Header row */}
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 border-b border-slate-800/80 pb-3.5">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="font-bold text-white text-base tracking-tight">{sub.submitter_name}</span>
                    {batchDisplayName && (
                      <span className="text-slate-300 text-xs px-2 py-0.5 rounded-md bg-slate-800/90 border border-slate-700/80 font-medium">
                        {batchDisplayName}
                      </span>
                    )}
                    {sub.student_id && (
                      <span className="text-[11px] font-mono text-brand-400 px-2 py-0.5 rounded-md bg-brand-950/60 border border-brand-500/30">
                        Roll: {sub.student_id}
                      </span>
                    )}
                    {sub.source_type && (
                      <span className="text-[10px] font-mono text-slate-400 px-2 py-0.5 rounded bg-slate-800/50">
                        {sub.source_type.replace(/_/g, ' ')}
                      </span>
                    )}
                    {hasUnresolvedRef && (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-medium bg-amber-500/15 text-amber-300 border border-amber-500/30">
                        <span>New Company Request</span>
                      </span>
                    )}
                  </div>

                  <div className="flex items-center gap-2">
                    {relativeTime && (
                      <span className="text-[11px] font-mono text-slate-400 flex items-center gap-1">
                        <Clock className="w-3 h-3" />
                        <span>{relativeTime}</span>
                      </span>
                    )}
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
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs pt-1">
                  <div className="space-y-1">
                    <span className="text-slate-400 block text-[11px] font-medium">Contact & Identification</span>
                    <div className="flex items-center gap-2 text-slate-200 font-mono">
                      <Mail className="w-3.5 h-3.5 text-slate-400" />
                      <span>{sub.submitter_email || 'No email provided'}</span>
                    </div>
                    {(sub.submitter_phone || sub.normalized_phone) && (
                      <div className="flex items-center gap-2 text-slate-300 font-mono">
                        <Phone className="w-3.5 h-3.5 text-slate-400" />
                        <span>{sub.normalized_phone || sub.submitter_phone}</span>
                      </div>
                    )}
                  </div>

                  <div className="space-y-1">
                    <span className="text-slate-400 block text-[11px] font-medium">Location</span>
                    <div className="flex items-center gap-2 text-slate-200">
                      <MapPin className="w-3.5 h-3.5 text-slate-400 flex-shrink-0" />
                      <span>
                        {[sub.submission_data?.upazila, sub.submission_data?.district, sub.submission_data?.division]
                          .filter(Boolean).join(', ') || 'Not provided'}
                      </span>
                    </div>
                  </div>
                </div>

                {sub.submission_data?.headline && (
                  <p className="text-xs text-slate-200">{sub.submission_data.headline}</p>
                )}

                <div className="space-y-1.5 text-xs">
                  <span className="text-slate-400 block text-[11px] font-medium">
                    Career history ({sub.submission_data?.employment?.length || 0})
                  </span>
                  {(sub.submission_data?.employment?.length || 0) === 0 ? (
                    <p className="text-slate-500 italic">No roles added.</p>
                  ) : (
                    <ul className="space-y-1">
                      {sub.submission_data.employment!.map((role, index) => (
                        <li key={index} className="flex items-start gap-1.5">
                          <Building2 className="w-3.5 h-3.5 text-brand-400 flex-shrink-0 mt-0.5" />
                          <span className="min-w-0">
                            <span className="text-slate-100 font-semibold">{role.job_title || 'Untitled role'}</span>
                            <span className="text-slate-400"> at {role.organization_name || 'no company'}</span>
                            {(role.start_year || role.is_current) && (
                              <span className="text-slate-500">
                                {' '}· {role.start_year || '?'}–{role.is_current ? 'Present' : role.end_year || '?'}
                              </span>
                            )}
                          </span>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>

                {sub.submission_data?.bio && (
                  <p className="text-xs text-slate-300 italic bg-slate-950/60 p-3 rounded-xl border border-slate-800/80">
                    "{sub.submission_data.bio}"
                  </p>
                )}

                {sub.reviewer_notes && (
                  <div className="text-[11px] text-brand-300 font-mono bg-brand-950/30 p-2.5 rounded-xl border border-brand-500/20">
                    Reviewer Note: {sub.reviewer_notes}
                  </div>
                )}

                {/* Action Bar */}
                <div className="pt-2 flex flex-wrap items-center justify-end gap-2 border-t border-slate-800/60">
                  <button
                    type="button"
                    onClick={() => handleOpenDetails(sub)}
                    className="px-3.5 py-1.5 rounded-xl bg-brand-600/20 hover:bg-brand-600/30 text-brand-300 border border-brand-500/30 text-xs font-semibold flex items-center gap-1.5 cursor-pointer transition-colors"
                  >
                    <Edit3 className="w-3.5 h-3.5" />
                    <span>Review & Edit</span>
                  </button>

                  {sub.status === 'pending' && (
                    <>
                      <button
                        type="button"
                        onClick={() => void handleAction(sub.id, 'rejected')}
                        className="px-3.5 py-1.5 rounded-xl bg-rose-600/20 hover:bg-rose-600/30 text-rose-300 border border-rose-500/30 text-xs font-semibold cursor-pointer transition-colors"
                      >
                        Reject
                      </button>
                      <button
                        type="button"
                        onClick={() => void handleAction(sub.id, 'approved')}
                        className="px-4 py-1.5 rounded-xl text-white text-xs font-bold shadow-md transition-all cursor-pointer bg-emerald-600 hover:bg-emerald-500 shadow-emerald-600/20 active:scale-95 flex items-center gap-1.5"
                      >
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        <span>Quick Approve & Publish</span>
                      </button>
                    </>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      <SubmissionReviewModal
        target={selectedSubmission ? {
          submissionId: selectedSubmission.id,
          profileId: selectedSubmission.profile_id || null,
          status: selectedSubmission.status,
          personName: selectedSubmission.submitter_name,
          submittedAt: selectedSubmission.created_at || (selectedSubmission as any).submitted_at,
        } : null}
        onClose={() => setSelectedSubmission(null)}
        onDone={(msg) => {
          setFeedback(msg);
          void profileService.syncFromSupabase({ force: true });
          void loadLiveSubmissions();
        }}
      />
    </div>
  );
};
