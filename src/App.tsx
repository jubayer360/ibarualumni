import React, { lazy, Suspense, useCallback, useEffect, useState } from 'react';
import { clearStudentSession, getStudentSession, setStudentSession, StudentSession } from './lib/session';
import { AppRoute, AppTab, canonicalPath, linkProps, parseLocation, pathForRoute, tabHasParam } from './lib/router';
import { Navbar } from './components/shared/Navbar';
import { Footer } from './components/shared/Footer';
import { MarketBackdrop } from './components/shared/MarketBackdrop';
import { MembersOnlyPage } from './components/shared/MembersOnlyGate';
import { directoryAccountService } from './services/directory-account-service';
import { useFullDirectory } from './lib/directory-access';
import { HeroSearch } from './components/home/HeroSearch';
import { NetworkMetrics } from './components/home/NetworkMetrics';
import { CompanyMarquee } from './components/home/CompanyMarquee';
import { DetectedEntityType } from './services/search-service';
import { ToolsLauncher } from './components/tools/ToolsLauncher';
import { MobileTabBar } from './components/shared/MobileTabBar';
import { InstallPrompt } from './components/shared/InstallPrompt';
import { UnsubscribeNotice } from './components/shared/UnsubscribeNotice';
import { playLaunchAnimation } from './lib/app-shell';
import { trackRoute, trackVisit } from './lib/usage';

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
const ToolsView = lazy(() =>
  import('./components/tools/ToolsView').then((module) => ({ default: module.ToolsView }))
);
const MemberHome = lazy(() =>
  import('./components/home/MemberHome').then((module) => ({ default: module.MemberHome }))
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
  const toolParam = currentTab === 'tools' ? route.param : '';
  const guidebookParam = currentTab === 'guidebook' ? route.param : '';
  const guidebookTab = guidebookParam === 'campus-ambassador' ? 'campus_ambassador' : guidebookParam === 'resources' ? 'resources' : 'internships';
  const guidebookInternshipId = guidebookParam.startsWith('internships/') ? guidebookParam.slice('internships/'.length) : null;

  // A session cleared elsewhere (expired token, another tab) logs this tab out too.
  useEffect(() => {
    const sync = () => setStudentSessionState(getStudentSession());
    window.addEventListener('iba-session', sync);
    window.addEventListener('storage', sync);
    return () => {
      window.removeEventListener('iba-session', sync);
      window.removeEventListener('storage', sync);
    };
  }, []);

  // Normalize aliases and trailing slashes (e.g. /directory → /alumni) and keep state in sync with back/forward.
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
    // On phones, logging in starts like opening the app: the crest animation, then the member's page.
    playLaunchAnimation();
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
    // End the session on the server too, so the token is dead even if it was copied.
    const token = getStudentSession()?.token;
    if (token) void directoryAccountService.logout(token).catch(() => {});
    clearStudentSession();
    setStudentSessionState(null);
    goTo('home');
  };

  const handleNavigate = (tab: string, param?: string) => {
    goTo(tab as AppTab, param || '');
  };

  // A member with no phone number keeps landing on Edit Profile until they add one.
  useEffect(() => {
    if (!studentSession || studentSession.phone) return;
    if (['update_profile', 'alumni_link', 'claim', 'login', 'privacy'].includes(currentTab)) return;
    window.history.replaceState({}, '', pathForRoute('update_profile'));
    setRoute({ tab: 'update_profile', param: '' });
  }, [studentSession, currentTab]);

  // A profile route with no public ID has nothing to show; send it to the directory.
  useEffect(() => {
    if (currentTab !== 'alumni' || activeProfileSlug) return;
    window.history.replaceState({}, '', pathForRoute('directory'));
    setRoute({ tab: 'directory', param: '' });
  }, [currentTab, activeProfileSlug]);

  // Usage counts for the admin Analytics section: the page name only (never which profile or search).
  useEffect(() => {
    if (currentTab === 'admin' || currentTab === 'admin_panel') return;
    trackVisit();
    trackRoute(currentTab, toolParam);
  }, [currentTab, toolParam]);

  // Admin areas: /superadmin for the Super Admin, /admin for admins it created.
  if (currentTab === 'admin' || currentTab === 'admin_panel') {
    return (
      <Suspense fallback={<div className="min-h-screen bg-[#0A0A0B]" role="status" aria-label="Loading" />}>
        <AdminLayout
          key={currentTab}
          area={currentTab === 'admin' ? 'super' : 'admin'}
          onBackToPublic={() => goTo('home')}
        />
      </Suspense>
    );
  }

  return (
    <div className="app-shell-pad min-h-screen bg-[#0A0A0B] text-slate-100 flex flex-col relative selection:bg-brand-600 selection:text-white overflow-x-clip">
      {/* Fixed market scenery behind every page, plus a scroll progress hairline */}
      <MarketBackdrop />
      <div className="scroll-progress" aria-hidden="true" />

      {/* Navbar and page fill at least one screen, so the footer always sits below the fold, never over the page */}
      <div className="min-h-svh flex flex-col">
      {/* Main Navbar */}
      <Navbar currentTab={currentTab} onNavigate={handleNavigate} onSignOut={handleSignOut} />
      <UnsubscribeNotice />

      {/* Main Content Area — stacks above the footer so its pop-ups and modals are never covered */}
      <main key={`${currentTab}/${route.param}`} className="page-enter flex-1 relative z-20 flex flex-col justify-between w-full min-w-0">
        {currentTab === 'home' && (
          <div className="w-full flex-1 flex flex-col justify-between animate-in fade-in duration-300">
            {/* Central Hero, search, then network metrics */}
            <div className="my-auto py-4">
              <HeroSearch 
                onSelectEntity={handleSelectEntity} 
                onNavigate={handleNavigate} 
              />
              {/* Logged-in members get their own dashboard: tasks, requests, opportunities, tools */}
              {/* Members still see the network at a glance, as one slim strip above their dashboard */}
              {studentSession && <NetworkMetrics compact onNavigate={handleNavigate} />}
              {studentSession && (
                <Suspense fallback={<div className="min-h-[16rem]" role="status" aria-label="Loading" />}>
                  <MemberHome key={studentSession.profileId} session={studentSession} onNavigate={handleNavigate} />
                </Suspense>
              )}
              {/* Public showcase (stats, employer logos) is for visitors; members go straight to their dashboard */}
              {!studentSession && <NetworkMetrics onNavigate={handleNavigate} />}
            </div>

            {/* Bottom Horizontal Organization Logo Marquee */}
            <div className="pb-8 sm:pb-12">
              {!studentSession && (
                <CompanyMarquee 
                  onSelectCompany={(slug) => goTo('companies', slug)} 
                />
              )}
              {!studentSession && (
              <div className="mt-2 flex flex-col items-center gap-4 px-4 text-center">
                <p className="font-display text-xl sm:text-2xl font-extrabold text-white">
                  Are you an IBA graduate?
                </p>
                <div className="flex w-full max-w-md flex-col gap-3 sm:flex-row sm:justify-center">
                  <a {...linkProps('alumni_link', handleNavigate)} className="btn-primary sm:flex-1">
                    Join the Network
                    <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5} aria-hidden="true"><path strokeLinecap="round" strokeLinejoin="round" d="M5 12h14M13 6l6 6-6 6" /></svg>
                  </a>
                  <a {...linkProps('login', handleNavigate)} className="btn-secondary sm:flex-1">
                    Log in
                  </a>
                </div>
              </div>
              )}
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
              onSuccess={(session) => { playLaunchAnimation(); openSession(session); }}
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

        {currentTab === 'tools' && (
          studentSession ? (
            <ToolsView key={studentSession.profileId} tool={toolParam} onNavigate={handleNavigate} />
          ) : (
            <LoginView
              reason="Log in to use member tools."
              onSuccess={(session) => { playLaunchAnimation(); refreshSession(session); }}
              onNavigateToSignUp={() => goTo('alumni_link')}
            />
          )
        )}

        {currentTab === 'privacy' && <PrivacyPolicyView />}
        </Suspense>
        )}
      </main>
      </div>

      <Footer onNavigate={handleNavigate} />

      {/* Members get a Tools button on every page that opens the radial tool launcher */}
      {studentSession && <ToolsLauncher onNavigate={handleNavigate} showFab={currentTab !== 'tools'} />}

      {/* Phones: bottom menu and the install card (the site, used as an app) */}
      <MobileTabBar currentTab={currentTab} signedIn={!!studentSession} onNavigate={handleNavigate} onSignOut={handleSignOut} />
      <InstallPrompt />
    </div>
  );
}
