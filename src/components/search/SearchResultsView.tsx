import React, { useEffect, useState, useMemo } from 'react';
import { useLiveRecords } from '../../hooks/useLiveRecords';
import { ArrowLeft, ArrowRight, MapPin, ChevronDown, Search, X } from 'lucide-react';
import { profileService } from '../../services/profile-service';
import { batchService } from '../../services/batch-service';
import { CompanyLogo } from '../shared/CompanyLogo';
import { AlumniProfile } from '../../types/database.types';
import { AppTab, pathForRoute } from '../../lib/router';
import { VerifiedBadge } from '../shared/VerifiedBadge';

interface SearchResultsViewProps {
  searchQuery?: string;
  onBackToSearch: () => void;
  onSelectProfile: (slug: string) => void;
  onNavigate: (tab: AppTab, param?: string) => void;
}

export const SearchResultsView: React.FC<SearchResultsViewProps> = ({
  searchQuery = '',
  onBackToSearch,
  onSelectProfile,
  onNavigate
}) => {
  const [sortBy, setSortBy] = useState<'relevance' | 'batch_desc' | 'batch_asc' | 'name'>('relevance');
  const [activeProfileId, setActiveProfileId] = useState<string>('');
  const liveTick = useLiveRecords();
  // The search box filters as you type; the URL (?q=) follows without adding history entries.
  const [searchText, setSearchText] = useState(searchQuery);
  useEffect(() => setSearchText(searchQuery), [searchQuery]);
  const updateSearch = (value: string) => {
    setSearchText(value);
    window.history.replaceState({}, '', pathForRoute('directory', value));
  };

  useEffect(() => {
    void profileService.syncFromSupabase();
  }, []);

  const batches = batchService.getAllBatches();

  // Query profiles using profileService filter
  const query = searchText.trim();

  const results: AlumniProfile[] = useMemo(() => {
    // Profiles match on name, company, role and place; names not signed up yet match on name only.
    const verified = !query ? profileService.getAllProfiles() : profileService.filterDirectory({ query });
    const list = [...verified, ...profileService.searchRosterByName(query)];

    // Sorting. Relevance keeps verified members first.
    const batchNumber = (profile: AlumniProfile) => batches.find(b => b.id === profile.batch_id)?.batch_number ?? Number.MAX_SAFE_INTEGER;
    const byName = (a: AlumniProfile, b: AlumniProfile) => a.display_name.localeCompare(b.display_name);
    const sorted = [...list];
    if (sortBy === 'name') {
      sorted.sort(byName);
    } else if (sortBy === 'batch_asc') {
      sorted.sort((a, b) => batchNumber(a) - batchNumber(b) || byName(a, b));
    } else if (sortBy === 'batch_desc') {
      sorted.sort((a, b) => batchNumber(b) - batchNumber(a) || byName(a, b));
    }

    return sorted;
  }, [query, sortBy, liveTick]);

  return (
    <div className="w-full max-w-4xl mx-auto px-3.5 sm:px-6 lg:px-8 py-5 sm:py-10 animate-in fade-in duration-200">
      {/* 1. Back to search */}
      <div className="mb-6">
        <button
          onClick={onBackToSearch}
          className="inline-flex items-center gap-2 text-xs font-medium text-slate-400 hover:text-white transition-colors cursor-pointer group"
        >
          <ArrowLeft className="w-3.5 h-3.5 stroke-[2] group-hover:-translate-x-1 transition-transform" />
          <span>Back to search</span>
        </button>
      </div>

      {/* 2. Heading Row: Title + count on left, Sort on right */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-7">
        <div>
          <h1 className="text-3xl sm:text-4xl font-extrabold text-white tracking-tight">
            {query ? 'Search results' : 'Directory'}
          </h1>
          <p className="text-sm text-slate-400 mt-1 font-normal">
            {query ? (
              <>
                {results.length} people found for <span className="text-[#38BDF8] font-medium">"{query}"</span>
              </>
            ) : (
              <>{results.length} alumni in the directory</>
            )}
          </p>
        </div>

        {/* Sort by Dropdown */}
        <div className="flex items-center gap-2.5 self-start sm:self-auto">
          <span className="text-xs text-slate-400 font-medium">Sort by</span>
          <div className="relative">
            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as any)}
              className="appearance-none bg-[#090F1E] border border-slate-700/80 hover:border-slate-600 rounded-lg pl-3 pr-8 py-2 text-xs font-medium text-white focus:outline-none focus:border-blue-500 cursor-pointer transition-colors shadow-sm"
            >
              <option value="batch_asc">Batch (Earliest)</option>
              <option value="batch_desc">Batch (Latest)</option>
              <option value="name">Name (A–Z)</option>
              <option value="relevance">Relevance</option>
            </select>
            <ChevronDown className="w-3.5 h-3.5 text-slate-400 absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          </div>
        </div>
      </div>

      {/* Search box */}
      <form
        role="search"
        onSubmit={(event) => event.preventDefault()}
        className="relative mb-5"
      >
        <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500" />
        <input
          type="search"
          value={searchText}
          onChange={(event) => updateSearch(event.target.value)}
          placeholder="Search by name, company, role, or place"
          aria-label="Search the directory"
          className="w-full rounded-xl border border-slate-700/80 bg-[#090F1E] py-2.5 pl-10 pr-10 text-sm text-white placeholder-slate-500 shadow-sm transition-colors focus:border-blue-500 focus:outline-none [&::-webkit-search-cancel-button]:hidden"
        />
        {searchText && (
          <button
            type="button"
            onClick={() => updateSearch('')}
            aria-label="Clear search"
            className="absolute right-2.5 top-1/2 flex h-6 w-6 -translate-y-1/2 items-center justify-center rounded-full text-slate-400 hover:bg-slate-800 hover:text-white cursor-pointer"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        )}
      </form>

      {/* 3. Single Full-Width Results Column */}
      <div className="space-y-3.5 sm:space-y-4 w-full min-w-0">
        {results.map((alumnus, idx) => {
          const batch = batches.find(b => b.id === alumnus.batch_id);
          const verified = alumnus.is_verified !== false;
          const isSelected = alumnus.id === activeProfileId || (idx === 0 && !activeProfileId);

          return (
            <div
              key={alumnus.id}
              onClick={() => {
                setActiveProfileId(alumnus.id);
                onSelectProfile(alumnus.slug);
              }}
              className={`w-full min-w-0 rounded-2xl p-3.5 sm:p-5 transition-all duration-200 cursor-pointer flex items-center justify-between gap-3 sm:gap-6 group select-none ${
                isSelected
                  ? 'bg-[#08122A]/90 border border-blue-500/60 shadow-[0_0_25px_-5px_rgba(59,130,246,0.32)]'
                  : 'bg-[#070D1F]/75 border border-slate-800/80 hover:border-blue-500/40 hover:bg-[#0B1530]/80 shadow-md shadow-black/25'
              }`}
            >
              {!verified ? (
                /* Names that have not signed up yet: the name only. */
                <h2 className={`min-w-0 flex-1 break-words text-base sm:text-lg font-bold leading-snug tracking-tight transition-colors group-hover:text-blue-300 ${verified ? 'text-white' : 'text-slate-300'}`}>
                  {alumnus.official_name || alumnus.display_name}
                  {verified && <VerifiedBadge className="ml-1.5 w-4 h-4 sm:w-[18px] sm:h-[18px] align-[-2px]" />}
                </h2>
              ) : (
              /* Left Content Area: Profile Image + Structured Info */
              <div className="flex items-center gap-3 sm:gap-5 min-w-0 flex-1">
                {/* Profile Photo */}
                <div className="w-14 h-14 sm:w-22 sm:h-22 rounded-xl overflow-hidden flex-shrink-0 bg-slate-800 border border-slate-700/60 relative">
                  {alumnus.avatar_url ? (
                    <img
                      src={alumnus.avatar_url}
                      alt={alumnus.display_name}
                      className="w-full h-full object-cover object-top"
                      loading="lazy"
                      decoding="async"
                    />
                  ) : (
                    <div className="w-full h-full bg-gradient-to-tr from-blue-900 to-indigo-900 flex items-center justify-center font-bold text-white text-xl sm:text-2xl font-mono">
                      {alumnus.display_name.charAt(0)}
                    </div>
                  )}
                </div>

                {/* Structured Information Block */}
                <div className="min-w-0 flex-1 space-y-0.5 sm:space-y-1">
                  {/* Full official name + verified badge */}
                  <h2 className="break-words text-[15px] sm:text-lg font-bold leading-snug text-white group-hover:text-blue-300 transition-colors tracking-tight">
                    {alumnus.official_name || alumnus.display_name}
                    <VerifiedBadge className="ml-1.5 w-4 h-4 sm:w-[18px] sm:h-[18px] align-[-2px]" />
                  </h2>

                  {/* Batch */}
                  <div className="text-xs text-slate-400 font-medium">
                    {batch ? batch.name : 'IBA Alumnus'}
                  </div>

                  {alumnus.current_job_title && (
                    <div className="text-xs sm:text-sm text-slate-300 font-normal leading-snug break-words">
                      {alumnus.current_job_title}
                    </div>
                  )}

                  {/* Company with logo (omitted cleanly if missing) */}
                  {alumnus.current_organization_name && (
                    <div className="flex items-start gap-1.5 text-xs text-slate-300 font-normal pt-0.5 min-w-0">
                      <CompanyLogo companyName={alumnus.current_organization_name} size="sm" />
                      <span className="min-w-0 break-words leading-5">{alumnus.current_organization_name}</span>
                    </div>
                  )}

                  {/* Location (omitted cleanly if missing) */}
                  {alumnus.location_city && (
                    <div className="flex items-center gap-1.5 text-xs text-slate-400 font-normal pt-0.5 min-w-0">
                      <MapPin className="w-3.5 h-3.5 text-slate-500 stroke-[2] flex-shrink-0" />
                      <span className="min-w-0 break-words">
                        {alumnus.location_city}
                        {alumnus.location_country && alumnus.location_country !== 'Bangladesh' ? `, ${alumnus.location_country}` : ''}
                      </span>
                    </div>
                  )}
                </div>
              </div>
              )}

              {/* Far Right Action Button: Circular Arrow */}
              <div className="flex-shrink-0">
                <div
                  className={`w-8 h-8 sm:w-11 sm:h-11 rounded-full flex items-center justify-center transition-all ${
                    isSelected
                      ? 'bg-[#0066FF] text-white shadow-lg shadow-blue-600/35'
                      : 'bg-[#0E172C] border border-slate-700/70 text-slate-400 group-hover:bg-[#0066FF] group-hover:text-white group-hover:border-transparent'
                  }`}
                >
                  <ArrowRight className="w-3.5 h-3.5 sm:w-4 sm:h-4 stroke-[2.5]" />
                </div>
              </div>
            </div>
          );
        })}

        {results.length === 0 && (
          <div className="glass-panel p-12 rounded-2xl text-center border border-slate-800">
            <p className="text-base text-slate-300 font-medium">
              {query ? `No alumni found matching "${query}"` : 'No alumni in the directory yet'}
            </p>
            <p className="text-xs text-slate-500 mt-1">
              {query
                ? 'Try searching by company (e.g. Unilever, BAT, bKash) or batch (e.g. BBA 03).'
                : 'Published alumni profiles will appear here.'}
            </p>
            {query && (
              <button
                onClick={() => updateSearch('')}
                className="mt-4 px-4 py-2 rounded-lg bg-blue-600 text-white text-xs font-semibold cursor-pointer"
              >
                Clear search
              </button>
            )}
          </div>
        )}
      </div>
    </div>
  );
};
