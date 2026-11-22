import React, { lazy, Suspense, useCallback, useEffect, useState } from 'react';
import { clearStudentSession, getStudentSession, setStudentSession, StudentSession } from './lib/session';
import { AppRoute, AppTab, canonicalPath, linkProps, parseLocation, pathForRoute, tabHasParam } from './lib/router';
import { Navbar } from './components/shared/Navbar';
import { Footer } from './components/shared/Footer';
import { MembersOnlyPage } from './components/shared/MembersOnlyGate';
import { useFullDirectory } from './lib/directory-access';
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
const RoleProfileView = lazy(() =>
  import('./components/role/RoleProfileView').then((module) => ({ default: module.RoleProfileView }))
);
const BatchDirectoryView = lazy(() =>
  import('./components/batch/BatchDirectoryView').then((module) => ({ default: module.BatchDirectoryView }))
);
const AnalyticsView = lazy(() =>
  import('./components/analytics/AnalyticsView').then((module) => ({ default: module.AnalyticsView }))
);
const GuidebookView = lazy(() =>
  import('./components/guidebook/GuidebookView').then((module) => ({ default: module.GuidebookView }))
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
const PrivacyPolicyView = lazy(() =>
  import('./components/shared/PrivacyPolicyView').then((module) => ({ default: module.PrivacyPolicyView }))
);
const AdminLayout = lazy(() =>
  import('./components/admin/AdminLayout').then((module) => ({ default: module.AdminLayout }))
);

function SectionFallback() {
  return <div className="min-h-[40vh] flex-1" role="status" aria-label="Loading" />;
}

export default function App() {
  const [route, setRoute] = useState<AppRoute>(() => parseLocation());
  const [studentSession, setStudentSessionState] = useState<StudentSession | null>(() => getStudentSession());
  const fullDirectory = useFullDirectory();

  const currentTab = route.tab;
  const activeProfileSlug = currentTab === 'alumni' ? route.param : '';
  const activeCompanySlug = currentTab === 'companies' ? route.param : '';
  const activeBatchCode = currentTab === 'batches' ? route.param : '';
  const activeRoleSlug = currentTab === 'roles' ? route.param : '';
  const directorySearchQuery = currentTab === 'directory' ? route.param : '';
  const guidebookParam = currentTab === 'guidebook' ? route.param : '';
  const guidebookTab = guidebookParam === 'campus-ambassador' ? 'campus_ambassador' : guidebookParam === 'resources' ? 'resources' : 'internships';
  const guidebookInternshipId = guidebookParam.startsWith('internships/') ? guidebookParam.slice('internships/'.length) : null;

  // Normalize aliases and trailing slashes (e.g. /directory → /directories) and keep state in sync with back/forward.
  useEffect(() => {
    const canonical = canonicalPath();
    if (canonical) window.history.replaceState({}, '', canonical);
    const onPopState = () => setRoute(parseLocation());
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  const goTo = useCallback((tab: AppTab, param = '', options: { scroll?: boolean } = {}) => {
    const path = pathForRoute(tab, param);
    if (`${window.location.pathname}${window.location.search}` !== path) {
      window.history.pushState({}, '', path);
    }
    setRoute({ tab, param: tabHasParam(tab) ? param : '' });
    if (options.scroll !== false) window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  // Handle intelligent search entity selection
  const handleSelectEntity = (type: DetectedEntityType, targetUrl: string) => {
    if (type === 'organization') {
      goTo('companies', targetUrl.replace('/companies/', ''));
    } else if (type === 'batch') {
      goTo('batches', targetUrl.replace('/batches/', ''));
    } else if (type === 'person' || type === 'career_role') {
      goTo('alumni', targetUrl.replace('/alumni/', ''));
    } else if (type === 'student_id') {
      goTo('claim');
    } else if (type === 'location') {
      const loc = targetUrl.split('location=')[1];
      goTo('directory', decodeURIComponent(loc || ''));
    } else {
      goTo('directory');
    }
  };

  const openSession = (session: StudentSession) => {
    setStudentSession(session);
    setStudentSessionState(session);
    goTo('update_profile');
  };

  // Logging in lands on the directory; signing up still opens the new profile.
  const openLoginSession = (session: StudentSession) => {
    setStudentSession(session);
    setStudentSessionState(session);
    goTo('directory');
  };

  // A saved edit keeps the page where it is; the form shows its own confirmation.
  const refreshSession = (session: StudentSession) => {
    setStudentSession(session);
    setStudentSessionState(session);
  };

  const handleSignOut = () => {
    clearStudentSession();
    setStudentSessionState(null);
    goTo('home');
  };

  const handleNavigate = (tab: string, param?: string) => {
    goTo(tab as AppTab, param || '');
  };

  // A profile route with no public ID has nothing to show; send it to the directory.
  useEffect(() => {
    if (currentTab !== 'alumni' || activeProfileSlug) return;
    window.history.replaceState({}, '', pathForRoute('directory'));
    setRoute({ tab: 'directory', param: '' });
  }, [currentTab, activeProfileSlug]);

  // Dedicated Admin Area Shell & Auth Boundary — reachable at /superadmin only
  if (currentTab === 'admin') {
    return (
      <Suspense fallback={<div className="min-h-screen bg-[#040711]" role="status" aria-label="Loading" />}>
        <AdminLayout onBackToPublic={() => goTo('home')} />
      </Suspense>
    );
  }

  return (
    <div className="min-h-screen bg-[#040711] text-slate-100 flex flex-col relative selection:bg-blue-600 selection:text-white overflow-hidden">
      {/* Planetary Orbitals Background matching reference image */}
      <div className="celestial-orbit-left" />
      <div className="celestial-orbit-right" />

      {/* Navbar and page fill at least one screen, so the footer always sits below the fold, never over the page */}
      <div className="min-h-svh flex flex-col">
      {/* Main Navbar */}
      <Navbar currentTab={currentTab} onNavigate={handleNavigate} onSignOut={handleSignOut} />

      {/* Main Content Area — stacks above the footer so its pop-ups and modals are never covered */}
      <main className="flex-1 relative z-20 flex flex-col justify-between w-full min-w-0">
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
                onSelectCompany={(slug) => goTo('companies', slug)} 
              />
              <div className="mt-8 flex flex-col items-center gap-3 px-4">
                {/* ── Hero CTA: Join the Network ── */}
                <a
                  {...linkProps('alumni_link', handleNavigate)}
                  className="join-network-btn group relative overflow-hidden rounded-full px-14 py-4 text-lg font-bold tracking-wide text-white shadow-[0_0_32px_rgba(37,99,235,0.35)] transition-all duration-300 hover:shadow-[0_0_48px_rgba(37,99,235,0.5)] hover:scale-[1.03] active:scale-[0.98] cursor-pointer"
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
                </a>

                {/* ── Sub-action: Log In right below Join the Network ── */}
                <div className="w-full max-w-[280px]">
                  <a
                    {...linkProps('login', handleNavigate)}
                    className="block text-center w-full rounded-full py-2.5 text-sm font-semibold text-slate-300 bg-white/[0.05] border border-slate-700/80 backdrop-blur-sm transition-all duration-200 hover:bg-white/[0.1] hover:border-slate-500 hover:text-white cursor-pointer"
                  >
                    Log in
                  </a>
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
            onNavigate={handleNavigate}
            onSelectProfile={(slug) => goTo('alumni', slug)}
          />
        )}

        {currentTab === 'alumni' && (
          <AlumniProfileView
            slug={activeProfileSlug}
            onNavigate={handleNavigate}
            onBack={() => goTo('directory')}
            onSelectBatch={(code) => goTo('batches', code)}
            onSelectCompany={(slug) => goTo('companies', slug)}
            onSelectProfile={(slug) => goTo('alumni', slug)}
            onSelectRole={(slug) => goTo('roles', slug)}
          />
        )}

        {!fullDirectory && (currentTab === 'batches' || currentTab === 'roles' || currentTab === 'analytics') && (
          <MembersOnlyPage onNavigate={handleNavigate} />
        )}

        {/* Companies are public; who works there and how many is for members (inside the views). */}
        {currentTab === 'companies' && (
          activeCompanySlug ? (
            <CompanyProfileView
              selectedSlug={activeCompanySlug}
              onBackToDirectory={() => goTo('companies')}
              onSelectCompany={(slug) => goTo('companies', slug)}
              onSelectProfile={(slug) => goTo('alumni', slug)}
              onSelectBatch={(code) => goTo('batches', code)}
              onSelectInternship={(id) => goTo('guidebook', `internships/${id}`)}
              onNavigate={handleNavigate}
            />
          ) : (
            <CompanyOverviewView
              onSelectCompany={(slug) => goTo('companies', slug)}
            />
          )
        )}

        {fullDirectory && currentTab === 'batches' && (
          <BatchDirectoryView
            selectedCode={activeBatchCode}
            onSelectBatch={(code) => goTo('batches', code)}
            onSelectProfile={(slug) => goTo('alumni', slug)}
            onSelectCompany={(slug) => goTo('companies', slug)}
            onNavigateToClaim={() => goTo('claim')}
          />
        )}

        {fullDirectory && currentTab === 'roles' && (
          <RoleProfileView
            selectedSlug={activeRoleSlug}
            onSelectRole={(slug) => goTo('roles', slug)}
            onSelectProfile={(slug) => goTo('alumni', slug)}
          />
        )}

        {fullDirectory && currentTab === 'analytics' && (
          <AnalyticsView
            onSelectCompany={(slug) => goTo('companies', slug)}
            onNavigateToDirectory={(query) => goTo('directory', query || '')}
            onSelectProfile={(slug) => goTo('alumni', slug)}
          />
        )}

        {/* The guidebook is public; who works at each company is for members (inside the view). */}
        {currentTab === 'guidebook' && (
          <GuidebookView
            activeTab={guidebookTab}
            selectedInternshipId={guidebookInternshipId}
            onSelectInternship={(id) => goTo('guidebook', id ? `internships/${id}` : '')}
            onChangeTab={(tab) => goTo('guidebook', tab === 'campus_ambassador' ? 'campus-ambassador' : tab === 'resources' ? 'resources' : '', { scroll: false })}
            onNavigateCompany={(slug) => goTo('companies', slug)}
            onSelectProfile={(slug) => goTo('alumni', slug)}
            onNavigate={handleNavigate}
          />
        )}

        {currentTab === 'update_profile' && (
          studentSession ? (
            <DirectoryProfileForm
              key={studentSession.profileId}
              mode="edit"
              session={studentSession}
              onSignedIn={refreshSession}
            />
          ) : (
            <LoginView
              reason="Log in to edit your profile."
              onSuccess={openSession}
              onNavigateToSignUp={() => goTo('alumni_link')}
            />
          )
        )}

        {currentTab === 'login' && (
          <LoginView
            onSuccess={openLoginSession}
            onNavigateToSignUp={() => goTo('alumni_link')}
          />
        )}

        {currentTab === 'claim' && (
          <OnboardingWizard mode="signup" onSignedIn={openSession} />
        )}

        {currentTab === 'alumni_link' && (
          <OnboardingWizard
            mode="alumni"
            onSignedIn={openSession}
            onFinished={() => goTo('directory')}
          />
        )}

        {currentTab === 'privacy' && <PrivacyPolicyView />}
        </Suspense>
        )}
      </main>
      </div>

      <Footer onNavigate={handleNavigate} />
    </div>
  );
}
