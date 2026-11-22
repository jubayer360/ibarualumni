import React, { useEffect, useState, useMemo } from 'react';
import { useLiveRecords } from '../../hooks/useLiveRecords';
import { ArrowLeft, ChevronDown, Search, X } from 'lucide-react';
import { profileService } from '../../services/profile-service';
import { batchService } from '../../services/batch-service';
import { AlumniProfile } from '../../types/database.types';
import { AppTab, pathForRoute } from '../../lib/router';
import { DirectoryPersonCard } from '../shared/DirectoryPersonCard';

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

  const batches = batchService.getAllBatches();

  // Query profiles using profileService filter
  const query = searchText.trim();

  const results: AlumniProfile[] = useMemo(() => {
    // Profiles match on name, company, role and place; names not signed up yet match on name only.
    const verified = !query ? profileService.getAllProfiles() : profileService.filterDirectory({ query });

    // Sorting. Relevance keeps verified members first, ranked by batch then name.
    const batchNumber = (profile: AlumniProfile) => batches.find(b => b.id === profile.batch_id)?.batch_number ?? Number.MAX_SAFE_INTEGER;
    const byName = (a: AlumniProfile, b: AlumniProfile) => a.display_name.localeCompare(b.display_name);
    const byBatchThenName = (a: AlumniProfile, b: AlumniProfile) => batchNumber(a) - batchNumber(b) || byName(a, b);
    const list = [...[...verified].sort(byBatchThenName), ...profileService.searchRosterByName(query)];
    const sorted = [...list];
    if (sortBy === 'name') {
      sorted.sort(byName);
    } else if (sortBy === 'batch_asc') {
      sorted.sort(byBatchThenName);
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
                {results.length} people found for <span className="text-[#3B82F6] font-medium">"{query}"</span>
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
              className="appearance-none bg-[#141416]/70 border border-slate-700/80 hover:border-slate-600 rounded-lg pl-3 pr-8 py-2 text-xs font-medium text-white focus:outline-none focus:border-brand-500 cursor-pointer transition-colors shadow-sm"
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
          className="w-full rounded-xl border border-slate-700/80 bg-[#141416]/70 py-2.5 pl-10 pr-10 text-sm text-white placeholder-slate-500 shadow-sm transition-colors focus:border-brand-500 focus:outline-none [&::-webkit-search-cancel-button]:hidden"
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
          return (
            <DirectoryPersonCard
              key={alumnus.id}
              profile={alumnus}
              batchLabel={batch ? batch.name : 'IBA Alumnus'}
              selected={alumnus.id === activeProfileId || (idx === 0 && !activeProfileId)}
              onClick={() => {
                setActiveProfileId(alumnus.id);
                onSelectProfile(alumnus.slug);
              }}
            />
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
                className="mt-4 px-4 py-2 rounded-lg bg-brand-600 text-white text-xs font-semibold cursor-pointer"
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
