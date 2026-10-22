import React, { useState, useEffect, useCallback } from 'react';
import { adminAuthService } from '../../services/admin-auth-service';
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

/** Below this width the sidebar becomes an overlay and closes after a nav click. */
const SIDEBAR_COMPACT_MAX_PX = 1023;

interface AdminLayoutProps {
  onBackToPublic: () => void;
}

export const AdminLayout: React.FC<AdminLayoutProps> = ({ onBackToPublic }) => {
  const [isAuthenticated, setIsAuthenticated] = useState<boolean>(() =>
    adminAuthService.isAuthenticated()
  );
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
      if (!cancelled) setIsAuthenticated(ok);
    });
    return () => {
      cancelled = true;
    };
  }, []);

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
    setIsAuthenticated(false);
  };

  const handleSelectTab = useCallback((tab: AdminTab) => {
    setActiveTab(tab);
    if (isCompact) setSidebarOpen(false);
  }, [isCompact]);

  // If not logged in, show dedicated Admin Login screen
  if (!isAuthenticated) {
    return (
      <AdminLoginView
        onLoginSuccess={() => setIsAuthenticated(true)}
        onBackToPublic={onBackToPublic}
      />
    );
  }

  const getTabTitles = (tab: AdminTab) => {
    switch (tab) {
      case 'dashboard':
        return {
          title: 'Dashboard',
          subtitle: 'Review and manage alumni data.'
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
      default:
        return {
          title: 'Dashboard',
          subtitle: 'Review and manage alumni data.'
        };
    }
  };

  const { title, subtitle } = getTabTitles(activeTab);

  return (
    <div className="fixed inset-0 bg-[#040711] text-slate-100 flex selection:bg-blue-600 selection:text-white overflow-hidden">
      {/* Planetary Orbitals Background matching reference image */}
      <div className="celestial-orbit-left" />
      <div className="celestial-orbit-right" />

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
        <header className="sticky top-0 z-30 bg-[#040711]/95 backdrop-blur-md border-b border-slate-800/80">
          <div className="max-w-[1520px] w-full mx-auto px-5 sm:px-8 py-4 sm:py-5">
            <AdminHeader
              title={title}
              subtitle={subtitle}
              onLogout={handleLogout}
              onBackToPublic={onBackToPublic}
              onNavigateToDatabase={() => handleSelectTab('database')}
              showMenuButton={true}
              onOpenMenu={() => setSidebarOpen((prev) => !prev)}
            />
          </div>
        </header>

        <div className="max-w-[1520px] w-full mx-auto px-5 sm:px-8 py-6 sm:py-8 flex-1 flex flex-col">
          {/* Active Tab Screen */}
          <main className="flex-1">
            {activeTab === 'dashboard' && (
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
            {activeTab === 'people' && <AdminPeopleView />}
            {activeTab === 'companies' && (
              <AdminCompaniesView
                initialAddName={companyToAdd}
                onInitialAddHandled={() => setCompanyToAdd('')}
              />
            )}
            {activeTab === 'catalog' && <AdminCatalogView />}
            {activeTab === 'batches' && <AdminBatchesView />}
            {activeTab === 'submissions' && <SubmissionsQueue />}
            {activeTab === 'roster' && <SeedStagingManager />}
            {activeTab === 'activities' && <AdminActivitiesView />}
            {activeTab === 'database' && <AdminSupabaseView />}
          </main>
        </div>
      </div>
    </div>
  );
};
