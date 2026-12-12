import React from 'react';
import { ArrowRight, MapPin } from 'lucide-react';
import { CompanyLogo } from './CompanyLogo';
import { isVerifiedProfile, VerifiedBadge } from './VerifiedBadge';
import { AlumniProfile } from '../../types/database.types';
import { useFullDirectory } from '../../lib/directory-access';

interface DirectoryPersonCardProps {
  profile: AlumniProfile;
  /** Batch line under the name; omitted when not given. */
  batchLabel?: string;
  selected?: boolean;
  onClick: () => void;
}

/** One person in a directory list: a full card for signed-up profiles, the name only for roster names. */
export const DirectoryPersonCard: React.FC<DirectoryPersonCardProps> = ({
  profile,
  batchLabel,
  selected = false,
  onClick
}) => {
  const verified = profile.is_verified !== false;
  // Public cards show name, batch, role and organization only; the rest is for members.
  const fullDirectory = useFullDirectory();

  return (
    <div
      onClick={onClick}
      className={`w-full min-w-0 rounded-2xl p-2.5 sm:p-3.5 transition-all duration-200 cursor-pointer flex items-center justify-between gap-2 sm:gap-5 group select-none ${
        selected
          ? 'bg-[#0F0F11]/90 border border-brand-500/60 shadow-[0_0_25px_-5px_rgba(59,130,246,0.32)]'
          : 'bg-[#0F0F11]/90 border border-slate-800/80 hover:border-brand-500/40 hover:bg-[#18181B]/80 shadow-md shadow-black/25'
      }`}
    >
      {!verified ? (
        /* Names that have not signed up yet: the name only. */
        <h2 className="min-w-0 flex-1 break-words px-1 py-1.5 sm:p-1.5 text-base sm:text-lg font-bold leading-snug tracking-tight transition-colors group-hover:text-brand-300 text-slate-300">
          {profile.official_name || profile.display_name}
        </h2>
      ) : (
      /* Left Content Area: Profile Image + Structured Info */
      <div className="flex items-stretch gap-3 sm:gap-5 min-w-0 flex-1">
        {/* Profile Photo: fills the card's height */}
        <div className="w-[84px] sm:w-28 min-h-[84px] sm:min-h-28 self-stretch rounded-xl overflow-hidden flex-shrink-0 bg-slate-800 border border-slate-700/60 relative">
          {profile.avatar_url ? (
            <img
              src={profile.avatar_url}
              alt={profile.display_name}
              className="absolute inset-0 w-full h-full object-cover object-top"
              loading="lazy"
              decoding="async"
            />
          ) : (
            <div className="absolute inset-0 bg-gradient-to-tr from-brand-900 to-indigo-900 flex items-center justify-center font-bold text-white text-xl sm:text-2xl font-mono">
              {profile.display_name.charAt(0)}
            </div>
          )}
        </div>

        {/* Structured Information Block */}
        <div className="min-w-0 flex-1 self-center py-1 space-y-0.5 sm:space-y-1">
          {/* Full official name + verified badge */}
          <h2 className="break-words text-[15px] sm:text-lg font-bold leading-snug text-white group-hover:text-brand-300 transition-colors tracking-tight">
            {profile.official_name || profile.display_name}
            {isVerifiedProfile(profile) && <VerifiedBadge className="ml-1.5 w-4 h-4 sm:w-[18px] sm:h-[18px] align-[-2px]" />}
          </h2>

          {/* Batch */}
          {batchLabel && (
            <div className="text-xs text-slate-400 font-medium">
              {batchLabel}
            </div>
          )}

          {profile.current_job_title && (
            <div className="text-xs sm:text-sm text-slate-300 font-normal leading-snug break-words">
              {profile.current_job_title}
            </div>
          )}

          {/* Company with logo (omitted cleanly if missing) */}
          {profile.current_organization_name && (
            <div className="flex items-start gap-1.5 text-xs text-slate-300 font-normal pt-0.5 min-w-0">
              <CompanyLogo companyName={profile.current_organization_name} size="sm" />
              <span className="min-w-0 break-words leading-5">{profile.current_organization_name}</span>
            </div>
          )}

          {/* Location (omitted cleanly if missing) */}
          {fullDirectory && (profile.location_city || (profile.location_country && profile.location_country !== 'Bangladesh')) && (
            <div className="flex items-center gap-1.5 text-xs text-slate-400 font-normal pt-0.5 min-w-0">
              <MapPin className="w-3.5 h-3.5 text-slate-500 stroke-[2] flex-shrink-0" />
              <span className="min-w-0 break-words">
                {[profile.location_city, profile.location_country && profile.location_country !== 'Bangladesh' ? profile.location_country : '']
                  .filter(Boolean)
                  .join(', ')}
              </span>
            </div>
          )}
        </div>
      </div>
      )}

      {/* Far Right Action Button: Circular Arrow */}
      <div className="flex-shrink-0">
        <div
          className={`w-7 h-7 sm:w-10 sm:h-10 rounded-full flex items-center justify-center transition-all ${
            selected
              ? 'bg-[#157F4A] text-white shadow-lg shadow-brand-600/35'
              : 'bg-[#18181B] border border-slate-700/70 text-slate-400 group-hover:bg-[#157F4A] group-hover:text-white group-hover:border-transparent'
          }`}
        >
          <ArrowRight className="w-3.5 h-3.5 sm:w-4 sm:h-4 stroke-[2.5]" />
        </div>
      </div>
    </div>
  );
};
