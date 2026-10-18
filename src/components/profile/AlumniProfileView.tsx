import React, { useState } from 'react';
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
import { useFullDirectory } from '../../lib/directory-access';
import { AlumniProfileDisplay } from './AlumniProfileDisplay';
import { JoinOrLoginPanel } from '../shared/MembersOnlyGate';
import { ContactInfo } from './ContactInfo';
import { AppTab } from '../../lib/router';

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
        <div className="bg-[#070D1F]/90 border border-slate-800 rounded-2xl p-8 max-w-md mx-auto">
          <h2 className="text-lg font-bold text-white mb-2">Profile Not Found</h2>
          <p className="text-xs text-slate-400 mb-6">
            This profile link does not exist or the profile has been made private.
          </p>
          <button
            onClick={onBack}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#0066FF] hover:bg-blue-600 text-white text-xs font-semibold transition-colors cursor-pointer"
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

  return (
    <div className={`w-full max-w-7xl mx-auto px-3 sm:px-6 lg:px-8 py-2.5 sm:py-3.5 flex flex-col justify-start animate-in fade-in duration-200 ${rosterOnly && !fullDirectory ? 'pb-56 sm:pb-3.5' : ''}`}>
      {/* 1. Header Navigation Bar: Back link + subtle Prev/Next controls */}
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
            className="w-7 h-7 rounded-lg bg-slate-900/80 border border-slate-800 text-slate-300 hover:text-white hover:border-blue-500/50 hover:bg-slate-800/90 disabled:opacity-30 disabled:pointer-events-none flex items-center justify-center transition-all cursor-pointer"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>
          <button
            onClick={() => nextProfile && onSelectProfile && onSelectProfile(nextProfile.slug)}
            disabled={!nextProfile || !onSelectProfile}
            title={nextProfile ? `Next: ${nextProfile.display_name}` : 'Last profile'}
            className="w-7 h-7 rounded-lg bg-slate-900/80 border border-slate-800 text-slate-300 hover:text-white hover:border-blue-500/50 hover:bg-slate-800/90 disabled:opacity-30 disabled:pointer-events-none flex items-center justify-center transition-all cursor-pointer"
          >
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* 2. Canonical Profile Display matching Live Preview */}
      <div className={rosterOnly && !fullDirectory ? 'flex flex-col sm:flex-row sm:items-start gap-4' : ''}>
      <div className={rosterOnly && !fullDirectory ? 'flex-1 min-w-0' : ''}>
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
        contactSlot={
          <ContactInfo
            email={profile.private_email}
            phone={profile.phone}
            canSee={fullDirectory}
            onNavigate={onNavigate}
          />
        }
        onSelectBatch={onSelectBatch}
        onSelectCompany={onSelectCompany}
        onSelectRole={onSelectRole}
        onSuggestRole={fullDirectory ? () => {
          setSuggestOpen(true);
          setSuggestSent(false);
        } : undefined}
      />
      </div>

      {rosterOnly && !fullDirectory && (
        <JoinOrLoginPanel
          onNavigate={onNavigate}
          message={`${profile.display_name} hasn't signed up yet. Are you an IBA alumnus? Join the directory or log in.`}
        />
      )}
      </div>

      {fullDirectory && suggestOpen && (
        <form onSubmit={submitSuggestion} className="mt-4 max-w-xl rounded-2xl border border-blue-500/30 bg-[#070D1F] p-5 space-y-3">
          <h2 className="text-sm font-bold text-white">Suggest a role update</h2>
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
              <button type="submit" className="px-4 py-2 rounded-lg bg-blue-600 text-white text-xs font-semibold cursor-pointer">
                Send for approval
              </button>
            </>
          )}
        </form>
      )}
    </div>
  );
};
