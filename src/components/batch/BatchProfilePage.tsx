import React, { useMemo, useState } from 'react';
import { useLiveRecords } from '../../hooks/useLiveRecords';
import { ArrowLeft, Users, Search, ExternalLink, MapPin, Briefcase } from 'lucide-react';
import { batchAnalyticsService } from '../../services/batch-analytics-service';
import { profileService } from '../../services/profile-service';
import { BatchHeader } from './BatchHeader';
import { BatchStats } from './BatchStats';
import { OrganizationDistribution } from './OrganizationDistribution';
import { LocationDistribution } from './LocationDistribution';

import { useFullDirectory } from '../../lib/directory-access';
import { VerifiedBadge } from '../shared/VerifiedBadge';

interface BatchProfilePageProps {
  batchCode: string;
  onBack: () => void;
  onSelectCompany: (slug: string) => void;
  onSelectProfile?: (slug: string) => void;
}

export const BatchProfilePage: React.FC<BatchProfilePageProps> = ({
  batchCode,
  onBack,
  onSelectCompany,
  onSelectProfile
}) => {
  const fullDirectory = useFullDirectory();
  const liveTick = useLiveRecords();
  const analytics = useMemo(
    () => batchAnalyticsService.getBatchAnalytics(batchCode),
    [batchCode, liveTick]
  );
  const [alumniSearch, setAlumniSearch] = useState('');
  const [showAllMembers, setShowAllMembers] = useState(false);

  if (!analytics) {
    return (
      <div className="max-w-4xl mx-auto px-4 py-16 text-center animate-in fade-in duration-200">
        <div className="bg-[#070D1F]/90 border border-slate-800 rounded-2xl p-8 max-w-md mx-auto">
          <h2 className="text-xl font-bold text-white mb-2">Batch Not Found</h2>
          <p className="text-xs text-slate-400 mb-6">
            That batch could not be located in the directory.
          </p>
          <button
            onClick={onBack}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-xs font-semibold transition-colors cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" /> Back to Batches
          </button>
        </div>
      </div>
    );
  }

  // Fetch all alumni records belonging to this batch
  const members = profileService.getFullRecordsByBatch(analytics.batchId);
  
  const filteredMembers = members.filter(m => {
    if (!alumniSearch) return true;
    const q = alumniSearch.toLowerCase();
    return (
      m.profile.display_name.toLowerCase().includes(q) ||
      m.profile.current_job_title?.toLowerCase().includes(q) ||
      m.profile.current_organization_name?.toLowerCase().includes(q) ||
      m.profile.location_city?.toLowerCase().includes(q) ||
      m.profile.location_country?.toLowerCase().includes(q)
    );
  });

  const displayedMembers = showAllMembers ? filteredMembers : filteredMembers.slice(0, 6);

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-10 animate-in fade-in duration-200">
      {/* 1. Page Intro / Header */}
      <BatchHeader
        batchName={analytics.batchName}
        description={analytics.description}
        onBack={onBack}
      />

      {/* 2. Batch Summary Stat Cards */}
      <BatchStats
        totalAlumni={analytics.totalAlumni}
        totalOrganizations={analytics.totalOrganizations}
        totalCountries={analytics.totalCountries}
      />

      {/* 3. Section 1 — Where the batch works */}
      <OrganizationDistribution
        batchName={analytics.batchName}
        organizations={analytics.topOrganizations}
        onSelectCompany={onSelectCompany}
      />

      {/* 4. Section 2 — Locations */}
      <LocationDistribution
        batchName={analytics.batchName}
        locations={analytics.locations}
      />

      {/* 5. Section 3 — Cohort Alumni Members Directory */}
      {members.length > 0 && onSelectProfile && (
        <div className="bg-[#070D1F]/90 border border-blue-500/20 rounded-2xl p-6 sm:p-8 backdrop-blur-md shadow-[0_8px_32px_-10px_rgba(0,0,0,0.6)]">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6">
            <div>
              <div className="flex items-center gap-2">
                <Users className="w-5 h-5 text-blue-400" />
                <h2 className="text-xl sm:text-2xl font-bold text-white tracking-tight">
                  {analytics.batchName} Alumni Members
                </h2>
              </div>
              <p className="text-xs sm:text-sm text-slate-400 mt-1">
                Browse verified alumni from this graduating cohort ({members.length} total)
              </p>
            </div>

            {/* Quick Member Filter */}
            <div className="relative w-full sm:w-64">
              <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-500" />
              <input
                type="text"
                value={alumniSearch}
                onChange={(e) => setAlumniSearch(e.target.value)}
                placeholder="Filter cohort members..."
                className="w-full bg-[#050B18] border border-slate-800 rounded-xl pl-9 pr-3 py-2 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-blue-500 transition-colors"
              />
            </div>
          </div>

          {filteredMembers.length === 0 ? (
            <div className="text-center py-8 text-slate-400 text-xs">
              No alumni found matching "{alumniSearch}"
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
              {displayedMembers.map((record) => (
                <div
                  key={record.profile.id}
                  onClick={() => onSelectProfile(record.profile.slug)}
                  className="w-full min-w-0 bg-[#091124]/70 border border-slate-800/80 hover:border-blue-500/40 rounded-xl p-3.5 flex items-center justify-between gap-3 group cursor-pointer transition-all hover:bg-[#0B152E]"
                >
                  <div className="flex items-center gap-3 min-w-0 flex-1">
                    {record.profile.avatar_url ? (
                    <img
                      src={record.profile.avatar_url}
                      alt=""
                      className="w-10 h-10 rounded-full object-cover border border-slate-700/80 flex-shrink-0"
                      loading="lazy"
                      decoding="async"
                    />
                    ) : (
                    <div className="w-10 h-10 rounded-full bg-blue-700 text-white text-xs font-semibold flex items-center justify-center flex-shrink-0">
                      {record.profile.display_name.charAt(0)}
                    </div>
                    )}
                    <div className="min-w-0 flex-1">
                      <div className="text-xs font-semibold leading-snug text-white group-hover:text-blue-300 transition-colors break-words">
                        {record.profile.display_name}
                        <VerifiedBadge className="ml-1 w-3.5 h-3.5 align-[-2px]" />
                      </div>
                      <div className="text-[11px] text-slate-400 flex items-start gap-1.5 mt-0.5">
                        <Briefcase className="w-3 h-3 mt-0.5 text-slate-500 flex-shrink-0" />
                        <span className="min-w-0 break-words">
                          {fullDirectory
                            ? `${record.profile.current_job_title || 'Alumnus'} • ${record.profile.current_organization_name || 'Enterprise'}`
                            : (record.profile.current_organization_name || 'Company not listed')}
                        </span>
                      </div>
                      {fullDirectory && record.profile.location_city && (
                        <div className="text-[10px] text-slate-500 truncate flex items-center gap-1 mt-0.5">
                          <MapPin className="w-2.5 h-2.5 text-slate-500 flex-shrink-0" />
                          <span>{record.profile.location_city}, {record.profile.location_country || 'Bangladesh'}</span>
                        </div>
                      )}
                    </div>
                  </div>

                  <div className="text-slate-500 group-hover:text-blue-400 group-hover:translate-x-0.5 transition-all flex-shrink-0">
                    <ExternalLink className="w-4 h-4" />
                  </div>
                </div>
              ))}
            </div>
          )}

          {filteredMembers.length > 6 && (
            <div className="text-center mt-5 pt-3 border-t border-slate-800/60">
              <button
                onClick={() => setShowAllMembers(!showAllMembers)}
                className="text-xs font-semibold text-blue-400 hover:text-blue-300 transition-colors cursor-pointer"
              >
                {showAllMembers
                  ? `Show Fewer (${displayedMembers.length} displayed)`
                  : `View All ${filteredMembers.length} Alumni in ${analytics.batchName} →`}
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
