import React, { useState, useMemo, useEffect } from 'react';
import { 
  Briefcase,
  Building2,
  Lock,
  MapPin, 
  Search, 
  Users, 
  PieChart, 
  ChevronDown, 
  ChevronLeft, 
  ChevronRight, 
  ArrowRight,
  LayoutGrid,
  List,
  RotateCcw
} from 'lucide-react';
import { sortByLabel } from '../../lib/sort-alpha';
import { organizationService } from '../../services/organization-service';
import { profileService } from '../../services/profile-service';
import { CompanyLogo } from '../shared/CompanyLogo';
import { useFullDirectory } from '../../lib/directory-access';
import { linkProps, type AppTab } from '../../lib/router';

interface CompanyOverviewViewProps {
  onSelectCompany: (slug: string) => void;
  onNavigate: (tab: AppTab, param?: string) => void;
}

interface CompanyDirectoryEntry {
  id: string;
  name: string;
  slug: string;
  industry: string;
  industryId: string;
  location: string;
  roles: Array<{ slug: string; name: string }>;
  alumniCount: number;
  logoUrl?: string;
}

export const CompanyOverviewView: React.FC<CompanyOverviewViewProps> = ({
  onSelectCompany,
  onNavigate
}) => {
  const [, setTick] = useState(0);
  // Visitors see the companies; how many alumni work at each is for members.
  const fullDirectory = useFullDirectory();

  // Subscribe to changes in organizations and profiles
  useEffect(() => {
    const unsubOrg = organizationService.subscribe(() => setTick(t => t + 1));
    const unsubProf = profileService.subscribe(() => setTick(t => t + 1));
    return () => {
      unsubOrg();
      unsubProf();
    };
  }, []);

  // Filter and search state
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedIndustry, setSelectedIndustry] = useState('all');
  const [selectedRole, setSelectedRole] = useState('all');
  const [sortBy, setSortBy] = useState<'alumni_desc' | 'name_asc' | 'name_desc'>('alumni_desc');
  const [viewMode, setViewMode] = useState<'grid' | 'list'>('grid');
  const effectiveSort = !fullDirectory && sortBy === 'alumni_desc' ? 'name_asc' : sortBy;
  const [currentPage, setCurrentPage] = useState(1);
  const pageSize = 12;

  const allOrganizations = organizationService.getAllOrganizations();
  const allIndustries = organizationService.getAllIndustries();

  // Reset to page 1 whenever filter criteria change
  useEffect(() => {
    setCurrentPage(1);
  }, [searchQuery, selectedIndustry, selectedRole, sortBy]);

  // Build directory items with dynamic derived metrics from live database
  const directoryEntries: CompanyDirectoryEntry[] = useMemo(() => {
    return allOrganizations.map(org => {
      const industry = allIndustries.find(i => i.id === org.industry_id);
      const verifiedCount = profileService.getAlumniByOrganization(org.id).length;

      const displayName = org.name;

      let industryLabel = industry?.name || 'Corporate Enterprise';
      if (industryLabel.includes('FMCG')) industryLabel = 'FMCG';
      else if (industryLabel.includes('Banking')) industryLabel = 'Banking & Finance';
      else if (industryLabel.includes('Fintech')) industryLabel = 'Financial Services';
      else if (industryLabel.includes('Telecommunications')) industryLabel = 'Telecommunications';
      else if (industryLabel.includes('Technology')) industryLabel = 'Technology';
      else if (industryLabel.includes('Conglomerate')) industryLabel = 'Conglomerate';
      else if (industryLabel.includes('E-commerce')) industryLabel = 'E-commerce';

      const location = (org.country || '').trim();

      return {
        id: org.id,
        name: displayName,
        slug: org.slug,
        industry: industryLabel,
        industryId: org.industry_id || '',
        location,
        roles: profileService.getRolesByOrganization(org.id),
        alumniCount: verifiedCount,
        logoUrl: org.logo_url
      };
    });
  }, [allOrganizations, allIndustries]);

  // Every role held at a listed company, for the dropdown and the top card count
  const roleOptions = useMemo(() => {
    const bySlug = new Map<string, { slug: string; name: string }>();
    directoryEntries.forEach(company => {
      company.roles.forEach(role => bySlug.set(role.slug, role));
    });
    return sortByLabel(Array.from(bySlug.values()), (role) => role.name);
  }, [directoryEntries]);

  // Network summary stats
  const summaryStats = useMemo(() => {
    const industries = new Set(directoryEntries.map((company) => company.industryId).filter(Boolean));
    const alumni = directoryEntries.reduce((sum, company) => sum + company.alumniCount, 0);
    return {
      organizations: String(directoryEntries.length),
      alumni: String(alumni),
      industries: String(industries.size),
      roles: String(roleOptions.length)
    };
  }, [directoryEntries, roleOptions]);

  // Filtered & Sorted Companies
  const filteredCompanies = useMemo(() => {
    return directoryEntries.filter(company => {
      // Search match
      if (searchQuery.trim()) {
        const query = searchQuery.toLowerCase();
        const matchesName = company.name.toLowerCase().includes(query);
        const matchesIndustry = company.industry.toLowerCase().includes(query);
        const matchesLocation = company.location.toLowerCase().includes(query);
        if (!matchesName && !matchesIndustry && !matchesLocation) return false;
      }

      // Industry match
      if (selectedIndustry !== 'all') {
        if (company.industryId !== selectedIndustry && company.industry.toLowerCase() !== selectedIndustry.toLowerCase()) {
          return false;
        }
      }

      // Role match
      if (selectedRole !== 'all' && !company.roles.some(role => role.slug === selectedRole)) {
        return false;
      }

      return true;
    }).sort((a, b) => {
      if (effectiveSort === 'name_asc') {
        return a.name.localeCompare(b.name);
      } else if (effectiveSort === 'name_desc') {
        return b.name.localeCompare(a.name);
      }
      // default: alumni_desc
      return b.alumniCount - a.alumniCount;
    });
  }, [directoryEntries, searchQuery, selectedIndustry, selectedRole, effectiveSort]);

  // Pagination calculation
  const totalPages = Math.max(1, Math.ceil(filteredCompanies.length / pageSize));
  const paginatedCompanies = useMemo(() => {
    const start = (currentPage - 1) * pageSize;
    return filteredCompanies.slice(start, start + pageSize);
  }, [filteredCompanies, currentPage, pageSize]);

  // Generate pagination items with ellipses
  const paginationRange = useMemo(() => {
    const delta = 1;
    const range: (number | string)[] = [];
    const rangeWithDots: (number | string)[] = [];
    let l: number | undefined;

    for (let i = 1; i <= totalPages; i++) {
      if (i === 1 || i === totalPages || (i >= currentPage - delta && i <= currentPage + delta)) {
        range.push(i);
      }
    }

    for (const i of range) {
      if (typeof i === 'number') {
        if (l !== undefined) {
          if (i - l === 2) {
            rangeWithDots.push(l + 1);
          } else if (i - l !== 1) {
            rangeWithDots.push('...');
          }
        }
        rangeWithDots.push(i);
        l = i;
      }
    }

    return rangeWithDots;
  }, [currentPage, totalPages]);

  const handleClearFilters = () => {
    setSearchQuery('');
    setSelectedIndustry('all');
    setSelectedRole('all');
    setSortBy('alumni_desc');
    setCurrentPage(1);
  };

  const totalDisplayCount = String(filteredCompanies.length);

  return (
    <div className="w-full max-w-[1520px] mx-auto px-4 sm:px-6 lg:px-8 py-5 sm:py-7 animate-in fade-in duration-200">
      {/* 1. Hero Section */}
      <div className="mb-6">
        <span className="text-[11px] font-mono font-bold tracking-[0.25em] text-[#3B82F6] uppercase mb-1.5 block">
          COMPANIES & RECRUITERS
        </span>
        <h1 className="text-4xl sm:text-5xl font-black text-white tracking-tight mb-2">
          Where IBA people work.
        </h1>
        <p className="text-base sm:text-lg text-slate-300 font-normal max-w-3xl leading-relaxed">
          Explore the organizations where IBA alumni build their careers.
        </p>
      </div>

      {/* 2. Network Summary Strip (4 Metrics in unified horizontal glass card) */}
      <div className="bg-[#0F0F11]/80 border border-brand-500/20 rounded-2xl p-4 sm:p-5 mb-8 backdrop-blur-md shadow-[0_8px_32px_-10px_rgba(0,0,0,0.6)]">
        <div className={`grid grid-cols-2 md:grid-cols-4 divide-y md:divide-y-0 md:divide-x divide-slate-800/80 gap-3 md:gap-0`}>
          {/* Metric 1: Organizations */}
          <div className="flex items-center gap-3.5 px-2 sm:px-4 py-1.5 md:py-0">
            <div className="w-11 h-11 flex items-center justify-center flex-shrink-0 icon-tile icon-tile--blue">
              <Building2 className="w-5 h-5 stroke-[2]" />
            </div>
            <div>
              <div className="text-2xl sm:text-3xl font-extrabold text-white tracking-tight font-mono">
                {summaryStats.organizations}
              </div>
              <div className="text-xs text-slate-400 font-medium">
                Organizations
              </div>
            </div>
          </div>

          {/* Metric 2 for visitors: log in to see the alumni (keeps the grid a full 2x2 on phones) */}
          {!fullDirectory && (
          <a
            {...linkProps('login', onNavigate)}
            className="group flex items-center gap-3.5 px-2 sm:px-4 py-1.5 md:py-0 cursor-pointer"
          >
            <div className="w-11 h-11 flex items-center justify-center flex-shrink-0 icon-tile icon-tile--teal">
              <Lock className="w-5 h-5 stroke-[2]" />
            </div>
            <div>
              <div className="text-xl sm:text-2xl font-extrabold text-white tracking-tight group-hover:text-brand-400 transition-colors leading-9">
                Log in
              </div>
              <div className="text-xs text-slate-400 font-medium">
                to see the alumni
              </div>
            </div>
          </a>
          )}

          {/* Metric 2: Alumni across organizations (members only) */}
          {fullDirectory && (
          <div className="flex items-center gap-3.5 px-2 sm:px-4 py-1.5 md:py-0">
            <div className="w-11 h-11 flex items-center justify-center flex-shrink-0 icon-tile icon-tile--teal">
              <Users className="w-5 h-5 stroke-[2]" />
            </div>
            <div>
              <div className="text-2xl sm:text-3xl font-extrabold text-white tracking-tight font-mono">
                {summaryStats.alumni}
              </div>
              <div className="text-xs text-slate-400 font-medium">
                Alumni across organizations
              </div>
            </div>
          </div>
          )}

          {/* Metric 3: Industries */}
          <div className="flex items-center gap-3.5 px-2 sm:px-4 py-1.5 md:py-0">
            <div className="w-11 h-11 flex items-center justify-center flex-shrink-0 icon-tile icon-tile--purple">
              <PieChart className="w-5 h-5 stroke-[2]" />
            </div>
            <div>
              <div className="text-2xl sm:text-3xl font-extrabold text-white tracking-tight font-mono">
                {summaryStats.industries}
              </div>
              <div className="text-xs text-slate-400 font-medium">
                Industries
              </div>
            </div>
          </div>

          {/* Metric 4: Roles */}
          <div className="flex items-center gap-3.5 px-2 sm:px-4 py-1.5 md:py-0">
            <div className="w-11 h-11 flex items-center justify-center flex-shrink-0 icon-tile icon-tile--amber">
              <Briefcase className="w-5 h-5 stroke-[2]" />
            </div>
            <div>
              <div className="text-2xl sm:text-3xl font-extrabold text-white tracking-tight font-mono">
                {summaryStats.roles}
              </div>
              <div className="text-xs text-slate-400 font-medium">
                Roles
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* 3. Search + Filters Control Row */}
      <div className="bg-[#0F0F11]/90 border border-slate-800/90 rounded-2xl p-3 sm:p-4 mb-4 backdrop-blur-md shadow-lg">
        <div className="flex flex-col lg:flex-row items-stretch lg:items-center gap-3">
          {/* Search Field */}
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              placeholder="Search companies by name, industry or country..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full bg-[#141416]/70 border border-slate-800 focus:border-brand-500 text-white placeholder-slate-500 rounded-xl pl-10 pr-4 py-2.5 text-xs sm:text-sm focus:outline-none transition-colors"
            />
          </div>

          {/* Filters Row */}
          <div className="flex flex-wrap sm:flex-nowrap items-center gap-2.5">
            {/* Industry Filter Dropdown */}
            <div className="relative flex-1 sm:flex-initial sm:w-44">
              <span className="text-[10px] font-mono text-slate-400 uppercase tracking-wider absolute left-3 top-1 pointer-events-none">
                Industry
              </span>
              <select
                value={selectedIndustry}
                onChange={(e) => setSelectedIndustry(e.target.value)}
                className="w-full appearance-none bg-[#141416]/70 border border-slate-800 hover:border-slate-700 text-slate-200 text-xs rounded-xl pl-3 pr-8 pt-4 pb-1.5 focus:outline-none focus:border-brand-500 cursor-pointer font-medium"
              >
                <option value="all">All industries</option>
                {sortByLabel(allIndustries, (ind) => ind.name).map(ind => (
                  <option key={ind.id} value={ind.id}>{ind.name}</option>
                ))}
              </select>
              <ChevronDown className="w-3.5 h-3.5 text-slate-400 absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            </div>

            {/* Role Filter Dropdown */}
            <div className="relative flex-1 sm:flex-initial sm:w-44">
              <span className="text-[10px] font-mono text-slate-400 uppercase tracking-wider absolute left-3 top-1 pointer-events-none">
                Role
              </span>
              <select
                value={selectedRole}
                onChange={(e) => setSelectedRole(e.target.value)}
                className="w-full appearance-none bg-[#141416]/70 border border-slate-800 hover:border-slate-700 text-slate-200 text-xs rounded-xl pl-3 pr-8 pt-4 pb-1.5 focus:outline-none focus:border-brand-500 cursor-pointer font-medium"
              >
                <option value="all">All roles</option>
                {roleOptions.map(role => (
                  <option key={role.slug} value={role.slug}>{role.name}</option>
                ))}
              </select>
              <ChevronDown className="w-3.5 h-3.5 text-slate-400 absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            </div>

            {/* Sort Dropdown */}
            <div className="relative flex-1 sm:flex-initial sm:w-44">
              <span className="text-[10px] font-mono text-slate-400 uppercase tracking-wider absolute left-3 top-1 pointer-events-none">
                Sort by
              </span>
              <select
                value={effectiveSort}
                onChange={(e) => setSortBy(e.target.value as any)}
                className="w-full appearance-none bg-[#141416]/70 border border-slate-800 hover:border-slate-700 text-slate-200 text-xs rounded-xl pl-3 pr-8 pt-4 pb-1.5 focus:outline-none focus:border-brand-500 cursor-pointer font-medium"
              >
                <option value="name_asc">Company name (A–Z)</option>
                <option value="name_desc">Company name (Z–A)</option>
                {fullDirectory && <option value="alumni_desc">Most IBA alumni</option>}
              </select>
              <ChevronDown className="w-3.5 h-3.5 text-slate-400 absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            </div>

            {/* View Mode Toggle Buttons */}
            <div className="flex items-center bg-[#141416]/70 border border-slate-800 rounded-xl p-1 gap-1 flex-shrink-0">
              <button
                onClick={() => setViewMode('grid')}
                className={`p-2 rounded-lg transition-all cursor-pointer ${
                  viewMode === 'grid'
                    ? 'bg-[#157F4A] text-white shadow-xs'
                    : 'text-slate-400 hover:text-white'
                }`}
                title="Grid view"
              >
                <LayoutGrid className="w-4 h-4" />
              </button>
              <button
                onClick={() => setViewMode('list')}
                className={`p-2 rounded-lg transition-all cursor-pointer ${
                  viewMode === 'list'
                    ? 'bg-[#157F4A] text-white shadow-xs'
                    : 'text-slate-400 hover:text-white'
                }`}
                title="List view"
              >
                <List className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* 4. Total Organizations Count Indicator */}
      <div className="flex items-center justify-between my-4 px-1">
        <span className="text-xs sm:text-sm font-medium text-slate-400">
          {totalDisplayCount} organizations
        </span>

        {(searchQuery || selectedIndustry !== 'all' || selectedRole !== 'all') && (
          <button
            onClick={handleClearFilters}
            className="text-xs text-brand-400 hover:underline flex items-center gap-1 font-medium cursor-pointer"
          >
            <RotateCcw className="w-3 h-3" />
            <span>Reset filters</span>
          </button>
        )}
      </div>

      {/* 5. Company Grid or List */}
      {paginatedCompanies.length === 0 ? (
        /* Empty State */
        <div className="bg-[#0F0F11]/90 border border-slate-800 rounded-2xl p-12 text-center my-6">
          <div className="w-14 h-14 rounded-full bg-slate-900 border border-slate-800 text-slate-400 flex items-center justify-center mx-auto mb-4">
            <Building2 className="w-7 h-7" />
          </div>
          <h3 className="text-lg font-bold text-white mb-1">
            No organizations found
          </h3>
          <p className="text-xs sm:text-sm text-slate-400 mb-6 max-w-sm mx-auto">
            Try changing your search keywords or adjusting your selected industry and role filters.
          </p>
          <button
            onClick={handleClearFilters}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#157F4A] hover:bg-brand-600 text-white text-xs font-semibold shadow-md transition-all cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Clear filters</span>
          </button>
        </div>
      ) : viewMode === 'grid' ? (
        /* 4-Column Company Card Grid matching reference image */
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4 sm:gap-5 mb-10">
          {paginatedCompanies.map((company) => (
            <div
              key={company.id}
              onClick={() => onSelectCompany(company.slug)}
              className="bg-[#0F0F11]/90 border border-brand-500/20 hover:border-brand-500/50 rounded-2xl p-5 hover:bg-[#141416]/70 transition-all cursor-pointer group flex flex-col justify-between shadow-[0_4px_20px_-5px_rgba(0,0,0,0.5)] relative overflow-hidden backdrop-blur-md"
            >
              {/* Top: Logo on left, Name + Industry + Location on right */}
              <div className="flex items-start gap-3.5">
                <div className="w-14 h-14 rounded-xl bg-white p-2 flex items-center justify-center flex-shrink-0 shadow-sm border border-slate-200/20 overflow-hidden">
                  <CompanyLogo companyName={company.name} logoUrl={company.logoUrl} size="lg" />
                </div>

                {/* Identity Details */}
                <div className="min-w-0 flex-1 pt-0.5">
                  <h3 className="text-base font-bold text-white group-hover:text-brand-300 transition-colors tracking-tight truncate">
                    {company.name}
                  </h3>
                  <div className="text-xs text-slate-400 font-normal mt-0.5 truncate">
                    {company.industry}
                  </div>
                  {company.location && (
                    <div className="text-xs text-slate-400 flex items-center gap-1.5 mt-1.5 truncate">
                      <MapPin className="w-3.5 h-3.5 text-slate-500 flex-shrink-0" />
                      <span className="truncate">{company.location}</span>
                    </div>
                  )}
                </div>
              </div>

              {/* Bottom Row: Alumni Count + Circular Arrow */}
              <div className="pt-3.5 mt-5 border-t border-slate-800/80 flex items-center justify-between">
                {fullDirectory ? (
                  <div className="flex items-center gap-1.5">
                    <Users className="w-3.5 h-3.5 text-brand-400 flex-shrink-0" />
                    <span className="text-xs font-mono font-medium text-brand-400">
                      {company.alumniCount} IBA alumni
                    </span>
                  </div>
                ) : (
                  <div className="flex items-center gap-1.5 text-xs text-slate-400">
                    <Lock className="w-3.5 h-3.5 text-slate-500 flex-shrink-0" />
                    <span>Log in to see IBA alumni</span>
                  </div>
                )}

                <div className="w-7 h-7 rounded-full bg-slate-800/80 border border-slate-700/80 group-hover:bg-[#157F4A] group-hover:border-transparent text-slate-400 group-hover:text-white flex items-center justify-center transition-all shadow-xs flex-shrink-0">
                  <ArrowRight className="w-3.5 h-3.5 group-hover:translate-x-0.5 transition-transform" />
                </div>
              </div>
            </div>
          ))}
        </div>
      ) : (
        /* List View */
        <div className="bg-[#0F0F11]/90 border border-slate-800/90 rounded-2xl divide-y divide-slate-800/80 mb-10 overflow-hidden shadow-lg backdrop-blur-md">
          {paginatedCompanies.map((company) => (
            <div
              key={company.id}
              onClick={() => onSelectCompany(company.slug)}
              className="p-4 sm:p-5 flex items-center justify-between gap-4 hover:bg-[#141416]/70 transition-colors cursor-pointer group"
            >
              <div className="flex items-center gap-4 min-w-0">
                <div className="w-12 h-12 rounded-xl bg-white p-2 flex items-center justify-center flex-shrink-0 shadow-sm border border-slate-200/20">
                  <CompanyLogo companyName={company.name} logoUrl={company.logoUrl} size="md" />
                </div>
                <div className="min-w-0">
                  <h3 className="text-base font-bold text-white group-hover:text-brand-300 transition-colors tracking-tight truncate">
                    {company.name}
                  </h3>
                  <div className="flex flex-wrap items-center gap-2 text-xs text-slate-400 mt-0.5">
                    <span>{company.industry}</span>
                    {company.location && (
                      <>
                        <span>•</span>
                        <span className="flex items-center gap-1">
                          <MapPin className="w-3 h-3 text-slate-500" />
                          {company.location}
                        </span>
                      </>
                    )}
                  </div>
                </div>
              </div>

              <div className="flex items-center gap-5 flex-shrink-0">
                {fullDirectory && (
                  <div className="flex items-center gap-1.5 text-xs font-mono font-semibold text-brand-400">
                    <Users className="w-3.5 h-3.5" />
                    <span>{company.alumniCount} IBA alumni</span>
                  </div>
                )}
                <div className="w-8 h-8 rounded-full bg-slate-800/80 border border-slate-700/80 group-hover:bg-[#157F4A] group-hover:border-transparent text-slate-400 group-hover:text-white flex items-center justify-center transition-all shadow-xs">
                  <ArrowRight className="w-4 h-4 group-hover:translate-x-0.5 transition-transform" />
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* 6. Dynamic Pagination */}
      {totalPages > 1 && (
        <div className="flex items-center justify-center gap-1.5 py-6">
          {/* Previous Page Button */}
          <button
            onClick={() => setCurrentPage(prev => Math.max(1, prev - 1))}
            disabled={currentPage === 1}
            className="w-9 h-9 rounded-xl bg-slate-900/80 border border-slate-800 text-slate-300 hover:text-white hover:border-slate-700 disabled:opacity-30 disabled:pointer-events-none flex items-center justify-center transition-all cursor-pointer shadow-xs"
            title="Previous page"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>

          {/* Page Number Buttons */}
          {paginationRange.map((pageItem, idx) => {
            if (pageItem === '...') {
              return (
                <span key={`dots-${idx}`} className="w-9 h-9 flex items-center justify-center text-slate-500 text-xs">
                  ...
                </span>
              );
            }

            const pageNum = Number(pageItem);
            const isCurrent = pageNum === currentPage;

            return (
              <button
                key={`page-${pageNum}`}
                onClick={() => setCurrentPage(pageNum)}
                className={`w-9 h-9 rounded-xl text-xs font-semibold transition-all cursor-pointer shadow-xs ${
                  isCurrent
                    ? 'bg-[#157F4A] text-white shadow-brand-500/20'
                    : 'bg-slate-900/80 border border-slate-800 text-slate-300 hover:text-white hover:border-slate-700'
                }`}
              >
                {pageNum}
              </button>
            );
          })}

          {/* Next Page Button */}
          <button
            onClick={() => setCurrentPage(prev => Math.min(totalPages, prev + 1))}
            disabled={currentPage === totalPages}
            className="w-9 h-9 rounded-xl bg-slate-900/80 border border-slate-800 text-slate-300 hover:text-white hover:border-slate-700 disabled:opacity-30 disabled:pointer-events-none flex items-center justify-center transition-all cursor-pointer shadow-xs"
            title="Next page"
          >
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>
      )}
    </div>
  );
};
