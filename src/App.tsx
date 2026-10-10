import React, { lazy, Suspense, useState } from 'react';
import { Navbar } from './components/shared/Navbar';
import { Footer } from './components/shared/Footer';
import { HeroSearch } from './components/home/HeroSearch';
import { NetworkMetrics } from './components/home/NetworkMetrics';
import { CompanyMarquee } from './components/home/CompanyMarquee';
import { DetectedEntityType } from './services/search-service';

const SearchResultsView = lazy(() =>
  import('./components/search/SearchResultsView').then((module) => ({ default: module.SearchResultsView }))
);
const AlumniProfileView = lazy(() =>
  import('./components/profile/AlumniProfileView').then((module) => ({ default: module.AlumniProfileView }))
);
const CompanyOverviewView = lazy(() =>
  import('./components/company/CompanyOverviewView').then((module) => ({ default: module.CompanyOverviewView }))
);
const CompanyProfileView = lazy(() =>
  import('./components/company/CompanyProfileView').then((module) => ({ default: module.CompanyProfileView }))
);
const BatchDirectoryView = lazy(() =>
  import('./components/batch/BatchDirectoryView').then((module) => ({ default: module.BatchDirectoryView }))
);
const AnalyticsView = lazy(() =>
  import('./components/analytics/AnalyticsView').then((module) => ({ default: module.AnalyticsView }))
);
const ClaimWizard = lazy(() =>
  import('./components/claim/ClaimWizard').then((module) => ({ default: module.ClaimWizard }))
);
const UpdateProfileView = lazy(() =>
  import('./components/profile/UpdateProfileView').then((module) => ({ default: module.UpdateProfileView }))
);
const PublicSubmissionForm = lazy(() =>
  import('./components/submission/PublicSubmissionForm').then((module) => ({ default: module.PublicSubmissionForm }))
);
const AdminLayout = lazy(() =>
  import('./components/admin/AdminLayout').then((module) => ({ default: module.AdminLayout }))
);

function SectionFallback() {
  return <div className="min-h-[40vh] flex-1" role="status" aria-label="Loading" />;
}

export default function App() {
  const [currentTab, setCurrentTab] = useState<string>('home');
  const [activeProfileSlug, setActiveProfileSlug] = useState<string>('');
  const [activeCompanySlug, setActiveCompanySlug] = useState<string>('');
  const [activeBatchCode, setActiveBatchCode] = useState<string>('');
  const [directorySearchQuery, setDirectorySearchQuery] = useState<string>('');

  // Handle intelligent search entity selection
  const handleSelectEntity = (type: DetectedEntityType, targetUrl: string) => {
    if (type === 'organization') {
      const slug = targetUrl.replace('/companies/', '');
      setActiveCompanySlug(slug);
      setCurrentTab('companies');
    } else if (type === 'batch') {
      const code = targetUrl.replace('/batches/', '');
      setActiveBatchCode(code);
      setCurrentTab('batches');
    } else if (type === 'person' || type === 'career_role') {
      const slug = targetUrl.replace('/alumni/', '');
      setActiveProfileSlug(slug);
      setCurrentTab('alumni');
    } else if (type === 'student_id') {
      setCurrentTab('claim');
    } else if (type === 'location') {
      const loc = targetUrl.split('location=')[1];
      setDirectorySearchQuery(decodeURIComponent(loc || ''));
      setCurrentTab('directory');
    } else {
      setCurrentTab('directory');
    }
  };

  const handleNavigate = (tab: string, param?: string) => {
    if (tab === 'directory') {
      setDirectorySearchQuery(param || '');
      setActiveProfileSlug('');
    } else if (tab === 'companies') {
      setActiveCompanySlug(param || '');
    } else if (tab === 'batches') {
      setActiveBatchCode(param || '');
    }
    setCurrentTab(tab);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  // Dedicated Admin Area Shell & Auth Boundary
  if (currentTab === 'admin') {
    return (
      <Suspense fallback={<div className="min-h-screen bg-[#040711]" role="status" aria-label="Loading" />}>
        <AdminLayout
          onBackToPublic={() => {
            setCurrentTab('home');
            window.scrollTo({ top: 0, behavior: 'smooth' });
          }}
        />
      </Suspense>
    );
  }

  return (
    <div className="min-h-screen bg-[#040711] text-slate-100 flex flex-col relative selection:bg-blue-600 selection:text-white overflow-hidden">
      {/* Planetary Orbitals Background matching reference image */}
      <div className="celestial-orbit-left" />
      <div className="celestial-orbit-right" />

      {/* Main Navbar */}
      <Navbar currentTab={currentTab} onNavigate={handleNavigate} />

      {/* Main Content Area */}
      <main className="flex-1 relative z-10 flex flex-col justify-between">
        {currentTab === 'home' && (
          <div className="w-full flex-1 flex flex-col justify-between animate-in fade-in duration-300">
            {/* Top Compact Network Metrics (Positioned above Hero matching reference image) */}
            <div className="pt-2 sm:pt-4">
              <NetworkMetrics onNavigate={handleNavigate} />
            </div>

            {/* Central Hero & Prominent Search */}
            <div className="my-auto py-4">
              <HeroSearch 
                onSelectEntity={handleSelectEntity} 
                onNavigate={handleNavigate} 
              />
            </div>

            {/* Bottom Horizontal Organization Logo Marquee */}
            <div className="pb-4 sm:pb-8">
              <CompanyMarquee 
                onSelectCompany={(slug) => {
                  setActiveCompanySlug(slug);
                  setCurrentTab('companies');
                }} 
              />
            </div>
          </div>
        )}

        {currentTab !== 'home' && (
        <Suspense fallback={<SectionFallback />}>
        {currentTab === 'directory' && (
          <SearchResultsView
            searchQuery={directorySearchQuery}
            onBackToSearch={() => handleNavigate('home')}
            onSelectProfile={(slug) => {
              setActiveProfileSlug(slug);
              setCurrentTab('alumni');
            }}
          />
        )}

        {currentTab === 'alumni' && (
          <AlumniProfileView
            slug={activeProfileSlug || 'md-abdullah-rahman-bb3'}
            onBack={() => setCurrentTab('directory')}
            onSelectBatch={(code) => {
              setActiveBatchCode(code);
              setCurrentTab('batches');
            }}
            onSelectCompany={(slug) => {
              setActiveCompanySlug(slug);
              setCurrentTab('companies');
            }}
            onSelectProfile={(slug) => setActiveProfileSlug(slug)}
          />
        )}

        {currentTab === 'companies' && (
          activeCompanySlug ? (
            <CompanyProfileView
              selectedSlug={activeCompanySlug}
              onBackToDirectory={() => setActiveCompanySlug('')}
              onSelectCompany={(slug) => setActiveCompanySlug(slug)}
              onSelectProfile={(slug) => {
                setActiveProfileSlug(slug);
                setCurrentTab('alumni');
              }}
              onSelectBatch={(code) => {
                setActiveBatchCode(code);
                setCurrentTab('batches');
              }}
            />
          ) : (
            <CompanyOverviewView
              onSelectCompany={(slug) => setActiveCompanySlug(slug)}
            />
          )
        )}

        {currentTab === 'batches' && (
          <BatchDirectoryView
            selectedCode={activeBatchCode}
            onSelectBatch={(code) => setActiveBatchCode(code)}
            onSelectProfile={(slug) => {
              setActiveProfileSlug(slug);
              setCurrentTab('alumni');
            }}
            onSelectCompany={(slug) => {
              setActiveCompanySlug(slug);
              setCurrentTab('companies');
            }}
            onNavigateToClaim={() => setCurrentTab('claim')}
          />
        )}

        {currentTab === 'analytics' && (
          <AnalyticsView
            onSelectCompany={(slug) => {
              setActiveCompanySlug(slug);
              setCurrentTab('companies');
            }}
            onNavigateToDirectory={(query) => {
              setDirectorySearchQuery(query || '');
              setCurrentTab('directory');
            }}
            onSelectProfile={(slug) => {
              setActiveProfileSlug(slug);
              setCurrentTab('alumni');
            }}
          />
        )}

        {currentTab === 'update_profile' && (
          <UpdateProfileView
            initialSlug={activeProfileSlug}
            onViewPublicProfile={(slug) => {
              setActiveProfileSlug(slug);
              setCurrentTab('alumni');
            }}
            onBackToDirectory={() => handleNavigate('directory')}
          />
        )}

        {currentTab === 'claim' && (
          <ClaimWizard
            onSuccess={(slug) => {
              setActiveProfileSlug(slug);
              setCurrentTab('update_profile');
            }}
            onNavigateToSubmit={() => setCurrentTab('submit')}
          />
        )}

        {currentTab === 'submit' && (
          <PublicSubmissionForm
            onSuccess={() => setCurrentTab('directory')}
            onRequestSignIn={() => setCurrentTab('claim')}
          />
        )}
        </Suspense>
        )}
      </main>

      {/* Footer (Discreet admin access kept intact outside primary navigation) */}
      <Footer onNavigate={handleNavigate} />
    </div>
  );
}
