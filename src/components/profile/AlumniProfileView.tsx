import React from 'react';
import { 
  ArrowLeft, 
  ChevronLeft, 
  ChevronRight 
} from 'lucide-react';
import { profileService } from '../../services/profile-service';
import { batchService } from '../../services/batch-service';
import { customFieldService } from '../../services/custom-field-service';
import { AlumniProfileDisplay } from './AlumniProfileDisplay';

interface AlumniProfileViewProps {
  slug: string;
  onBack: () => void;
  onSelectBatch: (code: string) => void;
  onSelectCompany: (slug: string) => void;
  onSelectProfile?: (slug: string) => void;
}

export const AlumniProfileView: React.FC<AlumniProfileViewProps> = ({
  slug,
  onBack,
  onSelectBatch,
  onSelectCompany,
  onSelectProfile
}) => {
  // Retrieve full record; fallback gracefully
  let record = profileService.getFullRecordBySlug(slug);
  if (!record && slug) {
    const all = profileService.getAllProfiles();
    const fallback = all.find(p => p.id === slug || p.slug === slug) || all[0];
    if (fallback) {
      record = profileService.getFullRecordById(fallback.id);
    }
  }

  // Previous and next alumni list for quick header pagination
  const allProfiles = profileService.getAllProfiles();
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
            The requested alumni profile slug does not exist or has been made private.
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
  const batch = batchService.getBatchById(profile.batch_id);

  // Extract Student ID from batch_member_id (e.g. bm-mock-03042 -> 03042)
  const studentId = profile.batch_member_id 
    ? profile.batch_member_id.replace(/^bm-(?:mock-)?/, '') 
    : (batch ? `${batch.code.replace('BB', '0')}042` : '03042');

  // Flexible profile attributes backed by custom_fields & profile_field_values
  const skills = customFieldService.getSkills(profile.id);
  const interests = customFieldService.getInterests(profile.id);
  const customJourney = customFieldService.getIBAJourney(profile.id);
  const activities = customJourney.length > 0 ? customJourney : (record.activities || []);
  const jobFunction = customFieldService.getJobFunction(profile.id) || 'Marketing';

  return (
    <div className="w-full max-w-7xl mx-auto px-3 sm:px-6 lg:px-8 py-2.5 sm:py-3.5 flex flex-col justify-start animate-in fade-in duration-200">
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
          studentId
        }}
        isPreview={false}
        onSelectBatch={onSelectBatch}
        onSelectCompany={onSelectCompany}
      />
    </div>
  );
};
