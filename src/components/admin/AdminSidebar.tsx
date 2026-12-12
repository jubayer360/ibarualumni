import React, { useEffect, useState } from 'react';
import {
  LayoutDashboard,
  Users,
  Building2,
  GraduationCap,
  FileText,
  LogOut,
  ArrowLeft,
  Database,
  ClipboardList,
  Upload,
  Layers,
  ShieldCheck,
  KeyRound,
  Mail,
  BarChart3,
  X
} from 'lucide-react';
import ruLogo from '../../rulogo.png';
import { adminProfileService } from '../../services/admin-profile-service';
import { getSupabase } from '../../lib/supabase';

export type AdminTab = 'dashboard' | 'analytics' | 'people' | 'companies' | 'catalog' | 'batches' | 'submissions' | 'roster' | 'activities' | 'database' | 'ai' | 'email' | 'admins';

interface AdminSidebarProps {
  currentTab: AdminTab;
  /** Sections this admin may open; the rest are hidden. */
  allowedTabs: AdminTab[];
  onSelectTab: (tab: AdminTab) => void;
  onLogout: () => void;
  onBackToPublic: () => void;
  isCompact?: boolean;
  isOpen?: boolean;
  onClose?: () => void;
}

export const AdminSidebar: React.FC<AdminSidebarProps> = ({
  currentTab,
  allowedTabs,
  onSelectTab,
  onLogout,
  onBackToPublic,
  isCompact = false,
  isOpen = true,
  onClose,
}) => {
  const [submissionCount, setSubmissionCount] = useState(0);
  const [companyAlertCount, setCompanyAlertCount] = useState(0);
  // Custom job title requests are not tracked in the database yet.
  const roleAlertCount = 0;

  const showSubmissionCount = allowedTabs.includes('submissions');
  const showCompanyCount = allowedTabs.includes('companies');

  useEffect(() => {
    if (!showSubmissionCount && !showCompanyCount) return;
    const refreshCounts = () => {
      // Load pending submissions count
      if (showSubmissionCount) {
        adminProfileService.pendingUpdates()
          .then((rows) => setSubmissionCount(rows.length))
          .catch(() => {/* silent */});
      }

      // Load custom company requests count
      if (showCompanyCount) {
        adminProfileService.companyRequests()
          .then((requests) => setCompanyAlertCount(requests.length))
          .catch(() => {/* silent */});
      }
    };

    refreshCounts();

    const client = getSupabase();
    let channel: any = null;
    if (client) {
      channel = client
        .channel('admin-sidebar-counts-live')
        .on(
          'postgres_changes',
          { event: '*', schema: 'public', table: 'submissions' },
          () => refreshCounts()
        )
        .subscribe();
    }

    const interval = setInterval(refreshCounts, 5000);

    const onVisible = () => {
      if (document.visibilityState === 'visible') refreshCounts();
    };
    window.addEventListener('visibilitychange', onVisible);

    return () => {
      if (channel && client) client.removeChannel(channel);
      clearInterval(interval);
      window.removeEventListener('visibilitychange', onVisible);
    };
  }, [showSubmissionCount, showCompanyCount]);

  const navItems: Array<{
    id: AdminTab;
    label: string;
    icon: React.ElementType;
    badge?: number;
    badgeTone?: string;
  }> = [
    { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
    { id: 'analytics', label: 'Analytics', icon: BarChart3 },
    { id: 'people', label: 'People', icon: Users },
    {
      id: 'companies',
      label: 'Companies',
      icon: Building2,
      badge: companyAlertCount > 0 ? companyAlertCount : undefined,
      badgeTone: 'bg-amber-500 text-white',
    },
    {
      id: 'catalog',
      label: 'Sectors & Roles',
      icon: Layers,
      badge: roleAlertCount > 0 ? roleAlertCount : undefined,
      badgeTone: 'bg-violet-500 text-white',
    },
    { id: 'batches', label: 'Batches', icon: GraduationCap },
    {
      id: 'submissions',
      label: 'Submissions',
      icon: ClipboardList,
      badge: submissionCount > 0 ? submissionCount : undefined,
      badgeTone: 'bg-brand-500 text-white',
    },
    { id: 'roster', label: 'Student IDs', icon: Upload },
    { id: 'activities', label: 'Activities', icon: FileText },
    { id: 'database', label: 'Database & Supabase', icon: Database },
    { id: 'ai', label: 'CV checker AI key', icon: KeyRound },
    { id: 'email', label: 'Email sending', icon: Mail },
    { id: 'admins', label: 'Admins', icon: ShieldCheck },
  ];
  const visibleItems = navItems.filter((item) => allowedTabs.includes(item.id));

  const asideClass = isCompact
    ? `fixed inset-y-0 left-0 z-50 w-64 bg-[#0A0A0B] border-r border-slate-800/80 flex flex-col justify-between p-5 h-full transition-transform duration-200 ease-out overflow-y-auto ${
        isOpen ? 'translate-x-0 shadow-2xl' : '-translate-x-full pointer-events-none'
      }`
    : `relative w-64 bg-[#0A0A0B]/95 border-r border-slate-800/80 flex flex-col justify-between p-5 h-full overflow-y-auto flex-shrink-0 z-30 transition-all duration-200 ${
        isOpen ? 'block' : 'hidden'
      }`;

  return (
    <aside className={asideClass} aria-hidden={isCompact && !isOpen}>
      <div>
        {/* Institutional Brand */}
        <div className="flex items-start justify-between gap-2 mb-8">
          <div
            onClick={onBackToPublic}
            className="flex items-center gap-3 cursor-pointer group pl-1 select-none min-w-0"
            title="Return to IBA RU Network"
          >
            <div className="w-8 h-8 rounded-lg flex items-center justify-center transition-transform group-hover:scale-105 flex-shrink-0">
              <img 
                src={ruLogo} 
                alt="RU Logo" 
                className="w-8 h-8 object-contain" 
              />
            </div>
            <div className="min-w-0">
              <div className="font-extrabold text-white tracking-wider text-sm leading-tight">
                IBA RU
              </div>
              <p className="text-[9px] text-slate-400 font-mono tracking-[0.2em] uppercase font-semibold">
                Network
              </p>
            </div>
          </div>
          {isCompact && onClose && (
            <button
              type="button"
              onClick={onClose}
              aria-label="Close menu"
              className="shrink-0 inline-flex items-center justify-center w-8 h-8 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800/80 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>

        {/* Navigation Items */}
        <nav className="space-y-1.5">
          {visibleItems.map((item) => {
            const Icon = item.icon;
            const isActive = currentTab === item.id;

            return (
              <button
                key={item.id}
                onClick={() => onSelectTab(item.id)}
                className={`w-full flex items-center justify-between gap-3 px-4 py-3 rounded-xl text-xs font-semibold transition-all cursor-pointer ${
                  isActive
                    ? 'bg-[#157F4A] text-white shadow-lg shadow-brand-600/25'
                    : 'text-slate-400 hover:text-white hover:bg-slate-900/60'
                }`}
              >
                <span className="flex items-center gap-3 min-w-0">
                  <Icon className={`w-4 h-4 stroke-[2] flex-shrink-0 ${isActive ? 'text-white' : 'text-slate-400'}`} />
                  <span className="truncate">{item.label}</span>
                </span>
                {item.badge !== undefined && item.badge > 0 && (
                  <span
                    className={`flex-shrink-0 min-w-[18px] h-[18px] rounded-full text-[10px] font-bold flex items-center justify-center px-1 ${
                      isActive ? 'bg-white/20 text-white' : item.badgeTone || 'bg-brand-500 text-white'
                    }`}
                  >
                    {item.badge > 99 ? '99+' : item.badge}
                  </span>
                )}
              </button>
            );
          })}
        </nav>
      </div>

      {/* Bottom Actions: Log out & Return */}
      <div className="space-y-2 pt-6 border-t border-slate-800/80">
        <button
          onClick={() => {
            onClose?.();
            onBackToPublic();
          }}
          className="w-full flex items-center gap-3 px-4 py-2.5 rounded-xl text-xs font-medium text-slate-400 hover:text-white hover:bg-slate-900/60 transition-colors cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Public Directory</span>
        </button>

        <button
          onClick={() => {
            onClose?.();
            onLogout();
          }}
          className="w-full flex items-center gap-3 px-4 py-2.5 rounded-xl text-xs font-medium text-slate-400 hover:text-red-300 hover:bg-red-500/10 transition-colors cursor-pointer group"
        >
          <LogOut className="w-4 h-4 group-hover:-translate-x-0.5 transition-transform" />
          <span>Log out</span>
        </button>
      </div>
    </aside>
  );
};
