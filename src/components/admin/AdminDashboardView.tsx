import React, { useEffect, useState, useMemo } from 'react';
import { AdminStats } from './AdminStats';
import { PendingUpdatesTable } from './PendingUpdatesTable';
import { CompanyRequestsPanel } from './CompanyRequestsPanel';
import { ReviewUpdatePanel } from './ReviewUpdatePanel';
import { ProfileUpdateRecord } from '../../services/profile-update-service';
import { adminProfileService } from '../../services/admin-profile-service';
import { profileService } from '../../services/profile-service';
import { organizationService } from '../../services/organization-service';
import { supabaseDataService } from '../../services/supabase-data-service';
import { SupabaseHealthReport } from '../../lib/supabase';
import { CheckCircle2, Database, ArrowRight } from 'lucide-react';
import { useLiveRecords } from '../../hooks/useLiveRecords';

interface AdminDashboardViewProps {
  onViewAllUpdates?: () => void;
  onNavigateToDatabase?: () => void;
  onNavigateToCompanies?: () => void;
  onNavigateToRoles?: () => void;
}

function toPendingUpdate(row: Record<string, unknown>): ProfileUpdateRecord {
  const source = String(row.source_type || '');
  const submitted = String(row.submitted_at || '');
  const when = submitted ? new Date(submitted) : null;
  return {
    id: String(row.id),
    person_id: String(row.profile_id || ''),
    person_name: String(row.person_name || 'Unnamed'),
    person_avatar: '',
    person_batch: String(row.batch_name || '—'),
    person_batch_code: '',
    update_type: source === 'alumni_self_submission' ? 'Alumni submission' : 'New profile',
    submitted_at: submitted,
    display_date: when && !Number.isNaN(when.getTime()) ? when.toLocaleString() : '—',
    status: 'pending',
    current_version: typeof row.current_version === 'number' ? row.current_version : 1,
    current: { company: '', designation: '', industry: '', location: '' },
    updated: {
      company: '',
      designation: String(row.headline || row.submission_type || 'New profile'),
      industry: '',
      location: '',
    },
  };
}

function databaseHubNeedsAction(report: SupabaseHealthReport): boolean {
  return (
    report.overallStatus !== 'connected' ||
    report.hasMissingTables ||
    report.hasPermissionIssues ||
    report.tables.some((table) => table.status === 'error')
  );
}

function hubActionDetail(report: SupabaseHealthReport | null): string {
  if (!report) {
    return 'The connection check failed. Open the Database Hub and test the connection again.';
  }
  if (report.overallStatus === 'missing_config') {
    return 'Supabase is not configured. Open the Database Hub to review the project URL and key.';
  }
  if (report.overallStatus === 'error') {
    return 'The Supabase connection failed. Open the Database Hub to see the error.';
  }
  if (report.hasMissingTables) {
    return 'One or more tables are missing. Apply the migrations, then recheck from the Database Hub.';
  }
  if (report.hasPermissionIssues) {
    return 'Row Level Security is hiding one or more tables from this session. Open the Database Hub for details.';
  }
  return 'One or more tables failed their health check. Open the Database Hub for details.';
}

export const AdminDashboardView: React.FC<AdminDashboardViewProps> = ({
  onViewAllUpdates,
  onNavigateToDatabase,
  onNavigateToCompanies,
  onNavigateToRoles,
}) => {
  const [updates, setUpdates] = useState<ProfileUpdateRecord[]>([]);
  const [updatesError, setUpdatesError] = useState('');
  const [selectedUpdate, setSelectedUpdate] = useState<ProfileUpdateRecord | null>(null);

  const loadPending = () => {
    adminProfileService.pendingUpdates()
      .then((rows) => {
        const mapped = rows.map(toPendingUpdate);
        setUpdates(mapped);
        setUpdatesError('');
        setSelectedUpdate((current) => current && mapped.some((item) => item.id === current.id) ? current : null);
      })
      .catch((err: Error) => setUpdatesError(err.message));
  };

  useEffect(() => {
    loadPending();
  }, []);

  const [notification, setNotification] = useState<{ type: 'success' | 'error'; message: string } | null>(null);
  const [hubReport, setHubReport] = useState<SupabaseHealthReport | null>(null);
  const [hubCheck, setHubCheck] = useState<'checking' | 'ready' | 'failed'>('checking');
  const liveTick = useLiveRecords();

  useEffect(() => {
    let cancelled = false;

    supabaseDataService.runDiagnostics()
      .then((report) => {
        if (cancelled) return;
        setHubReport(report);
        setHubCheck('ready');
      })
      .catch(() => {
        if (cancelled) return;
        setHubCheck('failed');
      });

    return () => {
      cancelled = true;
    };
  }, []);

  const hubStatus = useMemo(() => {
    if (hubCheck === 'checking') {
      return {
        label: 'Checking',
        tone: 'bg-slate-500/20 text-slate-300 border-slate-500/30',
        detail: 'Checking the Supabase connection and table access.',
      };
    }

    const needsAction = hubCheck === 'failed' || !hubReport || databaseHubNeedsAction(hubReport);
    if (needsAction) {
      return {
        label: 'Action Available',
        tone: 'bg-amber-500/20 text-amber-300 border-amber-500/30',
        detail: hubActionDetail(hubReport),
      };
    }

    return {
      label: 'Connected',
      tone: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30',
      detail: 'Supabase is reachable and the directory tables are visible. Company changes upload as soon as you save them.',
    };
  }, [hubCheck, hubReport]);

  // Dynamic Metrics derived from data model
  const metrics = useMemo(() => {
    const allProfiles = profileService.getAllProfiles();
    const verified = allProfiles.filter(p => p.verification_status === 'verified' || p.verification_status === 'student_id_verified' || p.verification_status === 'admin_verified').length;
    const totalPeople = allProfiles.length;
    const verifiedCount = verified;
    const pendingCount = updates.length;
    const companiesCount = organizationService.getAllOrganizations().length;

    return {
      totalPeople,
      verifiedCount,
      pendingCount,
      companiesCount
    };
  }, [updates.length, liveTick]);

  const decide = async (id: string, action: 'approved' | 'rejected' | 'returned_for_changes', notes: string) => {
    try {
      const emailNote = await adminProfileService.decideSubmission(id, action, notes);
      setNotification({
        type: 'success',
        message: action === 'approved'
          ? `Submission approved and the profile is published. ${emailNote}`
          : action === 'rejected'
            ? 'Submission rejected.'
            : 'Changes requested. The submission stays in review.',
      });
      setSelectedUpdate(null);
      loadPending();
    } catch (err) {
      setNotification({ type: 'error', message: err instanceof Error ? err.message : 'Could not update this submission.' });
    }
    window.setTimeout(() => setNotification(null), 4000);
  };

  const handleApprove = (id: string, notes: string) => { void decide(id, 'approved', notes); };
  const handleRequestChanges = (id: string, notes: string) => { void decide(id, 'returned_for_changes', notes); };
  const handleReject = (id: string, notes: string) => { void decide(id, 'rejected', notes); };

  return (
    <div className="space-y-7 animate-in fade-in duration-200">
      {/* Action Feedback Banner */}
      {notification && (
        <div className={`p-4 rounded-xl flex items-center gap-3 text-xs font-medium animate-in fade-in duration-150 ${
          notification.type === 'success'
            ? 'bg-emerald-500/15 border border-emerald-500/40 text-emerald-300'
            : 'bg-red-500/15 border border-red-500/40 text-red-300'
        }`}>
          <CheckCircle2 className="w-4 h-4 flex-shrink-0" />
          <span>{notification.message}</span>
        </div>
      )}

      {/* Supabase Status Banner */}
      <div className="p-4 rounded-xl bg-gradient-to-r from-blue-950/40 via-indigo-950/30 to-blue-950/40 border border-blue-500/30 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
        <div className="flex items-center gap-3">
          <div className="w-8 h-8 rounded-lg bg-blue-600/20 border border-blue-500/30 flex items-center justify-center flex-shrink-0 text-blue-400">
            <Database className="w-4 h-4" />
          </div>
          <div>
            <div className="font-semibold text-white flex items-center gap-2">
              <span>Supabase Database Hub</span>
              <span className={`px-2 py-0.5 rounded-full text-[10px] font-mono border ${hubStatus.tone}`}>
                {hubStatus.label}
              </span>
            </div>
            <p className="text-slate-400 text-[11px] mt-0.5">
              {hubStatus.detail}
            </p>
          </div>
        </div>

        {onNavigateToDatabase && (
          <button
            onClick={onNavigateToDatabase}
            className="px-3.5 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-500 text-white font-medium flex items-center gap-1.5 transition-all cursor-pointer self-start sm:self-auto text-xs flex-shrink-0 shadow-md shadow-blue-600/20"
          >
            <span>Open Database Hub</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        )}
      </div>

      {/* 1. Summary Cards Strip (4 Metrics) */}
      <AdminStats
        totalPeople={metrics.totalPeople}
        verifiedCount={metrics.verifiedCount}
        pendingReviewCount={metrics.pendingCount}
        companiesCount={metrics.companiesCount}
      />

      <CompanyRequestsPanel
        onGoToCompanies={onNavigateToCompanies}
        onGoToRoles={onNavigateToRoles}
      />

      {updatesError && <p className="text-xs text-rose-300">{updatesError}</p>}

      {/* 2. Pending Updates Table */}
      <PendingUpdatesTable
        updates={updates}
        selectedUpdateId={selectedUpdate?.id}
        onSelectUpdate={(item) => setSelectedUpdate(item)}
        onViewAll={onViewAllUpdates}
      />

      {/* 3. Review Update Workflow Panel */}
      {selectedUpdate && (
        <div id="review-panel" className="scroll-mt-6">
          <ReviewUpdatePanel
            update={selectedUpdate}
            onClose={() => setSelectedUpdate(null)}
            onApprove={handleApprove}
            onRequestChanges={handleRequestChanges}
            onReject={handleReject}
          />
        </div>
      )}
    </div>
  );
};
