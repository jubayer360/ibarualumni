import React, { useState, useEffect } from 'react';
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

interface AdminLayoutProps {
  onBackToPublic: () => void;
}

export const AdminLayout: React.FC<AdminLayoutProps> = ({ onBackToPublic }) => {
  const [isAuthenticated, setIsAuthenticated] = useState<boolean>(() => 
    adminAuthService.isAuthenticated()
  );
  const [activeTab, setActiveTab] = useState<AdminTab>('dashboard');

  useEffect(() => {
    setIsAuthenticated(adminAuthService.isAuthenticated());
  }, []);

  const handleLogout = () => {
    adminAuthService.logout();
    setIsAuthenticated(false);
  };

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
    <div className="min-h-screen bg-[#040711] text-slate-100 flex relative selection:bg-blue-600 selection:text-white overflow-hidden">
      {/* Planetary Orbitals Background matching reference image */}
      <div className="celestial-orbit-left" />
      <div className="celestial-orbit-right" />

      {/* Left Dedicated Admin Sidebar */}
      <AdminSidebar
        currentTab={activeTab}
        onSelectTab={(tab) => setActiveTab(tab)}
        onLogout={handleLogout}
        onBackToPublic={onBackToPublic}
      />

      {/* Main Admin Workspace */}
      <div className="flex-1 flex flex-col min-h-screen relative z-10 overflow-y-auto">
        <div className="max-w-[1520px] w-full mx-auto px-5 sm:px-8 py-6 sm:py-8 flex-1 flex flex-col">
          {/* Top Admin Header */}
          <AdminHeader
            title={title}
            subtitle={subtitle}
            onLogout={handleLogout}
            onBackToPublic={onBackToPublic}
            onNavigateToDatabase={() => setActiveTab('database')}
          />

          {/* Active Tab Screen */}
          <main className="flex-1">
            {activeTab === 'dashboard' && (
              <AdminDashboardView
                onViewAllUpdates={() => setActiveTab('activities')}
                onNavigateToDatabase={() => setActiveTab('database')}
                onNavigateToCompanies={() => setActiveTab('companies')}
                onNavigateToRoles={() => setActiveTab('catalog')}
              />
            )}
            {activeTab === 'people' && <AdminPeopleView />}
            {activeTab === 'companies' && <AdminCompaniesView />}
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
