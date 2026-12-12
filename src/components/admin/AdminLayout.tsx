import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { adminAuthService, AdminArea, AdminUser, canAccess } from '../../services/admin-auth-service';
import { AdminLoginView } from './AdminLoginView';
import { AdminSidebar, AdminTab } from './AdminSidebar';
import { AdminHeader } from './AdminHeader';
import { AdminDashboardView } from './AdminDashboardView';
import { AdminPeopleView } from './AdminPeopleView';
import { AdminCompaniesView } from './AdminCompaniesView';
import { AdminCatalogView } from './AdminCatalogView';
import { AdminBatchesView } from './AdminBatchesView';
import { AdminActivitiesView } from './AdminActivitiesView';
import { AdminSupabaseView } from './AdminSupabaseView';
import { SubmissionsQueue } from './SubmissionsQueue';
import { SeedStagingManager } from './SeedStagingManager';
import { AdminAccountsView } from './AdminAccountsView';
import { AdminAiSettingsView } from './AdminAiSettingsView';
import { AdminEmailSendingView } from './AdminEmailSendingView';
import { AdminAnalyticsView } from './AdminAnalyticsView';
import { MarketBackdrop } from '../shared/MarketBackdrop';

/** Below this width the sidebar becomes an overlay and closes after a nav click. */
const SIDEBAR_COMPACT_MAX_PX = 1023;

/** Sidebar order. 'admins' is open to every admin, not a section that is given out. */
const TAB_ORDER: AdminTab[] = ['dashboard', 'analytics', 'people', 'companies', 'catalog', 'batches', 'submissions', 'roster', 'activities', 'database', 'ai', 'email', 'admins'];

function allowedTabsFor(user: AdminUser | null, area: AdminArea): AdminTab[] {
  if (!user) return [];
  return TAB_ORDER.filter((tab) =>
    // Every admin may add admins (with at most their own sections) in their own panel.
    tab === 'admins'
      ? (area === 'super') === (user.role === 'super_admin')
      : tab === 'email'
        ? area === 'super' && user.role === 'super_admin'
        : canAccess(user, tab)
  );
}

interface AdminLayoutProps {
  /** 'super' is /superadmin; 'admin' is /admin for admins the Super Admin created. */
  area?: AdminArea;
  onBackToPublic: () => void;
}

export const AdminLayout: React.FC<AdminLayoutProps> = ({ area = 'super', onBackToPublic }) => {
  // Set before any session check, so the login and verify calls know which panel this is.
  useState(() => adminAuthService.setArea(area));
  const [user, setUser] = useState<AdminUser | null>(() => {
    const stored = adminAuthService.getCurrentUser();
    // Each panel opens only for its own accounts: the Super Admin at /superadmin, admins at /admin.
    if (!stored) return null;
    return (area === 'super') === (stored.role === 'super_admin') ? stored : null;
  });
  const isAuthenticated = user !== null;
  const allowedTabs = useMemo(() => allowedTabsFor(user, area), [user, area]);
  const [activeTab, setActiveTab] = useState<AdminTab>('dashboard');
  const [companyToAdd, setCompanyToAdd] = useState('');
  const [isCompact, setIsCompact] = useState(() =>
    typeof window !== 'undefined' ? window.innerWidth <= SIDEBAR_COMPACT_MAX_PX : false
  );
  const [sidebarOpen, setSidebarOpen] = useState(() =>
    typeof window !== 'undefined' ? window.innerWidth > SIDEBAR_COMPACT_MAX_PX : true
  );

  useEffect(() => {
    let cancelled = false;
    void adminAuthService.verifySession().then((ok) => {
      if (!cancelled) setUser(ok ? adminAuthService.getCurrentUser() : null);
    });
    return () => {
      cancelled = true;
    };
  }, []);

  // Land on the first section this admin may open.
  useEffect(() => {
    if (allowedTabs.length > 0 && !allowedTabs.includes(activeTab)) setActiveTab(allowedTabs[0]);
  }, [allowedTabs, activeTab]);

  useEffect(() => {
    const media = window.matchMedia(`(max-width: ${SIDEBAR_COMPACT_MAX_PX}px)`);
    const apply = () => {
      const compact = media.matches;
      setIsCompact(compact);
      setSidebarOpen(!compact);
    };
    apply();
    media.addEventListener('change', apply);
    return () => media.removeEventListener('change', apply);
  }, []);

  const handleLogout = () => {
    adminAuthService.logout();
    setUser(null);
  };

  const handleSelectTab = useCallback((tab: AdminTab) => {
    if (!allowedTabs.includes(tab)) return;
    setActiveTab(tab);
    if (isCompact) setSidebarOpen(false);
  }, [isCompact, allowedTabs]);

  // If not logged in, show dedicated Admin Login screen
  if (!isAuthenticated) {
    return (
      <AdminLoginView
        area={area}
        onLoginSuccess={() => setUser(adminAuthService.getCurrentUser())}
        onBackToPublic={onBackToPublic}
      />
    );
  }

  const canOpen = (tab: AdminTab) => allowedTabs.includes(tab);

  const getTabTitles = (tab: AdminTab) => {
    switch (tab) {
      case 'dashboard':
        return {
          title: 'Dashboard',
          subtitle: 'Review and manage alumni data.'
        };
      case 'analytics':
        return {
          title: 'Analytics',
          subtitle: 'How members use the portal: logins, tools and batches. Counts only.'
        };
      case 'people':
        return {
          title: 'People',
          subtitle: 'Institutional directory members and verified graduates.'
        };
      case 'companies':
        return {
          title: 'Companies',
          subtitle: 'Corporate partners and employer organizations.'
        };
      case 'catalog':
        return {
          title: 'Sectors & Roles',
          subtitle: 'Add or edit the sectors companies belong to, and the roles alumni hold.'
        };
      case 'batches':
        return {
          title: 'Batches',
          subtitle: 'Edit cohorts and add student IDs. Students fill in their own details at sign-up.'
        };
      case 'submissions':
        return {
          title: 'Submissions',
          subtitle: 'Review pending alumni submissions, resolve companies, and approve or delete them.'
        };
      case 'roster':
        return {
          title: 'Student IDs',
          subtitle: 'Add student IDs only. Names and contact details are collected at sign-up.'
        };
      case 'activities':
        return {
          title: 'Activities',
          subtitle: 'Every database write, rejection, and signup.'
        };
      case 'database':
        return {
          title: 'Database & Supabase',
          subtitle: 'Live connection diagnostics and table health for the Supabase database.'
        };
      case 'ai':
        return {
          title: 'CV checker AI key',
          subtitle: 'The Gemini API key and model the CV checker uses for its AI review.'
        };
      case 'email':
        return {
          title: 'Email sending',
          subtitle: 'Which accounts send the site\'s emails, with backups that take over when one hits its limit.'
        };
      case 'admins':
        return {
          title: 'Admins',
          subtitle: 'Create admin logins and choose which sections each one can open.'
        };
      default:
        return {
          title: 'Dashboard',
          subtitle: 'Review and manage alumni data.'
        };
    }
  };

  const { title, subtitle } = getTabTitles(activeTab);

  return (
    <div className="fixed inset-0 bg-[#0A0A0B] text-slate-100 flex selection:bg-brand-600 selection:text-white overflow-hidden">
      {/* Planetary Orbitals Background matching reference image */}
      <MarketBackdrop />

      {isCompact && sidebarOpen && (
        <button
          type="button"
          aria-label="Close menu"
          onClick={() => setSidebarOpen(false)}
          className="fixed inset-0 z-40 bg-black/55 backdrop-blur-[1px] cursor-pointer border-0"
        />
      )}

      {/* Left Dedicated Admin Sidebar */}
      <AdminSidebar
        currentTab={activeTab}
        allowedTabs={allowedTabs}
        onSelectTab={handleSelectTab}
        onLogout={handleLogout}
        onBackToPublic={onBackToPublic}
        isCompact={isCompact}
        isOpen={sidebarOpen}
        onClose={() => setSidebarOpen(false)}
      />

      {/* Main Admin Workspace */}
      <div className="flex-1 flex flex-col h-full relative z-10 overflow-y-auto min-w-0">
        {/* Sticky Admin Header */}
        <header className="sticky top-0 z-30 bg-[#0A0A0B]/95 backdrop-blur-md border-b border-slate-800/80">
          <div className="max-w-[1520px] w-full mx-auto px-5 sm:px-8 py-4 sm:py-5">
            <AdminHeader
              title={title}
              subtitle={subtitle}
              onLogout={handleLogout}
              onBackToPublic={onBackToPublic}
              onNavigateToDatabase={canOpen('database') ? () => handleSelectTab('database') : undefined}
              showMenuButton={true}
              onOpenMenu={() => setSidebarOpen((prev) => !prev)}
            />
          </div>
        </header>

        <div className="max-w-[1520px] w-full mx-auto px-5 sm:px-8 py-6 sm:py-8 flex-1 flex flex-col">
          {/* Active Tab Screen */}
          <main className="flex-1">
            {!allowedTabs.includes(activeTab) && (
              <p className="text-sm text-slate-400">Nothing to show here yet.</p>
            )}
            {allowedTabs.includes(activeTab) && activeTab === 'dashboard' && (
              <AdminDashboardView
                onViewAllUpdates={() => handleSelectTab('submissions')}
                onNavigateToDatabase={() => handleSelectTab('database')}
                onNavigateToCompanies={(companyName) => {
                  setCompanyToAdd(companyName || '');
                  handleSelectTab('companies');
                }}
                onNavigateToRoles={() => handleSelectTab('catalog')}
              />
            )}
            {canOpen('analytics') && activeTab === 'analytics' && <AdminAnalyticsView />}
            {canOpen('people') && activeTab === 'people' && <AdminPeopleView />}
            {canOpen('companies') && activeTab === 'companies' && (
              <AdminCompaniesView
                initialAddName={companyToAdd}
                onInitialAddHandled={() => setCompanyToAdd('')}
              />
            )}
            {canOpen('catalog') && activeTab === 'catalog' && <AdminCatalogView />}
            {canOpen('batches') && activeTab === 'batches' && <AdminBatchesView />}
            {canOpen('submissions') && activeTab === 'submissions' && <SubmissionsQueue />}
            {canOpen('roster') && activeTab === 'roster' && <SeedStagingManager />}
            {canOpen('activities') && activeTab === 'activities' && <AdminActivitiesView />}
            {canOpen('database') && activeTab === 'database' && <AdminSupabaseView />}
            {canOpen('ai') && activeTab === 'ai' && <AdminAiSettingsView />}
            {canOpen('email') && activeTab === 'email' && <AdminEmailSendingView />}
            {canOpen('admins') && activeTab === 'admins' && <AdminAccountsView />}
          </main>
        </div>
      </div>
    </div>
  );
};
