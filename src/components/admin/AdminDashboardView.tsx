import React, { useState, useMemo } from 'react';
import { AdminStats } from './AdminStats';
import { PendingUpdatesTable } from './PendingUpdatesTable';
import { ReviewUpdatePanel } from './ReviewUpdatePanel';
import { profileUpdateService, ProfileUpdateRecord } from '../../services/profile-update-service';
import { profileService } from '../../services/profile-service';
import { organizationService } from '../../services/organization-service';
import { CheckCircle2, AlertCircle } from 'lucide-react';

interface AdminDashboardViewProps {
  onViewAllUpdates?: () => void;
}

export const AdminDashboardView: React.FC<AdminDashboardViewProps> = ({
  onViewAllUpdates
}) => {
  const [updates, setUpdates] = useState<ProfileUpdateRecord[]>(() => 
    profileUpdateService.getPendingUpdates()
  );
  
  // Default to the first pending update (Md. Rahman) matching reference screenshot
  const [selectedUpdate, setSelectedUpdate] = useState<ProfileUpdateRecord | null>(() => {
    const pending = profileUpdateService.getPendingUpdates();
    return pending.length > 0 ? pending[0] : null;
  });

  const [notification, setNotification] = useState<{ type: 'success' | 'error'; message: string } | null>(null);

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
  }, [updates.length]);

  const handleApprove = (id: string, notes: string) => {
    const res = profileUpdateService.approveUpdate(id, notes);
    if (res.success) {
      setNotification({ type: 'success', message: res.message });
      refreshUpdates(id);
    }
  };

  const handleRequestChanges = (id: string, notes: string) => {
    const res = profileUpdateService.requestChanges(id, notes);
    if (res.success) {
      setNotification({ type: 'success', message: res.message });
      refreshUpdates(id);
    }
  };

  const handleReject = (id: string, notes: string) => {
    const res = profileUpdateService.rejectUpdate(id, notes);
    if (res.success) {
      setNotification({ type: 'success', message: res.message });
      refreshUpdates(id);
    }
  };

  const refreshUpdates = (processedId: string) => {
    const remaining = profileUpdateService.getPendingUpdates();
    setUpdates(remaining);
    
    // Select next pending item if available
    const next = remaining.find(u => u.id !== processedId) || (remaining.length > 0 ? remaining[0] : null);
    setSelectedUpdate(next);

    setTimeout(() => {
      setNotification(null);
    }, 4000);
  };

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

      {/* 1. Summary Cards Strip (4 Metrics) */}
      <AdminStats
        totalPeople={metrics.totalPeople}
        verifiedCount={metrics.verifiedCount}
        pendingReviewCount={metrics.pendingCount}
        companiesCount={metrics.companiesCount}
      />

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
