import React, { useMemo, useState } from 'react';
import { useLiveRecords } from '../../hooks/useLiveRecords';
import { ArrowLeft, Users, Search } from 'lucide-react';
import { batchAnalyticsService } from '../../services/batch-analytics-service';
import { profileService } from '../../services/profile-service';
import { BatchHeader } from './BatchHeader';
import { BatchStats } from './BatchStats';
import { OrganizationDistribution } from './OrganizationDistribution';
import { LocationDistribution } from './LocationDistribution';
import { DirectoryPersonCard } from '../shared/DirectoryPersonCard';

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
  const liveTick = useLiveRecords();
  const analytics = useMemo(
    () => batchAnalyticsService.getBatchAnalytics(batchCode),
    [batchCode, liveTick]
  );
  const [alumniSearch, setAlumniSearch] = useState('');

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

  // Everyone listed in this batch, like the directory: signed-up profiles, then names not signed up yet.
  const people = profileService.getDirectoryProfilesByBatch(analytics.batchId);
  const signedUp = people.filter((p) => p.is_verified !== false).length;

  // Profiles match on name, role, company and place; names not signed up yet match on name only.
  const query = alumniSearch.trim().toLowerCase();
  const filteredPeople = people.filter((p) => {
    if (!query) return true;
    const fields = p.is_verified === false
      ? [p.official_name, p.display_name]
      : [p.official_name, p.display_name, p.current_job_title, p.current_organization_name, p.location_city, p.location_country];
    return fields.some((field) => field?.toLowerCase().includes(query));
  });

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
        totalListed={analytics.totalListed}
        signedUp={signedUp}
        totalOrganizations={analytics.totalOrganizations}
        totalCountries={analytics.totalCountries}
      />

      {/* 3. Section 1 — Where the batch works (signed-up profiles only) */}
      {analytics.topOrganizations.length > 0 && (
        <OrganizationDistribution
          batchName={analytics.batchName}
          organizations={analytics.topOrganizations}
          onSelectCompany={onSelectCompany}
        />
      )}

      {/* 4. Section 2 — Locations */}
      {analytics.locations.length > 0 && (
        <div className="mb-6 sm:mb-8">
          <LocationDistribution
            batchName={analytics.batchName}
            locations={analytics.locations}
          />
        </div>
      )}

      {/* 5. Section 3 — Everyone listed in the batch */}
      {people.length > 0 && onSelectProfile && (
        <div className="bg-[#070D1F]/90 border border-blue-500/20 rounded-2xl p-4 sm:p-8 backdrop-blur-md shadow-[0_8px_32px_-10px_rgba(0,0,0,0.6)]">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6">
            <div>
              <div className="flex items-center gap-2">
                <Users className="w-5 h-5 text-blue-400" />
                <h2 className="text-xl sm:text-2xl font-bold text-white tracking-tight">
                  {analytics.batchName} people
                </h2>
              </div>
              <p className="text-xs sm:text-sm text-slate-400 mt-1">
                {people.length} listed · {signedUp} signed up · {people.length - signedUp} not signed up yet
              </p>
            </div>

            {/* Quick Member Filter */}
            <div className="relative w-full sm:w-64">
              <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-500" />
              <input
                type="text"
                value={alumniSearch}
                onChange={(e) => setAlumniSearch(e.target.value)}
                placeholder="Filter people in this batch..."
                className="w-full bg-[#050B18] border border-slate-800 rounded-xl pl-9 pr-3 py-2 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-blue-500 transition-colors"
              />
            </div>
          </div>

          {filteredPeople.length === 0 ? (
            <div className="text-center py-8 text-slate-400 text-xs">
              No one found matching "{alumniSearch}"
            </div>
          ) : (
            <div className="space-y-3.5 sm:space-y-4 w-full min-w-0">
              {filteredPeople.map((profile) => (
                <DirectoryPersonCard
                  key={profile.id}
                  profile={profile}
                  onClick={() => onSelectProfile(profile.slug)}
                />
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
};
