import React, { useMemo, useState } from 'react';
import {
  FilterState,
  SortOption,
} from './types';
import {
  filterAndSortInternships,
  getAlumniCountForEntry,
  getCompanyForEntry,
  MAJORS,
  MATCH_WEIGHTS,
} from './logic';
import { FindMyMatch } from './FindMyMatch';
import { InternshipCard } from './InternshipCard';
import { InternshipDetail } from './InternshipDetail';
import { ProgrammeLogo } from './ProgrammeLogo';
import { useGuidebook } from '../../hooks/useGuidebook';
import { AppTab } from '../../lib/router';
import { useFullDirectory } from '../../lib/directory-access';
import {
  Search,
  LayoutGrid,
  List,
  ArrowLeft,
  ArrowRight,
  Clock,
  BookOpen,
  Award,
  X,
} from 'lucide-react';

export type GuidebookTab = 'internships' | 'campus_ambassador' | 'resources';

interface GuidebookViewProps {
  selectedInternshipId?: string | null;
  activeTab?: GuidebookTab;
  onSelectInternship: (id: string | null) => void;
  onChangeTab: (tab: GuidebookTab) => void;
  onNavigateCompany: (slug: string) => void;
  onSelectProfile: (slug: string) => void;
  onNavigate: (tab: AppTab, param?: string) => void;
}

const DEFAULT_FILTERS: FilterState = {
  search: '',
  industry: 'All',
  orgType: 'All',
  major: 'All',
  workSetting: 'All',
  intakeSeason: 'All',
  flagshipOnly: false,
  verifiedOnly: false,
  paidOnly: false,
  sortBy: 'flagship',
};

const TABS: Array<{ id: GuidebookTab; label: string; kicker: string }> = [
  { id: 'internships', label: 'Internships', kicker: 'Internships' },
  { id: 'campus_ambassador', label: 'Campus Ambassador', kicker: 'Campus Ambassador' },
  { id: 'resources', label: 'Resources', kicker: 'Resources' },
];

export const GuidebookView: React.FC<GuidebookViewProps> = ({
  selectedInternshipId,
  activeTab = 'internships',
  onSelectInternship,
  onChangeTab,
  onNavigateCompany,
  onSelectProfile,
  onNavigate,
}) => {
  const [filters, setFilters] = useState<FilterState>(DEFAULT_FILTERS);
  const [viewMode, setViewMode] = useState<'grid' | 'list'>('grid');
  const { content, loaded, failed, version } = useGuidebook();
  const fullDirectory = useFullDirectory();

  const entries = content.internships;

  const allIndustries = useMemo(() => {
    const set = new Set<string>();
    entries.forEach((e) => {
      if (e.industry) set.add(e.industry);
    });
    return Array.from(set).sort();
  }, [entries]);

  const allMajors = useMemo(() => {
    const set = new Set<string>(MAJORS);
    entries.forEach((e) => {
      e.majors.forEach((m) => set.add(m));
    });
    return Array.from(set);
  }, [entries]);

  const allSeasons = useMemo(() => {
    const set = new Set<string>(['Spring', 'Summer', 'Fall', 'Rolling', 'Q1', 'Q2', 'Q3']);
    entries.forEach((e) => {
      e.intakes.forEach((i) => set.add(i));
    });
    return Array.from(set);
  }, [entries]);

  const filteredEntries = useMemo(
    () => filterAndSortInternships(entries, filters),
    // version changes when alumni counts load, which the sort uses
    [entries, filters, version]
  );

  const selectedEntry = useMemo(() => {
    if (!selectedInternshipId) return null;
    return entries.find((e) => e.id === selectedInternshipId) || null;
  }, [entries, selectedInternshipId]);

  const hasActiveFilters =
    filters.search.trim() !== '' ||
    filters.industry !== 'All' ||
    filters.orgType !== 'All' ||
    filters.major !== 'All' ||
    filters.workSetting !== 'All' ||
    filters.intakeSeason !== 'All' ||
    filters.flagshipOnly ||
    filters.verifiedOnly ||
    filters.paidOnly;

  const resetFilters = () => setFilters(DEFAULT_FILTERS);

  if (selectedInternshipId) {
    if (selectedEntry) {
      return (
        <div className="w-full max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-5 sm:py-8 animate-in fade-in duration-200">
          <InternshipDetail
            entry={selectedEntry}
            playbook={content.playbook}
            onBack={() => onSelectInternship(null)}
            onNavigateCompany={onNavigateCompany}
            onSelectProfile={onSelectProfile}
            onNavigate={onNavigate}
          />
        </div>
      );
    }
    if (!loaded) return <div className="min-h-[40vh] flex-1" role="status" aria-label="Loading" />;
    return (
      <div className="w-full max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-10">
        <div className="glass-panel rounded-2xl p-8 text-center">
          <p className="text-base font-bold text-white">This programme is not in the guidebook.</p>
          <p className="text-xs sm:text-sm text-slate-400 mt-1">It may have been renamed or retired.</p>
          <button
            type="button"
            onClick={() => onSelectInternship(null)}
            className="mt-4 inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#157F4A] hover:bg-[#11663C] text-white text-xs font-semibold transition-colors cursor-pointer"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            All internships
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="w-full max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-5 sm:py-8 animate-in fade-in duration-200">
      <header className="mb-6">
        <p className="text-xs font-bold uppercase tracking-[0.2em] text-brand-400 mb-2">
          Guidebook · {TABS.find((t) => t.id === activeTab)?.kicker}
        </p>
        <h1 className="text-3xl sm:text-4xl md:text-5xl font-black text-white tracking-tight">
          Land your internship.
        </h1>
        <p className="text-sm sm:text-base text-slate-300 mt-2.5 max-w-3xl leading-relaxed">
          {loaded
            ? `${entries.length} programmes · stages, stipends, HQ and the IBA alumni already inside.`
            : 'Programmes, stages, stipends, HQ and the IBA alumni already inside.'}
        </p>

        <div role="tablist" aria-label="Guidebook sections" className="flex items-center flex-wrap gap-2 mt-5">
          {TABS.map((tab) => (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={activeTab === tab.id}
              onClick={() => onChangeTab(tab.id)}
              className={`px-4 py-2 rounded-full text-xs sm:text-sm font-semibold transition-all cursor-pointer whitespace-nowrap shrink-0 ${
                activeTab === tab.id
                  ? 'bg-[#157F4A] text-white shadow-md shadow-brand-600/25'
                  : 'bg-slate-900/80 text-slate-300 hover:text-white border border-slate-800 hover:border-slate-700'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </header>

      {!loaded && (
        failed ? (
          <div className="glass-panel rounded-2xl p-8 text-center">
            <p className="text-base font-bold text-white">The guidebook could not load.</p>
            <p className="text-xs sm:text-sm text-slate-400 mt-1">Check your connection and reload the page.</p>
          </div>
        ) : (
          <div className="min-h-[40vh]" role="status" aria-label="Loading" />
        )
      )}

      {/* TAB 1: INTERNSHIPS */}
      {loaded && activeTab === 'internships' && (
        <div>
          {/* 1. Find My Match Recommender */}
          <FindMyMatch
            entries={entries}
            weights={MATCH_WEIGHTS}
            allIndustries={allIndustries}
            allMajors={allMajors}
            onSelectInternship={(id) => onSelectInternship(id)}
          />

          {/* 2. Search & Filter Bar matching list.png and 01-companies-page.png */}
          <section
            aria-label="Search and filter internships"
            className="glass-panel rounded-2xl p-3.5 md:p-4 mb-4"
          >
            <div className="grid grid-cols-2 lg:flex lg:flex-wrap xl:flex-nowrap gap-2.5 items-stretch">
              {/* Search Box */}
              <div className="col-span-2 lg:w-60 xl:w-64 shrink-0 bg-[#141416]/70 border border-slate-800 focus-within:border-brand-500 rounded-xl px-3.5 py-2 flex items-center gap-2.5">
                <Search className="w-4 h-4 text-slate-500 shrink-0" />
                <input
                  type="search"
                  value={filters.search}
                  onChange={(e) =>
                    setFilters((prev) => ({ ...prev, search: e.target.value }))
                  }
                  placeholder="Search programme, company, function..."
                  aria-label="Search programme, company, function"
                  className="bg-transparent text-xs md:text-sm text-white placeholder-slate-500 focus:outline-none w-full"
                />
              </div>

              {/* INDUSTRY */}
              <div className="lg:flex-1 min-w-[115px] bg-[#141416]/70 border border-slate-800 rounded-xl px-3 py-1.5 flex flex-col justify-center">
                <label
                  htmlFor="filter-industry"
                  className="text-[10px] font-semibold uppercase tracking-wider text-slate-500 whitespace-nowrap"
                >
                  INDUSTRY
                </label>
                <select
                  id="filter-industry"
                  value={filters.industry}
                  onChange={(e) =>
                    setFilters((prev) => ({ ...prev, industry: e.target.value }))
                  }
                  className="bg-transparent text-xs font-medium text-white focus:outline-none mt-0.5 cursor-pointer w-full"
                >
                  <option value="All" className="bg-[#141416]/70 text-white">
                    All
                  </option>
                  {allIndustries.map((ind) => (
                    <option key={ind} value={ind} className="bg-[#141416]/70 text-white">
                      {ind}
                    </option>
                  ))}
                </select>
              </div>

              {/* MAJOR */}
              <div className="lg:flex-1 min-w-[95px] bg-[#141416]/70 border border-slate-800 rounded-xl px-3 py-1.5 flex flex-col justify-center">
                <label
                  htmlFor="filter-major"
                  className="text-[10px] font-semibold uppercase tracking-wider text-slate-500 whitespace-nowrap"
                >
                  MAJOR
                </label>
                <select
                  id="filter-major"
                  value={filters.major}
                  onChange={(e) =>
                    setFilters((prev) => ({ ...prev, major: e.target.value }))
                  }
                  className="bg-transparent text-xs font-medium text-white focus:outline-none mt-0.5 cursor-pointer w-full"
                >
                  <option value="All" className="bg-[#141416]/70 text-white">
                    All
                  </option>
                  {allMajors.map((m) => (
                    <option key={m} value={m} className="bg-[#141416]/70 text-white">
                      {m}
                    </option>
                  ))}
                </select>
              </div>

              {/* SETTING */}
              <div className="lg:flex-1 min-w-[95px] bg-[#141416]/70 border border-slate-800 rounded-xl px-3 py-1.5 flex flex-col justify-center">
                <label
                  htmlFor="filter-setting"
                  className="text-[10px] font-semibold uppercase tracking-wider text-slate-500 whitespace-nowrap"
                >
                  SETTING
                </label>
                <select
                  id="filter-setting"
                  value={filters.workSetting}
                  onChange={(e) =>
                    setFilters((prev) => ({ ...prev, workSetting: e.target.value }))
                  }
                  className="bg-transparent text-xs font-medium text-white focus:outline-none mt-0.5 cursor-pointer w-full"
                >
                  <option value="All" className="bg-[#141416]/70 text-white">
                    All
                  </option>
                  <option value="HQ" className="bg-[#141416]/70 text-white">
                    HQ
                  </option>
                  <option value="Field" className="bg-[#141416]/70 text-white">
                    Field
                  </option>
                  <option value="Plant" className="bg-[#141416]/70 text-white">
                    Plant
                  </option>
                  <option value="Mixed" className="bg-[#141416]/70 text-white">
                    Mixed
                  </option>
                  <option value="Virtual" className="bg-[#141416]/70 text-white">
                    Virtual
                  </option>
                </select>
              </div>

              {/* ORG TYPE */}
              <div className="lg:flex-1 min-w-[105px] bg-[#141416]/70 border border-slate-800 rounded-xl px-3 py-1.5 flex flex-col justify-center">
                <label
                  htmlFor="filter-orgtype"
                  className="text-[10px] font-semibold uppercase tracking-wider text-slate-500 whitespace-nowrap"
                >
                  ORG TYPE
                </label>
                <select
                  id="filter-orgtype"
                  value={filters.orgType}
                  onChange={(e) =>
                    setFilters((prev) => ({ ...prev, orgType: e.target.value }))
                  }
                  className="bg-transparent text-xs font-medium text-white focus:outline-none mt-0.5 cursor-pointer w-full"
                >
                  <option value="All" className="bg-[#141416]/70 text-white">
                    All
                  </option>
                  <option value="MNC" className="bg-[#141416]/70 text-white">
                    MNC
                  </option>
                  <option value="Local" className="bg-[#141416]/70 text-white">
                    Local
                  </option>
                  <option value="Local conglomerate" className="bg-[#141416]/70 text-white">
                    Local conglomerate
                  </option>
                  <option value="NBFI" className="bg-[#141416]/70 text-white">
                    NBFI
                  </option>
                  <option value="NGO" className="bg-[#141416]/70 text-white">
                    NGO
                  </option>
                </select>
              </div>

              {/* INTAKE SEASON */}
              <div className="lg:flex-1 min-w-[95px] bg-[#141416]/70 border border-slate-800 rounded-xl px-3 py-1.5 flex flex-col justify-center">
                <label
                  htmlFor="filter-season"
                  className="text-[10px] font-semibold uppercase tracking-wider text-slate-500 whitespace-nowrap"
                >
                  SEASON
                </label>
                <select
                  id="filter-season"
                  value={filters.intakeSeason}
                  onChange={(e) =>
                    setFilters((prev) => ({
                      ...prev,
                      intakeSeason: e.target.value,
                    }))
                  }
                  className="bg-transparent text-xs font-medium text-white focus:outline-none mt-0.5 cursor-pointer w-full"
                >
                  <option value="All" className="bg-[#141416]/70 text-white">
                    All
                  </option>
                  {allSeasons.map((s) => (
                    <option key={s} value={s} className="bg-[#141416]/70 text-white">
                      {s}
                    </option>
                  ))}
                </select>
              </div>

              {/* SORT BY */}
              <div className="lg:w-40 shrink-0 bg-[#141416]/70 border border-slate-800 rounded-xl px-3 py-1.5 flex flex-col justify-center">
                <label
                  htmlFor="filter-sort"
                  className="text-[10px] font-semibold uppercase tracking-wider text-slate-500 whitespace-nowrap"
                >
                  SORT BY
                </label>
                <select
                  id="filter-sort"
                  value={filters.sortBy}
                  onChange={(e) =>
                    setFilters((prev) => ({
                      ...prev,
                      sortBy: e.target.value as SortOption,
                    }))
                  }
                  className="bg-transparent text-xs font-medium text-white focus:outline-none mt-0.5 cursor-pointer w-full"
                >
                  <option value="flagship" className="bg-[#141416]/70 text-white">
                    Flagship first
                  </option>
                  <option value="az" className="bg-[#141416]/70 text-white">
                    A-Z
                  </option>
                  <option value="duration_asc" className="bg-[#141416]/70 text-white">
                    Shortest duration
                  </option>
                  <option value="stipend_desc" className="bg-[#141416]/70 text-white">
                    Highest stipend
                  </option>
                  <option value="deadline_asc" className="bg-[#141416]/70 text-white">
                    Deadline soonest
                  </option>
                  {fullDirectory && (
                    <option value="alumni_desc" className="bg-[#141416]/70 text-white">
                      Most IBA alumni at company
                    </option>
                  )}
                </select>
              </div>

              {/* Grid / List View Toggle matching 01-companies-page.png */}
              <div className="shrink-0 bg-[#141416]/70 border border-slate-800 rounded-xl p-1 flex items-center justify-center gap-1">
                <button
                  type="button"
                  onClick={() => setViewMode('grid')}
                  aria-label="Grid view"
                  aria-pressed={viewMode === 'grid'}
                  className={`p-2 rounded-lg transition-colors cursor-pointer ${
                    viewMode === 'grid'
                      ? 'bg-[#157F4A] text-white'
                      : 'text-slate-500 hover:text-white'
                  }`}
                >
                  <LayoutGrid className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => setViewMode('list')}
                  aria-label="List view"
                  aria-pressed={viewMode === 'list'}
                  className={`p-2 rounded-lg transition-colors cursor-pointer ${
                    viewMode === 'list'
                      ? 'bg-[#157F4A] text-white'
                      : 'text-slate-500 hover:text-white'
                  }`}
                >
                  <List className="w-4 h-4" />
                </button>
              </div>
            </div>
          </section>

          {/* Count & Quick Toggle Chips Row matching list.png */}
          <div className="flex items-center justify-between flex-wrap gap-3 mb-5">
            <div className="flex items-center flex-wrap gap-2">
              <span className="text-xs sm:text-sm text-slate-400 tabular-nums">
                {filteredEntries.length} programmes ·
              </span>

              <button
                type="button"
                aria-pressed={filters.flagshipOnly}
                onClick={() =>
                  setFilters((prev) => ({
                    ...prev,
                    flagshipOnly: !prev.flagshipOnly,
                  }))
                }
                className={`text-xs font-medium px-3 py-1 rounded-full border transition-all cursor-pointer whitespace-nowrap ${
                  filters.flagshipOnly
                    ? 'bg-[#241b12] text-[#f59e0b] border-[#d97706]'
                    : 'bg-[#141416]/70 text-slate-300 border-slate-800 hover:border-[#3F3F46]'
                }`}
              >
                Flagship only
              </button>

              <button
                type="button"
                aria-pressed={filters.verifiedOnly}
                onClick={() =>
                  setFilters((prev) => ({
                    ...prev,
                    verifiedOnly: !prev.verifiedOnly,
                  }))
                }
                className={`text-xs font-medium px-3 py-1 rounded-full border transition-all cursor-pointer whitespace-nowrap ${
                  filters.verifiedOnly
                    ? 'bg-[#0b2420] text-[#34d399] border-[#10b981]'
                    : 'bg-[#141416]/70 text-slate-300 border-slate-800 hover:border-[#3F3F46]'
                }`}
              >
                Verified only
              </button>

              <button
                type="button"
                aria-pressed={filters.paidOnly}
                onClick={() =>
                  setFilters((prev) => ({
                    ...prev,
                    paidOnly: !prev.paidOnly,
                  }))
                }
                className={`text-xs font-medium px-3 py-1 rounded-full border transition-all cursor-pointer whitespace-nowrap ${
                  filters.paidOnly
                    ? 'bg-[#1F1F23] text-brand-300 border-[#3b82f6]'
                    : 'bg-[#141416]/70 text-slate-300 border-slate-800 hover:border-[#3F3F46]'
                }`}
              >
                Paid only
              </button>

              {hasActiveFilters && (
                <button
                  type="button"
                  onClick={resetFilters}
                  className="inline-flex items-center gap-1 text-xs font-medium text-[#f87171] hover:text-[#fca5a5] px-2.5 py-1 cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                  Clear filters
                </button>
              )}
            </div>
          </div>

          {/* Internships Grid / List */}
          {filteredEntries.length === 0 ? (
            <div className="glass-panel rounded-2xl p-10 text-center">
              <p className="text-base font-bold text-white">
                No internship programmes match your current filters.
              </p>
              <p className="text-xs sm:text-sm text-slate-400 mt-1">
                Try broadening your major, setting, or search query.
              </p>
              <button
                type="button"
                onClick={resetFilters}
                className="mt-4 px-4 py-2 rounded-xl bg-[#157F4A] hover:bg-[#11663C] text-white text-xs font-semibold transition-colors cursor-pointer"
              >
                Reset all filters
              </button>
            </div>
          ) : (
            <div
              className={
                viewMode === 'grid'
                  ? 'grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4'
                  : 'space-y-3'
              }
            >
              {filteredEntries.map((entry) => (
                <InternshipCard
                  key={entry.id}
                  entry={entry}
                  viewMode={viewMode}
                  onSelect={(id) => onSelectInternship(id)}
                />
              ))}
            </div>
          )}

          {/* Coming Soon (to_research) Section */}
          <section className="mt-10 glass-panel rounded-2xl p-5 md:p-6">
            <div className="flex items-center justify-between flex-wrap gap-2 mb-3">
              <div>
                <h2 className="text-sm font-bold text-white">
                  Queued for verification — Coming soon
                </h2>
                <p className="text-xs text-slate-400 mt-0.5">
                  Organisations in the research pipeline ({content.researchQueue.length})
                </p>
              </div>
            </div>
            <div className="flex items-center flex-wrap gap-2">
              {content.researchQueue.map((companyName) => (
                <span
                  key={companyName}
                  className="inline-flex items-center gap-1.5 text-xs px-3 py-1 rounded-full bg-[#18181B] text-slate-400 border border-[#27272A]"
                >
                  <span>{companyName}</span>
                  <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-500">
                    · Coming soon
                  </span>
                </span>
              ))}
            </div>
          </section>
        </div>
      )}

      {/* TAB 2: CAMPUS AMBASSADOR */}
      {loaded && activeTab === 'campus_ambassador' && (
        <div className="space-y-6">
          <section className="glass-panel rounded-2xl p-6">
            <div className="flex items-center gap-2.5 mb-2">
              <Award className="w-5 h-5 text-brand-400" />
              <h2 className="text-lg font-bold text-white">
                Campus Ambassador & Leadership Competitions
              </h2>
            </div>
            <p className="text-xs sm:text-sm text-slate-400 mb-5">
              Campus leadership roles and flagship student competitions tracked in the guidebook.
            </p>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              {content.campusAmbassador.map((item) => {
                const siteCompany = getCompanyForEntry(item);
                const alumniCount = getAlumniCountForEntry(item);

                return (
                  <div
                    key={item.id}
                    className="bg-[#141416]/70 border border-slate-800 rounded-2xl p-5 flex flex-col justify-between gap-4"
                  >
                    <div className="flex items-start gap-3.5">
                      <ProgrammeLogo entry={item} size="md" />
                      <div>
                        <h3 className="text-base font-bold text-white">{item.programme}</h3>
                        <p className="text-xs text-slate-400 mt-0.5">{item.company}</p>
                      </div>
                    </div>

                    <div className="pt-3 border-t border-slate-800 flex items-center justify-between text-xs">
                      {siteCompany ? (
                        <button
                          type="button"
                          onClick={() => onNavigateCompany(siteCompany.slug)}
                          className="text-brand-400 hover:text-brand-300 font-medium inline-flex items-center gap-1 cursor-pointer"
                        >
                          <span>
                            {alumniCount > 0 && fullDirectory ? `${alumniCount} IBA alumni at ${siteCompany.name}` : `${siteCompany.name} company page`}
                          </span>
                          <ArrowRight className="w-3.5 h-3.5" />
                        </button>
                      ) : (
                        <span className="text-slate-500">Campus programme</span>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </section>

        </div>
      )}

      {/* TAB 3: RESOURCES: GYC, CV, SKILLS (Coming soon + Playbook) */}
      {loaded && activeTab === 'resources' && (
        <div className="space-y-6">
          <section className="glass-panel rounded-2xl p-6">
            <div className="flex items-center gap-2.5 mb-2">
              <BookOpen className="w-5 h-5 text-brand-400" />
              <h2 className="text-lg font-bold text-white">
                Grow Your Career · CV · Skills
              </h2>
              <span className="text-xs font-semibold px-2.5 py-0.5 rounded-full bg-[#1F1F23] text-brand-300 border border-[#3F3F46]">
                Coming soon
              </span>
            </div>
            <p className="text-xs sm:text-sm text-slate-400 mb-6">
              Curated IBA RU career preparation guides, Grow Your Career (GYC) archives, CV templates, and functional skill roadmaps are being compiled.
            </p>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-6">
              {[
                {
                  title: 'Grow Your Career (GYC) Archive',
                  desc: 'First-hand internship & MTO assessment experiences written by Bangladesh business graduates.',
                },
                {
                  title: 'IBA RU CV & Case Playbook',
                  desc: 'ATS-clean CV structure, project framing with numbers, and SOVA / FGD practice drills.',
                },
                {
                  title: 'Functional Skill Checklists',
                  desc: 'Excel, SQL, PowerBI, financial modelling, and brand KPI primers by major.',
                },
              ].map((card) => (
                <div
                  key={card.title}
                  className="bg-[#141416]/70 border border-slate-800 rounded-xl p-4 flex flex-col justify-between"
                >
                  <div>
                    <div className="flex items-center justify-between gap-2 mb-2">
                      <h3 className="text-sm font-bold text-white">{card.title}</h3>
                      <Clock className="w-4 h-4 text-slate-500 shrink-0" />
                    </div>
                    <p className="text-xs text-slate-400 leading-relaxed">
                      {card.desc}
                    </p>
                  </div>
                  <div className="mt-4 pt-2.5 border-t border-slate-800 text-[11px] font-medium text-slate-500">
                    Coming soon
                  </div>
                </div>
              ))}
            </div>

            {/* General Playbook from JSON */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-4 border-t border-slate-800">
              <div className="bg-[#141416]/70 border border-slate-800 rounded-xl p-4">
                <h3 className="text-xs font-bold uppercase tracking-wider text-brand-300 mb-3">
                  Typical Selection Stages
                </h3>
                <ol className="space-y-2 text-xs sm:text-sm text-slate-300">
                  {content.playbook.typical_stages.map((s, idx) => (
                    <li key={idx} className="flex items-center gap-2.5">
                      <span className="w-5 h-5 rounded-full bg-[#1F1F23] border border-[#3F3F46] text-brand-300 text-xs font-bold flex items-center justify-center shrink-0 tabular-nums">
                        {idx + 1}
                      </span>
                      <span>{s}</span>
                    </li>
                  ))}
                </ol>
              </div>

              <div className="bg-[#141416]/70 border border-slate-800 rounded-xl p-4">
                <h3 className="text-xs font-bold uppercase tracking-wider text-brand-300 mb-3">
                  How to Stand Out
                </h3>
                <ul className="space-y-2 text-xs sm:text-sm text-slate-300">
                  {content.playbook.how_to_stand_out.map((tip, idx) => (
                    <li key={idx} className="flex items-start gap-2">
                      <span className="text-brand-400 font-bold">·</span>
                      <span>{tip}</span>
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          </section>

        </div>
      )}
    </div>
  );
};
