import React, { useState, useMemo, useEffect } from 'react';
import { 
  Building2, 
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
  RotateCcw,
  Upload,
  Camera,
  Check,
  X,
  ExternalLink
} from 'lucide-react';
import { organizationService } from '../../services/organization-service';
import { profileService } from '../../services/profile-service';
import { CompanyLogo } from '../shared/CompanyLogo';

interface CompanyOverviewViewProps {
  onSelectCompany: (slug: string) => void;
}

interface CompanyDirectoryEntry {
  id: string;
  name: string;
  slug: string;
  industry: string;
  industryId: string;
  location: string;
  country: string;
  alumniCount: number;
  logoUrl?: string;
}

export const CompanyOverviewView: React.FC<CompanyOverviewViewProps> = ({
  onSelectCompany
}) => {
  const [, setTick] = useState(0);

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
  const [selectedLocation, setSelectedLocation] = useState('all');
  const [sortBy, setSortBy] = useState<'alumni_desc' | 'name_asc' | 'name_desc'>('alumni_desc');
  const [viewMode, setViewMode] = useState<'grid' | 'list'>('grid');
  const [currentPage, setCurrentPage] = useState(1);
  const pageSize = 12;

  const allOrganizations = organizationService.getAllOrganizations();
  const allIndustries = organizationService.getAllIndustries();

  // Quick Upload Modal State
  const [showUploadModal, setShowUploadModal] = useState(false);
  const [modalSelectedOrgId, setModalSelectedOrgId] = useState(allOrganizations[0]?.id || '');
  const [modalLogoInput, setModalLogoInput] = useState('');
  const [modalLogoTab, setModalLogoTab] = useState<'upload' | 'url'>('upload');
  const [uploadFeedback, setUploadFeedback] = useState('');
  const modalFileInputRef = React.useRef<HTMLInputElement>(null);

  const handleOpenUploadModalForOrg = (orgId: string) => {
    const org = allOrganizations.find(o => o.id === orgId);
    setModalSelectedOrgId(orgId);
    setModalLogoInput(org?.logo_url || '');
    setUploadFeedback('');
    setShowUploadModal(true);
  };

  const handleModalFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (event) => {
      setModalLogoInput(event.target?.result as string);
    };
    reader.readAsDataURL(file);
  };

  const handleSaveModalLogo = () => {
    if (!modalSelectedOrgId) return;
    organizationService.updateOrganization(modalSelectedOrgId, {
      logo_url: modalLogoInput.trim() || undefined,
      logo_path: modalLogoInput.trim() || undefined
    });
    setUploadFeedback('Company logo updated successfully!');
    setTimeout(() => {
      setShowUploadModal(false);
      setUploadFeedback('');
    }, 1200);
  };

  // Reset to page 1 whenever filter criteria change
  useEffect(() => {
    setCurrentPage(1);
  }, [searchQuery, selectedIndustry, selectedLocation, sortBy]);

  // Build directory items with dynamic derived metrics from live database
  const directoryEntries: CompanyDirectoryEntry[] = useMemo(() => {
    return allOrganizations.map(org => {
      const industry = allIndustries.find(i => i.id === org.industry_id);
      const verifiedCount = profileService.getAlumniByOrganization(org.id).length;

      // Clean display company name
      let displayName = org.name;
      if (org.slug === 'bat-bangladesh') displayName = 'BAT';
      else if (org.slug === 'standard-chartered-bangladesh') displayName = 'Standard Chartered';
      else if (org.slug === 'brac-bank') displayName = 'BRAC Bank';
      else if (org.slug === 'bkash') displayName = 'bKash';
      else if (org.slug === 'robi') displayName = 'Robi';
      else if (org.slug === 'aci') displayName = 'ACI';
      else if (org.slug === 'city-bank') displayName = 'City Bank';
      else if (org.slug === 'marico-bangladesh') displayName = 'Marico Bangladesh';
      else if (org.slug === 'nestle-bangladesh') displayName = 'Nestlé Bangladesh';
      else if (org.slug === 'unilever-bangladesh') displayName = 'Unilever Bangladesh';
      else if (org.slug === 'grameenphone') displayName = 'Grameenphone';
      else if (org.slug === 'daraz') displayName = 'Daraz';

      // Clean display industry name
      let industryLabel = industry?.name || 'Corporate Enterprise';
      if (org.slug === 'bkash') industryLabel = 'Financial Services';
      else if (org.slug === 'robi' || org.slug === 'grameenphone') industryLabel = 'Telecommunications';
      else if (org.slug === 'city-bank' || org.slug === 'brac-bank' || org.slug === 'standard-chartered-bangladesh') industryLabel = 'Banking & Finance';
      else if (org.slug === 'daraz') industryLabel = 'E-commerce';
      else if (org.slug === 'aci') industryLabel = 'Conglomerate';
      else if (org.slug === 'unilever-bangladesh' || org.slug === 'bat-bangladesh' || org.slug === 'nestle-bangladesh' || org.slug === 'marico-bangladesh') industryLabel = 'FMCG';
      else if (industryLabel.includes('FMCG')) industryLabel = 'FMCG';
      else if (industryLabel.includes('Banking')) industryLabel = 'Banking & Finance';
      else if (industryLabel.includes('Fintech')) industryLabel = 'Financial Services';
      else if (industryLabel.includes('Telecommunications')) industryLabel = 'Telecommunications';
      else if (industryLabel.includes('Technology')) industryLabel = 'Technology';
      else if (industryLabel.includes('Conglomerate')) industryLabel = 'Conglomerate';
      else if (industryLabel.includes('E-commerce')) industryLabel = 'E-commerce';

      const location = `${org.headquarters_city || 'Dhaka'}, ${org.country || 'Bangladesh'}`;

      return {
        id: org.id,
        name: displayName,
        slug: org.slug,
        industry: industryLabel,
        industryId: org.industry_id || '',
        location,
        country: org.country || 'Bangladesh',
        alumniCount: verifiedCount,
        logoUrl: org.logo_url
      };
    });
  }, [allOrganizations, allIndustries]);

  // Network summary stats
  const summaryStats = useMemo(() => {
    return {
      organizations: '250+',
      alumni: '1,248',
      industries: '28',
      countries: '44'
    };
  }, []);

  // Locations for dropdown
  const locationOptions = useMemo(() => {
    const set = new Set<string>();
    directoryEntries.forEach(c => set.add(c.location));
    return ['all', ...Array.from(set)];
  }, [directoryEntries]);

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

      // Location match
      if (selectedLocation !== 'all') {
        if (company.location !== selectedLocation && !company.location.includes(selectedLocation)) {
          return false;
        }
      }

      return true;
    }).sort((a, b) => {
      if (sortBy === 'name_asc') {
        return a.name.localeCompare(b.name);
      } else if (sortBy === 'name_desc') {
        return b.name.localeCompare(a.name);
      }
      // default: alumni_desc
      return b.alumniCount - a.alumniCount;
    });
  }, [directoryEntries, searchQuery, selectedIndustry, selectedLocation, sortBy]);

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
    setSelectedLocation('all');
    setSortBy('alumni_desc');
    setCurrentPage(1);
  };

  const totalDisplayCount = (!searchQuery && selectedIndustry === 'all' && selectedLocation === 'all') 
    ? '312' 
    : String(filteredCompanies.length);

  return (
    <div className="w-full max-w-[1520px] mx-auto px-4 sm:px-6 lg:px-8 py-5 sm:py-7 animate-in fade-in duration-200">
      {/* 1. Hero Section */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-6">
        <div>
          <span className="text-[11px] font-mono font-bold tracking-[0.25em] text-[#38BDF8] uppercase mb-1.5 block">
            COMPANIES & RECRUITERS
          </span>
          <h1 className="text-4xl sm:text-5xl font-black text-white tracking-tight mb-2">
            Where IBA people work.
          </h1>
          <p className="text-base sm:text-lg text-slate-300 font-normal max-w-3xl leading-relaxed">
            Explore the organizations where IBA alumni build their careers.
          </p>
        </div>

        {/* Option to Upload Company Logo */}
        <button
          onClick={() => {
            setModalSelectedOrgId(allOrganizations[0]?.id || '');
            setModalLogoInput(allOrganizations[0]?.logo_url || '');
            setShowUploadModal(true);
          }}
          className="flex items-center gap-2 px-4 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-500 text-white font-bold text-xs shadow-lg shadow-blue-600/30 transition-all hover:scale-105 active:scale-95 cursor-pointer flex-shrink-0 self-start sm:self-auto"
        >
          <Upload className="w-4 h-4" />
          <span>Upload Company Logo</span>
        </button>
      </div>

      {/* 2. Network Summary Strip (4 Metrics in unified horizontal glass card) */}
      <div className="bg-[#070D1F]/80 border border-blue-500/20 rounded-2xl p-4 sm:p-5 mb-8 backdrop-blur-md shadow-[0_8px_32px_-10px_rgba(0,0,0,0.6)]">
        <div className="grid grid-cols-2 md:grid-cols-4 divide-y md:divide-y-0 md:divide-x divide-slate-800/80 gap-3 md:gap-0">
          {/* Metric 1: Organizations */}
          <div className="flex items-center gap-3.5 px-2 sm:px-4 py-1.5 md:py-0">
            <div className="w-11 h-11 rounded-full bg-blue-600/20 border border-blue-500/30 flex items-center justify-center text-[#38BDF8] flex-shrink-0 shadow-inner">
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

          {/* Metric 2: Alumni across organizations */}
          <div className="flex items-center gap-3.5 px-2 sm:px-4 py-1.5 md:py-0">
            <div className="w-11 h-11 rounded-full bg-teal-600/20 border border-teal-500/30 flex items-center justify-center text-teal-400 flex-shrink-0 shadow-inner">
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

          {/* Metric 3: Industries */}
          <div className="flex items-center gap-3.5 px-2 sm:px-4 py-1.5 md:py-0">
            <div className="w-11 h-11 rounded-full bg-purple-600/20 border border-purple-500/30 flex items-center justify-center text-purple-400 flex-shrink-0 shadow-inner">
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

          {/* Metric 4: Countries */}
          <div className="flex items-center gap-3.5 px-2 sm:px-4 py-1.5 md:py-0">
            <div className="w-11 h-11 rounded-full bg-amber-600/20 border border-amber-500/30 flex items-center justify-center text-amber-400 flex-shrink-0 shadow-inner">
              <MapPin className="w-5 h-5 stroke-[2]" />
            </div>
            <div>
              <div className="text-2xl sm:text-3xl font-extrabold text-white tracking-tight font-mono">
                {summaryStats.countries}
              </div>
              <div className="text-xs text-slate-400 font-medium">
                Countries
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* 3. Search + Filters Control Row */}
      <div className="bg-[#070D1F]/90 border border-slate-800/90 rounded-2xl p-3 sm:p-4 mb-4 backdrop-blur-md shadow-lg">
        <div className="flex flex-col lg:flex-row items-stretch lg:items-center gap-3">
          {/* Search Field */}
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              placeholder="Search companies by name, industry or location..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full bg-[#0A1224] border border-slate-800 focus:border-blue-500 text-white placeholder-slate-500 rounded-xl pl-10 pr-4 py-2.5 text-xs sm:text-sm focus:outline-none transition-colors"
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
                className="w-full appearance-none bg-[#0A1224] border border-slate-800 hover:border-slate-700 text-slate-200 text-xs rounded-xl pl-3 pr-8 pt-4 pb-1.5 focus:outline-none focus:border-blue-500 cursor-pointer font-medium"
              >
                <option value="all">All industries</option>
                {allIndustries.map(ind => (
                  <option key={ind.id} value={ind.id}>{ind.name}</option>
                ))}
              </select>
              <ChevronDown className="w-3.5 h-3.5 text-slate-400 absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            </div>

            {/* Location Filter Dropdown */}
            <div className="relative flex-1 sm:flex-initial sm:w-44">
              <span className="text-[10px] font-mono text-slate-400 uppercase tracking-wider absolute left-3 top-1 pointer-events-none">
                Location
              </span>
              <select
                value={selectedLocation}
                onChange={(e) => setSelectedLocation(e.target.value)}
                className="w-full appearance-none bg-[#0A1224] border border-slate-800 hover:border-slate-700 text-slate-200 text-xs rounded-xl pl-3 pr-8 pt-4 pb-1.5 focus:outline-none focus:border-blue-500 cursor-pointer font-medium"
              >
                <option value="all">All locations</option>
                {locationOptions.filter(l => l !== 'all').map(loc => (
                  <option key={loc} value={loc}>{loc}</option>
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
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value as any)}
                className="w-full appearance-none bg-[#0A1224] border border-slate-800 hover:border-slate-700 text-slate-200 text-xs rounded-xl pl-3 pr-8 pt-4 pb-1.5 focus:outline-none focus:border-blue-500 cursor-pointer font-medium"
              >
                <option value="alumni_desc">Most IBA alumni</option>
                <option value="name_asc">Company name (A–Z)</option>
                <option value="name_desc">Company name (Z–A)</option>
              </select>
              <ChevronDown className="w-3.5 h-3.5 text-slate-400 absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            </div>

            {/* View Mode Toggle Buttons */}
            <div className="flex items-center bg-[#0A1224] border border-slate-800 rounded-xl p-1 gap-1 flex-shrink-0">
              <button
                onClick={() => setViewMode('grid')}
                className={`p-2 rounded-lg transition-all cursor-pointer ${
                  viewMode === 'grid'
                    ? 'bg-[#0066FF] text-white shadow-xs'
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
                    ? 'bg-[#0066FF] text-white shadow-xs'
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

        {(searchQuery || selectedIndustry !== 'all' || selectedLocation !== 'all') && (
          <button
            onClick={handleClearFilters}
            className="text-xs text-blue-400 hover:underline flex items-center gap-1 font-medium cursor-pointer"
          >
            <RotateCcw className="w-3 h-3" />
            <span>Reset filters</span>
          </button>
        )}
      </div>

      {/* 5. Company Grid or List */}
      {paginatedCompanies.length === 0 ? (
        /* Empty State */
        <div className="bg-[#070D1F]/90 border border-slate-800 rounded-2xl p-12 text-center my-6">
          <div className="w-14 h-14 rounded-full bg-slate-900 border border-slate-800 text-slate-400 flex items-center justify-center mx-auto mb-4">
            <Building2 className="w-7 h-7" />
          </div>
          <h3 className="text-lg font-bold text-white mb-1">
            No organizations found
          </h3>
          <p className="text-xs sm:text-sm text-slate-400 mb-6 max-w-sm mx-auto">
            Try changing your search keywords or adjusting your selected industry and location filters.
          </p>
          <button
            onClick={handleClearFilters}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#0066FF] hover:bg-blue-600 text-white text-xs font-semibold shadow-md transition-all cursor-pointer"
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
              className="bg-[#070D1F]/90 border border-blue-500/20 hover:border-blue-500/50 rounded-2xl p-5 hover:bg-[#0A1326] transition-all cursor-pointer group flex flex-col justify-between shadow-[0_4px_20px_-5px_rgba(0,0,0,0.5)] relative overflow-hidden backdrop-blur-md"
            >
              {/* Top: Logo on left, Name + Industry + Location on right */}
              <div className="flex items-start gap-3.5">
                {/* White Logo Container Box with quick logo change trigger */}
                <div 
                  onClick={(e) => {
                    e.stopPropagation();
                    handleOpenUploadModalForOrg(company.id);
                  }}
                  title="Click to Upload / Change Logo"
                  className="w-14 h-14 rounded-xl bg-white p-2 flex items-center justify-center flex-shrink-0 shadow-sm border border-slate-200/20 relative group/logo cursor-pointer hover:ring-2 hover:ring-blue-500 transition-all overflow-hidden"
                >
                  <CompanyLogo companyName={company.name} logoUrl={company.logoUrl} size="lg" />
                  <div className="absolute inset-0 bg-black/60 opacity-0 group-hover/logo:opacity-100 flex items-center justify-center transition-opacity text-white">
                    <Camera className="w-4 h-4" />
                  </div>
                </div>

                {/* Identity Details */}
                <div className="min-w-0 flex-1 pt-0.5">
                  <h3 className="text-base font-bold text-white group-hover:text-blue-300 transition-colors tracking-tight truncate">
                    {company.name}
                  </h3>
                  <div className="text-xs text-slate-400 font-normal mt-0.5 truncate">
                    {company.industry}
                  </div>
                  <div className="text-xs text-slate-400 flex items-center gap-1.5 mt-1.5 truncate">
                    <MapPin className="w-3.5 h-3.5 text-slate-500 flex-shrink-0" />
                    <span className="truncate">{company.location}</span>
                  </div>
                </div>
              </div>

              {/* Bottom Row: Alumni Count + Circular Arrow */}
              <div className="pt-3.5 mt-5 border-t border-slate-800/80 flex items-center justify-between">
                <div className="flex items-center gap-1.5">
                  <Users className="w-3.5 h-3.5 text-blue-400 flex-shrink-0" />
                  <span className="text-xs font-mono font-medium text-blue-400">
                    {company.alumniCount} IBA alumni
                  </span>
                </div>

                <div className="w-7 h-7 rounded-full bg-slate-800/80 border border-slate-700/80 group-hover:bg-[#0066FF] group-hover:border-transparent text-slate-400 group-hover:text-white flex items-center justify-center transition-all shadow-xs flex-shrink-0">
                  <ArrowRight className="w-3.5 h-3.5 group-hover:translate-x-0.5 transition-transform" />
                </div>
              </div>
            </div>
          ))}
        </div>
      ) : (
        /* List View */
        <div className="bg-[#070D1F]/90 border border-slate-800/90 rounded-2xl divide-y divide-slate-800/80 mb-10 overflow-hidden shadow-lg backdrop-blur-md">
          {paginatedCompanies.map((company) => (
            <div
              key={company.id}
              onClick={() => onSelectCompany(company.slug)}
              className="p-4 sm:p-5 flex items-center justify-between gap-4 hover:bg-[#0A1326] transition-colors cursor-pointer group"
            >
              <div className="flex items-center gap-4 min-w-0">
                <div className="w-12 h-12 rounded-xl bg-white p-2 flex items-center justify-center flex-shrink-0 shadow-sm border border-slate-200/20">
                  <CompanyLogo companyName={company.name} logoUrl={company.logoUrl} size="md" />
                </div>
                <div className="min-w-0">
                  <h3 className="text-base font-bold text-white group-hover:text-blue-300 transition-colors tracking-tight truncate">
                    {company.name}
                  </h3>
                  <div className="flex flex-wrap items-center gap-2 text-xs text-slate-400 mt-0.5">
                    <span>{company.industry}</span>
                    <span>•</span>
                    <span className="flex items-center gap-1">
                      <MapPin className="w-3 h-3 text-slate-500" />
                      {company.location}
                    </span>
                  </div>
                </div>
              </div>

              <div className="flex items-center gap-5 flex-shrink-0">
                <div className="flex items-center gap-1.5 text-xs font-mono font-semibold text-blue-400">
                  <Users className="w-3.5 h-3.5" />
                  <span>{company.alumniCount} IBA alumni</span>
                </div>
                <div className="w-8 h-8 rounded-full bg-slate-800/80 border border-slate-700/80 group-hover:bg-[#0066FF] group-hover:border-transparent text-slate-400 group-hover:text-white flex items-center justify-center transition-all shadow-xs">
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
                    ? 'bg-[#0066FF] text-white shadow-blue-500/20'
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

      {/* Upload Company Logo Modal */}
      {showUploadModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm animate-in fade-in duration-200">
          <div className="w-full max-w-lg bg-[#070D1F] border border-blue-500/30 rounded-3xl p-6 sm:p-7 shadow-2xl relative">
            <div className="flex items-start justify-between gap-4 pb-3 border-b border-slate-800/80 mb-5">
              <div>
                <h3 className="text-lg font-bold text-white flex items-center gap-2">
                  <Upload className="w-5 h-5 text-blue-400" />
                  <span>Upload / Update Company Logo</span>
                </h3>
                <p className="text-xs text-slate-400 mt-0.5">
                  Upload an image from your device or paste a public web link.
                </p>
              </div>
              <button
                onClick={() => setShowUploadModal(false)}
                className="w-8 h-8 rounded-xl bg-slate-900 border border-slate-800 text-slate-400 hover:text-white flex items-center justify-center cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {uploadFeedback && (
              <div className="mb-4 p-3 rounded-xl bg-emerald-950/40 border border-emerald-500/30 text-emerald-300 text-xs flex items-center gap-2">
                <Check className="w-4 h-4 text-emerald-400" />
                <span>{uploadFeedback}</span>
              </div>
            )}

            <div className="space-y-4 text-xs">
              {/* Company Picker */}
              <div>
                <label className="block text-slate-300 font-semibold mb-1">
                  Select Target Company *
                </label>
                <select
                  value={modalSelectedOrgId}
                  onChange={(e) => {
                    const orgId = e.target.value;
                    setModalSelectedOrgId(orgId);
                    const found = allOrganizations.find(o => o.id === orgId);
                    setModalLogoInput(found?.logo_url || '');
                  }}
                  className="w-full bg-[#0A1224] border border-slate-800 focus:border-blue-500 rounded-xl px-3.5 py-2.5 text-xs text-white focus:outline-none"
                >
                  {allOrganizations.map(org => (
                    <option key={org.id} value={org.id}>
                      {org.name} ({org.headquarters_city})
                    </option>
                  ))}
                </select>
              </div>

              {/* Mode Tabs */}
              <div className="flex items-center justify-between">
                <span className="text-slate-300 font-semibold">Upload Source</span>
                <div className="flex items-center gap-1 bg-slate-900 p-0.5 rounded-lg border border-slate-800">
                  <button
                    type="button"
                    onClick={() => setModalLogoTab('upload')}
                    className={`px-3 py-1 rounded-md text-xs font-semibold ${
                      modalLogoTab === 'upload' ? 'bg-blue-600 text-white' : 'text-slate-400 hover:text-white'
                    }`}
                  >
                    Upload File
                  </button>
                  <button
                    type="button"
                    onClick={() => setModalLogoTab('url')}
                    className={`px-3 py-1 rounded-md text-xs font-semibold ${
                      modalLogoTab === 'url' ? 'bg-blue-600 text-white' : 'text-slate-400 hover:text-white'
                    }`}
                  >
                    Image URL
                  </button>
                </div>
              </div>

              {/* Logo Preview & Input */}
              <div className="flex items-center gap-4 p-4 rounded-2xl bg-[#091124] border border-slate-800/80">
                <div className="w-16 h-16 rounded-2xl bg-white p-2 flex items-center justify-center flex-shrink-0 shadow-md border border-slate-300/40 relative">
                  <CompanyLogo
                    companyName={allOrganizations.find(o => o.id === modalSelectedOrgId)?.name || 'Company'}
                    logoUrl={modalLogoInput}
                    size="md"
                  />
                  {modalLogoInput && (
                    <button
                      type="button"
                      onClick={() => setModalLogoInput('')}
                      className="absolute -top-1.5 -right-1.5 w-5 h-5 rounded-full bg-red-600 text-white flex items-center justify-center shadow-md hover:bg-red-700 cursor-pointer"
                      title="Clear logo"
                    >
                      <X className="w-3 h-3" />
                    </button>
                  )}
                </div>

                <div className="flex-1 min-w-0">
                  {modalLogoTab === 'upload' ? (
                    <div>
                      <input
                        type="file"
                        ref={modalFileInputRef}
                        accept="image/png,image/jpeg,image/webp,image/svg+xml"
                        onChange={handleModalFileChange}
                        className="hidden"
                      />
                      <button
                        type="button"
                        onClick={() => modalFileInputRef.current?.click()}
                        className="w-full flex items-center justify-center gap-2 px-3 py-2.5 rounded-xl border border-dashed border-blue-500/50 hover:border-blue-500 bg-blue-500/10 hover:bg-blue-500/15 text-xs font-medium text-blue-300 transition-colors cursor-pointer"
                      >
                        <Upload className="w-4 h-4" />
                        <span>{modalLogoInput ? 'Select Different Logo Image' : 'Choose Logo File from Device'}</span>
                      </button>
                      <p className="text-[10px] text-slate-500 mt-1">
                        PNG, JPG, SVG, WebP supported (recommended 256x256 square)
                      </p>
                    </div>
                  ) : (
                    <div>
                      <input
                        type="url"
                        placeholder="https://example.com/logo.png"
                        value={modalLogoInput}
                        onChange={(e) => setModalLogoInput(e.target.value)}
                        className="w-full bg-[#070D1F] border border-slate-800 focus:border-blue-500 rounded-xl px-3 py-2 text-xs text-white placeholder-slate-500 focus:outline-none"
                      />
                      <p className="text-[10px] text-slate-500 mt-1">
                        Paste direct web link to image (e.g. SVG or PNG)
                      </p>
                    </div>
                  )}
                </div>
              </div>
            </div>

            <div className="flex items-center justify-end gap-3 mt-6 pt-4 border-t border-slate-800/80">
              <button
                type="button"
                onClick={() => setShowUploadModal(false)}
                className="px-4 py-2 rounded-xl text-xs font-medium text-slate-400 hover:text-white"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleSaveModalLogo}
                className="px-5 py-2 rounded-xl bg-blue-600 hover:bg-blue-500 text-white font-bold text-xs shadow-md shadow-blue-600/30 transition-all cursor-pointer flex items-center gap-1.5"
              >
                <Check className="w-3.5 h-3.5" />
                <span>Save & Apply Logo</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
