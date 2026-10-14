import React, { lazy, Suspense, useEffect, useState } from 'react';
import { clearStudentSession, getStudentSession, setStudentSession, StudentSession } from './lib/session';
import { Navbar } from './components/shared/Navbar';
import { Footer } from './components/shared/Footer';
import { HeroSearch } from './components/home/HeroSearch';
import { NetworkMetrics } from './components/home/NetworkMetrics';
import { CompanyMarquee } from './components/home/CompanyMarquee';
import { DetectedEntityType } from './services/search-service';

const SUPERADMIN_PATH = '/superadmin';

function isSuperadminPath(pathname: string = window.location.pathname) {
  return pathname === SUPERADMIN_PATH || pathname === `${SUPERADMIN_PATH}/`;
}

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
const LoginView = lazy(() =>
  import('./components/auth/LoginView').then((module) => ({ default: module.LoginView }))
);
const DirectoryProfileForm = lazy(() =>
  import('./components/profile/DirectoryProfileForm').then((module) => ({ default: module.DirectoryProfileForm }))
);
const OnboardingWizard = lazy(() =>
  import('./components/onboarding/OnboardingWizard').then((module) => ({ default: module.OnboardingWizard }))
);
const AdminLayout = lazy(() =>
  import('./components/admin/AdminLayout').then((module) => ({ default: module.AdminLayout }))
);

function SectionFallback() {
  return <div className="min-h-[40vh] flex-1" role="status" aria-label="Loading" />;
}

export default function App() {
  const [currentTab, setCurrentTab] = useState<string>(() =>
    isSuperadminPath() ? 'admin' : 'home'
  );
  const [studentSession, setStudentSessionState] = useState<StudentSession | null>(() => getStudentSession());
  const [activeProfileSlug, setActiveProfileSlug] = useState<string>('');
  const [activeCompanySlug, setActiveCompanySlug] = useState<string>('');
  const [activeBatchCode, setActiveBatchCode] = useState<string>('');
  const [directorySearchQuery, setDirectorySearchQuery] = useState<string>('');

  useEffect(() => {
    const onPopState = () => {
      if (isSuperadminPath()) {
        setCurrentTab('admin');
        return;
      }
      setCurrentTab((tab) => (tab === 'admin' ? 'home' : tab));
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  useEffect(() => {
    if (currentTab === 'admin' && !isSuperadminPath()) {
      window.history.replaceState({}, '', SUPERADMIN_PATH);
    }
  }, [currentTab]);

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

  const openSession = (session: StudentSession) => {
    setStudentSession(session);
    setStudentSessionState(session);
    setCurrentTab('update_profile');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleSignOut = () => {
    clearStudentSession();
    setStudentSessionState(null);
    setActiveProfileSlug('');
    setCurrentTab('home');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleNavigate = (tab: string, param?: string) => {
    if (tab === 'admin') {
      if (!isSuperadminPath()) {
        window.history.pushState({}, '', SUPERADMIN_PATH);
      }
      setCurrentTab('admin');
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }
    if (tab === 'directory') {
      setDirectorySearchQuery(param || '');
      setActiveProfileSlug('');
    } else if (tab === 'companies') {
      setActiveCompanySlug(param || '');
    } else if (tab === 'batches') {
      setActiveBatchCode(param || '');
    }
    if (isSuperadminPath()) {
      window.history.pushState({}, '', '/');
    }
    setCurrentTab(tab);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  // Dedicated Admin Area Shell & Auth Boundary — reachable at /superadmin only
  if (currentTab === 'admin') {
    return (
      <Suspense fallback={<div className="min-h-screen bg-[#040711]" role="status" aria-label="Loading" />}>
        <AdminLayout
          onBackToPublic={() => {
            window.history.pushState({}, '', '/');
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
      <Navbar currentTab={currentTab} onNavigate={handleNavigate} onSignOut={handleSignOut} />

      {/* Main Content Area */}
      <main className="flex-1 relative z-10 flex flex-col justify-between">
        {currentTab === 'home' && (
          <div className="w-full flex-1 flex flex-col justify-between animate-in fade-in duration-300">
            {/* Central Hero, search, then network metrics */}
            <div className="my-auto py-4">
              <HeroSearch 
                onSelectEntity={handleSelectEntity} 
                onNavigate={handleNavigate} 
              />
              <NetworkMetrics onNavigate={handleNavigate} />
            </div>

            {/* Bottom Horizontal Organization Logo Marquee */}
            <div className="pb-8 sm:pb-12">
              <CompanyMarquee 
                onSelectCompany={(slug) => {
                  setActiveCompanySlug(slug);
                  setCurrentTab('companies');
                }} 
              />
              <div className="mt-8 flex flex-col items-center gap-3 px-4">
                {/* ── Hero CTA: Join the Network ── */}
                <button
                  type="button"
                  onClick={() => handleNavigate('alumni_link')}
                  className="join-network-btn group relative overflow-hidden rounded-full px-14 py-4 text-lg font-bold tracking-wide text-white shadow-[0_0_32px_rgba(37,99,235,0.35)] transition-all duration-300 hover:shadow-[0_0_48px_rgba(37,99,235,0.5)] hover:scale-[1.03] active:scale-[0.98]"
                  style={{
                    background: 'linear-gradient(160deg, #1e3a5f 0%, #1d4ed8 45%, #3b82f6 100%)',
                  }}
                >
                  {/* Animated shimmer overlay */}
                  <span className="pointer-events-none absolute inset-0 -translate-x-full bg-gradient-to-r from-transparent via-white/15 to-transparent group-hover:animate-[shimmer_1.5s_ease-in-out_infinite]" />
                  <span className="relative z-10 flex items-center gap-2">
                    <svg className="w-5 h-5 opacity-90" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}><path strokeLinecap="round" strokeLinejoin="round" d="M12 4.354a4 4 0 110 5.292M15 21H3v-1a6 6 0 0112 0v1zm0 0h6v-1a6 6 0 00-9-5.197" /></svg>
                    Join the Network
                  </span>
                </button>

                {/* ── Sub-actions: Sign Up & Log In ── */}
                <div className="flex w-full max-w-[340px] gap-2">
                  <button
                    type="button"
                    onClick={() => handleNavigate('claim')}
                    className="flex-1 rounded-full py-2.5 text-sm font-semibold text-slate-200 bg-white/[0.06] border border-white/10 backdrop-blur-sm transition-all duration-200 hover:bg-white/[0.12] hover:border-white/20 hover:text-white"
                  >
                    Sign Up
                  </button>
                  <button
                    type="button"
                    onClick={() => handleNavigate('login')}
                    className="flex-1 rounded-full py-2.5 text-sm font-semibold text-slate-400 bg-transparent border border-slate-800 transition-all duration-200 hover:border-slate-600 hover:text-slate-200 hover:bg-white/[0.04]"
                  >
                    Log In
                  </button>
                </div>
              </div>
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
          studentSession ? (
            <DirectoryProfileForm
              key={studentSession.profileId}
              mode="edit"
              session={studentSession}
              onSignedIn={openSession}
            />
          ) : (
            <LoginView
              reason="Log in to edit your profile."
              onSuccess={openSession}
              onNavigateToSignUp={() => setCurrentTab('claim')}
            />
          )
        )}

        {currentTab === 'login' && (
          <LoginView
            onSuccess={openSession}
            onNavigateToSignUp={() => setCurrentTab('claim')}
          />
        )}

        {currentTab === 'claim' && (
          <OnboardingWizard mode="signup" onSignedIn={openSession} />
        )}

        {currentTab === 'alumni_link' && (
          <OnboardingWizard
            mode="alumni"
            onSignedIn={openSession}
            onFinished={() => setCurrentTab('directory')}
          />
        )}
        </Suspense>
        )}
      </main>

      <Footer onNavigate={handleNavigate} />
    </div>
  );
}
