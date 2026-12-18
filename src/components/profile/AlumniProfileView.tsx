import { CorrectionsPanel } from '../shared/CorrectionsPanel';
import React, { useState } from 'react';
import { X } from 'lucide-react';
import { ModalPortal } from '../shared/ModalPortal';
import { getStudentSession } from '../../lib/session';
import { useLiveRecords } from '../../hooks/useLiveRecords';
import { 
  ArrowLeft, 
  ChevronLeft, 
  ChevronRight 
} from 'lucide-react';
import { profileService } from '../../services/profile-service';
import { submissionService } from '../../services/submission-service';
import { sortByLabel } from '../../lib/sort-alpha';
import { organizationService } from '../../services/organization-service';
import { EmploymentType } from '../../types/database.types';
import { batchService } from '../../services/batch-service';
import { customFieldService } from '../../services/custom-field-service';
import { useCheckingMemberAccess, useFullDirectory } from '../../lib/directory-access';
import { AlumniProfileDisplay } from './AlumniProfileDisplay';
import { ContactInfo } from './ContactInfo';
import { AppTab } from '../../lib/router';
import { CompanyLogo } from '../shared/CompanyLogo';
import { VerifiedBadge } from '../shared/VerifiedBadge';
import { MembersOnlyCard } from '../shared/MembersOnlyGate';

interface AlumniProfileViewProps {
  slug: string;
  onBack: () => void;
  onSelectBatch: (code: string) => void;
  onSelectCompany: (slug: string) => void;
  onSelectProfile?: (slug: string) => void;
  onSelectRole?: (slug: string) => void;
  onNavigate: (tab: AppTab, param?: string) => void;
}

export const AlumniProfileView: React.FC<AlumniProfileViewProps> = ({
  slug,
  onBack,
  onSelectBatch,
  onSelectCompany,
  onSelectProfile,
  onSelectRole,
  onNavigate
}) => {
  useLiveRecords();
  const fullDirectory = useFullDirectory();
  const checkingAccess = useCheckingMemberAccess();
  // Still checking, or let in from the last visit while the member records (with contacts) load.
  const contactLoading = checkingAccess || (fullDirectory && profileService.getAccessMode() !== 'member');
  const [suggestOpen, setSuggestOpen] = useState(false);
  const [suggestSent, setSuggestSent] = useState(false);
  const [suggesterName, setSuggesterName] = useState('');
  const [suggesterEmail, setSuggesterEmail] = useState('');
  const [suggestedCompany, setSuggestedCompany] = useState('');
  const [suggestedTitle, setSuggestedTitle] = useState('');
  const [suggestedType, setSuggestedType] = useState<EmploymentType>('full_time');
  const [suggestedStart, setSuggestedStart] = useState('');

  const record = profileService.getFullRecordBySlug(slug);

  // Previous and next alumni list for quick header pagination
  const allProfiles = profileService.getDirectoryProfiles();
  const currentIndex = allProfiles.findIndex(
    p => p.slug === slug || p.id === record?.profile.id
  );
  const prevProfile = currentIndex > 0 ? allProfiles[currentIndex - 1] : null;
  const nextProfile = currentIndex >= 0 && currentIndex < allProfiles.length - 1 ? allProfiles[currentIndex + 1] : null;

  if (!record) {
    return (
      <div className="max-w-4xl mx-auto px-4 sm:px-6 py-12 text-center animate-in fade-in duration-200">
        <div className="bg-[#0F0F11]/90 border border-slate-800 rounded-2xl p-8 max-w-md mx-auto">
          <h2 className="text-lg font-bold text-white mb-2">Profile Not Found</h2>
          <p className="text-xs text-slate-400 mb-6">
            This profile link does not exist or the profile has been made private.
          </p>
          <button
            onClick={onBack}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#157F4A] hover:bg-brand-600 text-white text-xs font-semibold transition-colors cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" /> Back to Search Results
          </button>
        </div>
      </div>
    );
  }

  const { profile, employment, education, socials } = record;
  const rosterOnly = profile.is_verified === false;
  const batch = batchService.getBatchById(profile.batch_id);
  const organizations = organizationService.getAllOrganizations();

  const openCompany = () => {
    if (!profile.current_organization_name) return;
    const org = profile.current_organization_id
      ? organizationService.getOrganizationById(profile.current_organization_id)
      : organizationService.findCanonicalOrganization(profile.current_organization_name);
    onSelectCompany(org ? org.slug : profile.current_organization_name.toLowerCase().replace(/\s+/g, '-'));
  };

  const submitSuggestion = (event: React.FormEvent) => {
    event.preventDefault();
    submissionService.submitProfile({
      submitter_name: suggesterName.trim(),
      submitter_email: suggesterEmail.trim(),
      batch_code: batch?.code || profile.batch_code || 'BB1',
      existing_profile_id: profile.id,
      submission_type: 'employment_update',
      submission_data: {
        headline: `Suggested role for ${profile.display_name}`,
        current_company: suggestedCompany.trim(),
        current_role: suggestedTitle.trim(),
        employment: [{
          organization_name: suggestedCompany.trim(),
          job_title: suggestedTitle.trim(),
          employment_type: suggestedType,
          is_current: true,
          start_year: suggestedStart.trim() || String(new Date().getFullYear()),
        }],
      },
    });
    setSuggestSent(true);
  };

  const skills = customFieldService.getSkills(profile.id);
  const interests = customFieldService.getInterests(profile.id);
  const customJourney = customFieldService.getIBAJourney(profile.id);
  const activities = customJourney.length > 0 ? customJourney : (record.activities || []);
  const jobFunction = customFieldService.getJobFunction(profile.id) || '';

  // Header navigation: back link + subtle Prev/Next controls
  const navBar = (
      <div className="flex items-center justify-between gap-4 mb-2.5">
        <button
          onClick={onBack}
          className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-400 hover:text-white transition-colors cursor-pointer group"
        >
          <ArrowLeft className="w-3.5 h-3.5 stroke-[2] group-hover:-translate-x-1 transition-transform" />
          <span>Back to search results</span>
        </button>

        {/* Subtle profile navigation controls (< >) */}
        <div className="flex items-center gap-1.5 text-xs text-slate-400">
          <span className="text-[11px] font-mono text-slate-400 hidden sm:inline mr-1">
            {currentIndex >= 0 ? `${currentIndex + 1} of ${allProfiles.length}` : ''}
          </span>
          <button
            onClick={() => prevProfile && onSelectProfile && onSelectProfile(prevProfile.slug)}
            disabled={!prevProfile || !onSelectProfile}
            title={prevProfile ? `Previous: ${prevProfile.display_name}` : 'First profile'}
            className="w-7 h-7 rounded-lg bg-slate-900/80 border border-slate-800 text-slate-300 hover:text-white hover:border-brand-500/50 hover:bg-slate-800/90 disabled:opacity-30 disabled:pointer-events-none flex items-center justify-center transition-all cursor-pointer"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>
          <button
            onClick={() => nextProfile && onSelectProfile && onSelectProfile(nextProfile.slug)}
            disabled={!nextProfile || !onSelectProfile}
            title={nextProfile ? `Next: ${nextProfile.display_name}` : 'Last profile'}
            className="w-7 h-7 rounded-lg bg-slate-900/80 border border-slate-800 text-slate-300 hover:text-white hover:border-brand-500/50 hover:bg-slate-800/90 disabled:opacity-30 disabled:pointer-events-none flex items-center justify-center transition-all cursor-pointer"
          >
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>
      </div>
  );

  // Public visitors (and members awaiting approval) get the directory card's fields only:
  // name, batch, role and organization. Everything else needs a member login.
  if (!fullDirectory) {
    if (checkingAccess) return <div className="min-h-[40vh] flex-1" role="status" aria-label="Loading" />;
    const batchName = batch?.name || '';
    return (
      <div className="w-full max-w-4xl mx-auto px-3 sm:px-6 lg:px-8 py-2.5 sm:py-3.5 flex flex-col justify-start animate-in fade-in duration-200">
        {navBar}
        <div className="bg-[#0F0F11]/95 border border-brand-500/25 rounded-2xl p-4 sm:p-5 relative overflow-hidden shadow-[0_8px_32px_-10px_rgba(0,0,0,0.7)] mb-3">
          <div className="absolute -top-16 -right-16 w-60 h-60 bg-brand-600/10 rounded-full blur-3xl pointer-events-none" />
          <div className="relative flex items-center gap-4 sm:gap-5">
            {!rosterOnly && (
              <div className="w-20 h-20 sm:w-24 sm:h-24 rounded-xl overflow-hidden flex-shrink-0 bg-slate-800 border border-slate-700/60 relative">
                {profile.avatar_url ? (
                  <img src={profile.avatar_url} alt={profile.display_name} className="absolute inset-0 w-full h-full object-cover object-top" />
                ) : (
                  <div className="absolute inset-0 bg-gradient-to-tr from-brand-900 to-indigo-900 flex items-center justify-center font-bold text-white text-2xl font-mono">
                    {profile.display_name.charAt(0)}
                  </div>
                )}
              </div>
            )}
            <div className="min-w-0 flex-1 space-y-1">
              <h1 className="font-display break-words text-xl sm:text-2xl font-extrabold leading-tight text-white tracking-tight">
                {profile.official_name || profile.display_name}
                {!rosterOnly && <VerifiedBadge className="ml-1.5 w-[18px] h-[18px] align-[-2px]" />}
              </h1>
              {batchName && <div className="text-xs sm:text-sm text-slate-400 font-medium">{batchName}</div>}
              {!rosterOnly && profile.current_job_title && (
                <div className="text-sm text-slate-200 leading-snug break-words">{profile.current_job_title}</div>
              )}
              {!rosterOnly && profile.current_organization_name && (
                <button
                  type="button"
                  onClick={openCompany}
                  className="flex items-start gap-1.5 text-left text-xs sm:text-sm text-slate-300 hover:text-brand-300 transition-colors min-w-0 cursor-pointer"
                >
                  <CompanyLogo companyName={profile.current_organization_name} size="sm" />
                  <span className="min-w-0 break-words leading-5">{profile.current_organization_name}</span>
                </button>
              )}
            </div>
          </div>
        </div>
        <MembersOnlyCard
          onNavigate={onNavigate}
          title="Log in to see the full profile"
          message={`${profile.display_name}'s career history, education, contact details and links are visible to IBA members. Join or log in to see them.`}
        />
      </div>
    );
  }

  return (
    <div className="w-full max-w-4xl mx-auto px-3 sm:px-6 lg:px-8 py-2.5 sm:py-3.5 flex flex-col justify-start animate-in fade-in duration-200">
      {navBar}

      {/* 2. Canonical Profile Display matching Live Preview */}
      <AlumniProfileDisplay
        data={{
          profile,
          batch,
          employment,
          education,
          activities,
          skills,
          interests,
          socials,
          jobFunction,
        }}
        isPreview={false}
        enlargePhoto
        contactSlot={
          <ContactInfo
            name={profile.display_name}
            notSignedUp={rosterOnly}
            email={profile.private_email}
            phone={profile.phone}
            phoneIsWhatsapp={profile.phone_is_whatsapp}
            canSee={fullDirectory}
            loading={contactLoading}
            onNavigate={onNavigate}
            profileId={profile.id}
            facebookUrl={(socials || []).find((s: { platform?: string; url?: string }) => s.platform?.toLowerCase().includes('facebook') && s.url?.trim())?.url}
            batchName={batch?.name}
            photoUrl={profile.avatar_url || undefined}
            role={profile.current_job_title || profile.current_organization_name ? { title: profile.current_job_title || null, organization: profile.current_organization_name || null } : null}
          />
        }
        onSelectBatch={onSelectBatch}
        onSelectCompany={onSelectCompany}
        onSelectRole={onSelectRole}
        onSuggestRole={fullDirectory ? () => {
          const me = getStudentSession();
          if (me) {
            setSuggesterName((name) => name || me.displayName || '');
            setSuggesterEmail((email) => email || me.email || '');
          }
          setSuggestOpen(true);
          setSuggestSent(false);
        } : undefined}
      />

      {fullDirectory && suggestOpen && (
        <ModalPortal>
        <div
          className="fixed inset-0 z-[80] flex items-center justify-center overflow-y-auto bg-black/70 backdrop-blur-sm p-4"
          onClick={(event) => { if (event.target === event.currentTarget) setSuggestOpen(false); }}
          onKeyDown={(event) => { if (event.key === 'Escape') setSuggestOpen(false); }}
          role="dialog"
          aria-modal="true"
          aria-label="Suggest a role update"
        >
        <form onSubmit={submitSuggestion} className="relative my-auto w-full max-w-lg rounded-2xl border border-brand-500/30 bg-[#0F0F11] p-5 space-y-3 shadow-2xl">
          <button type="button" onClick={() => setSuggestOpen(false)} aria-label="Close" className="absolute top-3 right-3 p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 cursor-pointer">
            <X className="w-4 h-4" />
          </button>
          <h2 className="text-sm font-bold text-white pr-8">Suggest a role update</h2>
          <p className="text-[11px] text-slate-400">
            This does not change {profile.display_name}&apos;s profile until an admin approves it. Approved roles appear in their history and on that company profile.
          </p>
          {suggestSent ? (
            <p className="text-xs text-emerald-300">Suggestion sent for admin review.</p>
          ) : (
            <>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <input required value={suggesterName} onChange={(event) => setSuggesterName(event.target.value)} placeholder="Your name" className="bg-slate-900 border border-slate-800 rounded-lg px-3 py-2 text-xs text-white" />
                <input required type="email" value={suggesterEmail} onChange={(event) => setSuggesterEmail(event.target.value)} placeholder="Your email" className="bg-slate-900 border border-slate-800 rounded-lg px-3 py-2 text-xs text-white" />
                <input required value={suggestedCompany} onChange={(event) => setSuggestedCompany(event.target.value)} list="suggest-companies" placeholder="Company" className="bg-slate-900 border border-slate-800 rounded-lg px-3 py-2 text-xs text-white" />
                <input required value={suggestedTitle} onChange={(event) => setSuggestedTitle(event.target.value)} placeholder="Role title" className="bg-slate-900 border border-slate-800 rounded-lg px-3 py-2 text-xs text-white" />
                <select value={suggestedType} onChange={(event) => setSuggestedType(event.target.value as EmploymentType)} className="bg-slate-900 border border-slate-800 rounded-lg px-3 py-2 text-xs text-white">
                  <option value="campus_ambassador">Campus ambassador</option>
                  <option value="contract">Contract</option>
                  <option value="full_time">Full-time</option>
                  <option value="internship">Internship</option>
                  <option value="part_time">Part-time</option>
                </select>
                <input value={suggestedStart} onChange={(event) => setSuggestedStart(event.target.value)} placeholder="Start year" className="bg-slate-900 border border-slate-800 rounded-lg px-3 py-2 text-xs text-white" />
              </div>
              <datalist id="suggest-companies">
                {sortByLabel(organizations, (org) => org.name).map((org) => <option key={org.id} value={org.name} />)}
              </datalist>
              <button type="submit" className="px-4 py-2 rounded-lg bg-brand-600 text-white text-xs font-semibold cursor-pointer">
                Send for approval
              </button>
            </>
          )}
        </form>
        </div>
        </ModalPortal>
      )}
      <CorrectionsPanel type="profile" targetKey={profile.slug || slug} label={profile.display_name} />
    </div>
  );
};
