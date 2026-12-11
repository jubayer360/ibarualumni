import React, { useEffect, useState, useMemo } from 'react';
import { useLiveRecords } from '../../hooks/useLiveRecords';
import { ArrowLeft, ArrowRight, ChevronDown, Search, X } from 'lucide-react';
import { profileService } from '../../services/profile-service';
import { batchService } from '../../services/batch-service';
import { AlumniProfile } from '../../types/database.types';
import { AppTab, pathForRoute } from '../../lib/router';
import { SECTORS, sectorOfRole } from '../../lib/sectors';
import { isVerifiedProfile, VerifiedBadge } from '../shared/VerifiedBadge';

interface SearchResultsViewProps {
  searchQuery?: string;
  onBackToSearch: () => void;
  onSelectProfile: (slug: string) => void;
  onNavigate: (tab: AppTab, param?: string) => void;
}

type SortBy = 'relevance' | 'batch_desc' | 'batch_asc' | 'name';

const fieldCls =
  'bg-slate-900 border border-slate-800 focus:border-brand-500/60 focus:outline-none rounded-lg text-white';

/** The Alumni page (/alumni, formerly /directories): everyone in a card grid, in the Ask Alumni style. */
export const SearchResultsView: React.FC<SearchResultsViewProps> = ({
  searchQuery = '',
  onBackToSearch,
  onSelectProfile,
}) => {
  const [sortBy, setSortBy] = useState<SortBy>('relevance');
  const [sector, setSector] = useState('');
  const [batchId, setBatchId] = useState('');
  const [working, setWorking] = useState(false);
  const liveTick = useLiveRecords();
  // The search box filters as you type; the URL (?q=) follows without adding history entries.
  const [searchText, setSearchText] = useState(searchQuery);
  useEffect(() => setSearchText(searchQuery), [searchQuery]);
  const updateSearch = (value: string) => {
    setSearchText(value);
    window.history.replaceState({}, '', pathForRoute('directory', value));
  };

  const batches = batchService.getAllBatches();
  const batchOf = (profile: AlumniProfile) => batches.find((b) => b.id === profile.batch_id);
  const query = searchText.trim();

  // Everyone matching the search, before the chip, batch and working filters.
  const matched: AlumniProfile[] = useMemo(() => {
    // Profiles match on name, company, role and place; names not signed up yet match on name only.
    const verified = !query ? profileService.getAllProfiles() : profileService.filterDirectory({ query });
    const batchNumber = (profile: AlumniProfile) => batchOf(profile)?.batch_number ?? Number.MAX_SAFE_INTEGER;
    const byName = (a: AlumniProfile, b: AlumniProfile) => a.display_name.localeCompare(b.display_name);
    const byBatchThenName = (a: AlumniProfile, b: AlumniProfile) => batchNumber(a) - batchNumber(b) || byName(a, b);
    // Relevance keeps signed-up members first, ranked by batch then name.
    const list = [...[...verified].sort(byBatchThenName), ...profileService.searchRosterByName(query)];
    if (sortBy === 'name') list.sort(byName);
    else if (sortBy === 'batch_asc') list.sort(byBatchThenName);
    else if (sortBy === 'batch_desc') list.sort((a, b) => batchNumber(b) - batchNumber(a) || byName(a, b));
    return list;
  }, [query, sortBy, liveTick]);

  const sectorCounts = useMemo(() => {
    const c: Record<string, number> = {};
    for (const p of matched) {
      const s = sectorOfRole(p.current_job_title, p.current_organization_name);
      if (s) c[s] = (c[s] || 0) + 1;
    }
    return c;
  }, [matched]);

  const batchOptions = useMemo(() => {
    const ids = new Set(matched.map((p) => p.batch_id).filter(Boolean));
    return batches.filter((b) => ids.has(b.id)).sort((a, b) => (b.batch_number ?? 0) - (a.batch_number ?? 0));
  }, [matched, liveTick]);

  const results = useMemo(
    () =>
      matched
        .filter((p) => !sector || sectorOfRole(p.current_job_title, p.current_organization_name) === sector)
        .filter((p) => !batchId || p.batch_id === batchId)
        .filter((p) => !working || !!(p.current_job_title || p.current_organization_name)),
    [matched, sector, batchId, working]
  );

  const filtering = !!(sector || batchId || working);
  const clearAll = () => {
    updateSearch('');
    setSector('');
    setBatchId('');
    setWorking(false);
  };

  return (
    <div className="w-full max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-5 sm:py-8 animate-in fade-in duration-200">
      <div className="mb-5">
        <button
          onClick={onBackToSearch}
          className="inline-flex items-center gap-2 text-xs font-medium text-slate-400 hover:text-white transition-colors cursor-pointer group"
        >
          <ArrowLeft className="w-3.5 h-3.5 stroke-[2] group-hover:-translate-x-1 transition-transform" />
          <span>Back to search</span>
        </button>
      </div>

      <div className="mb-5">
        <h1 className="text-3xl sm:text-4xl font-extrabold text-white tracking-tight">Alumni</h1>
        <p className="text-sm text-slate-400 mt-1">
          {query ? (
            <>
              {matched.length} people found for <span className="text-brand-300 font-medium">"{query}"</span>
            </>
          ) : (
            <>Everyone from IBA RU, batch by batch</>
          )}
        </p>
      </div>

      <div className="space-y-4">
        {/* Search */}
        <form role="search" onSubmit={(event) => event.preventDefault()} className="relative">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500" />
          <input
            type="search"
            value={searchText}
            onChange={(event) => updateSearch(event.target.value)}
            placeholder="Search by name, company, role or place"
            aria-label="Search alumni"
            className={`${fieldCls} w-full px-3 py-2 pl-9 pr-9 text-base sm:text-sm placeholder:text-slate-500 [&::-webkit-search-cancel-button]:hidden`}
          />
          {searchText && (
            <button
              type="button"
              onClick={() => updateSearch('')}
              aria-label="Clear search"
              className="absolute right-2 top-1/2 flex h-6 w-6 -translate-y-1/2 items-center justify-center rounded-full text-slate-400 hover:bg-slate-800 hover:text-white cursor-pointer"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          )}
        </form>

        {/* Filters */}
        <div className="space-y-2">
          {Object.keys(sectorCounts).length > 0 && (
            <div className="no-scrollbar -mx-4 px-4 sm:mx-0 sm:px-0 flex gap-1.5 overflow-x-auto">
              {SECTORS.filter((x) => sectorCounts[x.id]).map((x) => (
                <button
                  key={x.id}
                  type="button"
                  aria-pressed={sector === x.id}
                  onClick={() => setSector(sector === x.id ? '' : x.id)}
                  className={`shrink-0 whitespace-nowrap rounded-full border px-3 py-1 text-xs font-semibold cursor-pointer ${
                    sector === x.id ? 'border-[#2dd4bf]/60 bg-[#2dd4bf]/15 text-white' : 'border-slate-800 bg-slate-900/70 text-slate-300'
                  }`}
                >
                  {x.label} <span className="text-slate-500">{sectorCounts[x.id]}</span>
                </button>
              ))}
            </div>
          )}
          <div className="flex flex-wrap items-center gap-2">
            <select aria-label="Batch" value={batchId} onChange={(e) => setBatchId(e.target.value)} className={`${fieldCls} px-3 py-1.5 text-xs cursor-pointer`}>
              <option value="">All batches</option>
              {batchOptions.map((b) => (
                <option key={b.id} value={b.id}>{b.name}</option>
              ))}
            </select>
            <div className="relative">
              <select
                aria-label="Sort by"
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value as SortBy)}
                className={`${fieldCls} appearance-none pl-3 pr-8 py-1.5 text-xs cursor-pointer`}
              >
                <option value="relevance">Sort: Relevance</option>
                <option value="batch_asc">Sort: Batch (earliest)</option>
                <option value="batch_desc">Sort: Batch (latest)</option>
                <option value="name">Sort: Name (A–Z)</option>
              </select>
              <ChevronDown className="w-3.5 h-3.5 text-slate-400 absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            </div>
            <label className="inline-flex items-center gap-2 text-xs text-slate-300 cursor-pointer">
              <input type="checkbox" checked={working} onChange={(e) => setWorking(e.target.checked)} className="accent-[#157F4A]" /> Currently working
            </label>
            {(filtering || query) && (
              <button type="button" onClick={clearAll} className="text-xs text-slate-400 hover:text-white underline cursor-pointer">
                Clear
              </button>
            )}
          </div>
        </div>

        <p className="text-[11px] text-slate-500">
          {filtering ? `${results.length} of ${matched.length} alumni` : `${matched.length} alumni`}
        </p>

        {results.length === 0 ? (
          <div className="surface-card p-10 text-center">
            <p className="text-base text-slate-300 font-medium">
              {query ? `No alumni found matching "${query}"` : filtering ? 'No alumni match these filters' : 'No alumni here yet'}
            </p>
            <p className="text-xs text-slate-500 mt-1">
              {query || filtering
                ? 'Try another name, company or batch (e.g. Unilever, bKash, BBA 03).'
                : 'Published alumni profiles will appear here.'}
            </p>
            {(query || filtering) && (
              <button onClick={clearAll} className="mt-4 px-4 py-2 rounded-lg bg-[#157F4A] hover:bg-[#11663C] text-white text-xs font-semibold cursor-pointer">
                Clear search
              </button>
            )}
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {results.map((p) => (
              <AlumniCard key={p.id} profile={p} batchName={batchOf(p)?.name} onOpen={() => onSelectProfile(p.slug)} />
            ))}
          </div>
        )}
      </div>
    </div>
  );
};

const AlumniCard: React.FC<{ profile: AlumniProfile; batchName?: string; onOpen: () => void }> = ({ profile, batchName, onOpen }) => {
  const name = profile.official_name || profile.display_name;
  const joined = profile.is_verified !== false;
  const role = [profile.current_job_title, profile.current_organization_name].filter(Boolean).join(', ');
  return (
    <a
      href={pathForRoute('alumni', profile.slug)}
      onClick={(event) => {
        if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
        event.preventDefault();
        onOpen();
      }}
      className="surface-card surface-card--interactive group p-4 flex items-center gap-3 transition-all duration-200 min-w-0"
    >
      <div className="w-11 h-11 rounded-full overflow-hidden bg-slate-800 border border-brand-500/40 flex items-center justify-center text-sm font-bold text-white shrink-0">
        {profile.avatar_url ? (
          <img src={profile.avatar_url} alt="" className="w-full h-full object-cover object-top" loading="lazy" decoding="async" />
        ) : (
          (name || '?').charAt(0)
        )}
      </div>
      <div className="min-w-0 flex-1">
        <p className={`text-sm font-bold truncate ${joined ? 'text-white' : 'text-slate-300'}`}>
          {name}
          {isVerifiedProfile(profile) && <VerifiedBadge className="ml-1 w-3.5 h-3.5 align-[-2px] inline" />}
        </p>
        <p className="text-xs text-slate-400 truncate">{role || batchName || (joined ? 'IBA RU alumnus' : 'Not joined yet')}</p>
        {role && batchName && <p className="text-[11px] text-slate-500 truncate">{batchName}</p>}
      </div>
      <span className="w-8 h-8 rounded-full flex items-center justify-center shrink-0 bg-white/5 border border-white/10 text-slate-400 group-hover:bg-[#157F4A] group-hover:text-white group-hover:border-transparent transition-colors">
        <ArrowRight className="w-3.5 h-3.5 stroke-[2.5]" />
      </span>
    </a>
  );
};
