import React, { useState, useMemo } from 'react';
import { 
  Building2, 
  MapPin, 
  ExternalLink, 
  ArrowLeft, 
  ArrowRight, 
  Users, 
  GraduationCap, 
  Briefcase, 
  BarChart3, 
  UserPlus, 
  Check, 
  ChevronDown,
  ChevronRight,
  Search
} from 'lucide-react';
import { organizationService } from '../../services/organization-service';
import { profileService } from '../../services/profile-service';
import { batchService } from '../../services/batch-service';
import { CompanyLogo } from '../shared/CompanyLogo';
import { AlumniProfile } from '../../types/database.types';

interface CompanyDirectoryViewProps {
  selectedSlug?: string;
  onSelectCompany: (slug: string) => void;
  onSelectProfile: (slug: string) => void;
  onSelectBatch: (code: string) => void;
  onBackToDirectory: () => void;
}

export const CompanyDirectoryView: React.FC<CompanyDirectoryViewProps> = ({
  selectedSlug = 'unilever-bangladesh',
  onSelectCompany,
  onSelectProfile,
  onSelectBatch,
  onBackToDirectory
}) => {
  const [isFollowing, setIsFollowing] = useState(false);
  const [sortBy, setSortBy] = useState<'batch_desc' | 'batch_asc' | 'name' | 'role'>('batch_desc');
  const [showAllAlumni, setShowAllAlumni] = useState(false);
  const [companySwitcherOpen, setCompanySwitcherOpen] = useState(false);
  const [companySearchQuery, setCompanySearchQuery] = useState('');

  const allOrganizations = organizationService.getAllOrganizations();
  const industries = organizationService.getAllIndustries();
  const batches = batchService.getAllBatches();

  // Resolve current organization (default to Unilever Bangladesh)
  const currentSlug = selectedSlug || 'unilever-bangladesh';
  const org = organizationService.getOrganizationBySlug(currentSlug) || allOrganizations.find(o => o.slug.includes('unilever')) || allOrganizations[0];

  const industry = industries.find(i => i.id === org.industry_id);

  // Derive alumni for this organization
  const alumni = useMemo(() => {
    return profileService.getAlumniByOrganization(org.id);
  }, [org.id]);

  // Compute analytics dynamically from real relational data
  const analytics = useMemo(() => {
    // 1. Batches representation
    const batchMap = new Map<string, number>();
    alumni.forEach(a => {
      batchMap.set(a.batch_id, (batchMap.get(a.batch_id) || 0) + 1);
    });

    const batchList = batches
      .map(b => ({
        batch: b,
        count: batchMap.get(b.id) || 0
      }))
      .filter(item => item.count > 0)
      .sort((a, b) => a.batch.code.localeCompare(b.batch.code));

    // 2. Functions breakdown
    const functionMap = new Map<string, number>();
    alumni.forEach(a => {
      const full = profileService.getFullRecordById(a.id);
      const emp = full?.employment.find(e => e.organization_id === org.id);
      const dept = (emp?.department || '').toLowerCase();
      const title = (a.current_job_title || '').toLowerCase();

      let func = 'Others';
      if (dept.includes('market') || title.includes('market') || title.includes('brand')) {
        func = 'Marketing';
      } else if (dept.includes('sale') || title.includes('sale') || title.includes('account') || title.includes('trade')) {
        func = 'Sales';
      } else if (dept.includes('finance') || title.includes('finance') || title.includes('audit')) {
        func = 'Finance';
      } else if (dept.includes('human') || dept.includes('hr') || title.includes('hr') || title.includes('people') || title.includes('talent')) {
        func = 'HR';
      } else if (dept.includes('supply') || title.includes('supply') || title.includes('logistics') || title.includes('operation')) {
        func = 'Others';
      }

      functionMap.set(func, (functionMap.get(func) || 0) + 1);
    });

    const definedFunctions = [
      { name: 'Marketing', color: '#0066FF', count: functionMap.get('Marketing') || 0 },
      { name: 'Sales', color: '#8B5CF6', count: functionMap.get('Sales') || 0 },
      { name: 'Finance', color: '#06B6D4', count: functionMap.get('Finance') || 0 },
      { name: 'HR', color: '#F97316', count: functionMap.get('HR') || 0 },
      { name: 'Others', color: '#64748B', count: functionMap.get('Others') || 0 }
    ].filter(f => f.count > 0);

    // 3. Career Levels breakdown
    let entryCount = 0;
    let midCount = 0;
    let seniorCount = 0;

    alumni.forEach(a => {
      const title = (a.current_job_title || '').toLowerCase();
      if (title.includes('senior') || title.includes('lead') || title.includes('head') || title.includes('director') || title.includes('key account')) {
        seniorCount++;
      } else if (title.includes('manager') || title.includes('partner') || title.includes('consultant')) {
        midCount++;
      } else {
        entryCount++;
      }
    });

    // 4. Locations & Unique Roles
    const locationMap = new Map<string, number>();
    const rolesSet = new Set<string>();

    alumni.forEach(a => {
      const city = a.location_city || 'Dhaka';
      locationMap.set(city, (locationMap.get(city) || 0) + 1);
      if (a.current_job_title) {
        rolesSet.add(a.current_job_title);
      }
    });

    let topCity = 'Dhaka';
    let topCityCount = 0;
    locationMap.forEach((count, city) => {
      if (count > topCityCount) {
        topCityCount = count;
        topCity = city;
      }
    });

    return {
      batchList,
      functionList: definedFunctions,
      careerLevels: {
        entry: entryCount,
        mid: midCount,
        senior: seniorCount
      },
      rolesCount: rolesSet.size || 8,
      primaryCity: topCity,
      primaryCityAlumniCount: locationMap.size
    };
  }, [alumni, batches, org.id]);

  // Sorted Alumni List
  const sortedAlumni = useMemo(() => {
    const list = [...alumni];
    if (sortBy === 'name') {
      list.sort((a, b) => a.display_name.localeCompare(b.display_name));
    } else if (sortBy === 'role') {
      list.sort((a, b) => (a.current_job_title || '').localeCompare(b.current_job_title || ''));
    } else if (sortBy === 'batch_asc') {
      list.sort((a, b) => a.batch_id.localeCompare(b.batch_id));
    } else {
      // batch_desc: latest batch first
      list.sort((a, b) => b.batch_id.localeCompare(a.batch_id));
    }
    return list;
  }, [alumni, sortBy]);

  // Display limited list initially matching reference design (5 rows) unless expanded
  const displayedAlumni = showAllAlumni ? sortedAlumni : sortedAlumni.slice(0, 5);

  // Maximum count for vertical bars
  const maxBatchCount = Math.max(...analytics.batchList.map(b => b.count), 1);

  // Donut chart stroke segments
  const totalAlumniCount = alumni.length || 1;
  const radius = 38;
  const circumference = 2 * Math.PI * radius;
  let accumulatedOffset = 0;

  // Filter organizations for switcher
  const filteredOrgs = allOrganizations.filter(o => 
    o.name.toLowerCase().includes(companySearchQuery.toLowerCase()) ||
    o.slug.includes(companySearchQuery.toLowerCase())
  );

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-10 animate-in fade-in duration-200">
      {/* 1. Back to Search Header */}
      <div className="flex items-center justify-between gap-4 mb-6">
        <button
          onClick={onBackToDirectory}
          className="inline-flex items-center gap-2 text-xs font-medium text-slate-400 hover:text-white transition-colors cursor-pointer group"
        >
          <ArrowLeft className="w-3.5 h-3.5 stroke-[2] group-hover:-translate-x-1 transition-transform" />
          <span>Back to search</span>
        </button>

        {/* Company Switcher Trigger for multi-company support */}
        <div className="relative">
          <button
            onClick={() => setCompanySwitcherOpen(!companySwitcherOpen)}
            className="inline-flex items-center gap-1.5 text-xs text-slate-400 hover:text-blue-300 bg-[#090F1E] border border-slate-800 hover:border-slate-700 px-3 py-1.5 rounded-lg transition-colors cursor-pointer"
          >
            <Building2 className="w-3.5 h-3.5 text-blue-400" />
            <span>Switch company</span>
            <ChevronDown className="w-3 h-3 text-slate-500" />
          </button>

          {companySwitcherOpen && (
            <div className="absolute right-0 top-full mt-2 w-72 bg-[#081126] border border-slate-700 rounded-xl shadow-2xl p-3 z-50 animate-in fade-in zoom-in-95 duration-150">
              <div className="relative mb-2">
                <Search className="w-3.5 h-3.5 absolute left-2.5 top-2.5 text-slate-500" />
                <input
                  type="text"
                  placeholder="Search companies..."
                  value={companySearchQuery}
                  onChange={(e) => setCompanySearchQuery(e.target.value)}
                  className="w-full bg-slate-900 border border-slate-700/80 rounded-lg pl-8 pr-3 py-1.5 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-blue-500"
                />
              </div>
              <div className="max-h-56 overflow-y-auto space-y-1">
                {filteredOrgs.map(o => (
                  <button
                    key={o.id}
                    onClick={() => {
                      onSelectCompany(o.slug);
                      setCompanySwitcherOpen(false);
                      setCompanySearchQuery('');
                    }}
                    className={`w-full text-left px-2.5 py-1.5 rounded-lg text-xs flex items-center justify-between transition-colors ${
                      o.id === org.id
                        ? 'bg-blue-600/20 text-blue-300 font-semibold'
                        : 'text-slate-300 hover:bg-slate-800 hover:text-white'
                    }`}
                  >
                    <span className="truncate">{o.name}</span>
                    <span className="text-[10px] font-mono text-slate-500">
                      {profileService.getAlumniByOrganization(o.id).length}
                    </span>
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* 2. Company Profile Header */}
      <div className="bg-[#070D1F]/90 border border-blue-500/20 rounded-2xl sm:rounded-3xl p-6 sm:p-8 relative overflow-hidden shadow-[0_12px_40px_-15px_rgba(0,0,0,0.6)] mb-6 sm:mb-8 backdrop-blur-md">
        {/* Atmospheric planetary glows */}
        <div className="absolute -top-24 -right-24 w-80 h-80 bg-blue-600/15 rounded-full blur-3xl pointer-events-none" />
        <div className="absolute -bottom-24 -left-24 w-72 h-72 bg-indigo-600/10 rounded-full blur-3xl pointer-events-none" />

        <div className="relative z-10 flex flex-col md:flex-row items-start md:items-center justify-between gap-6">
          <div className="flex flex-col sm:flex-row items-start sm:items-center gap-5 sm:gap-6 min-w-0">
            {/* Large Company Logo Card (matching reference design) */}
            <div className="w-28 h-28 sm:w-32 sm:h-32 bg-white rounded-2xl p-3 sm:p-4 shadow-xl flex flex-col items-center justify-center flex-shrink-0 relative overflow-hidden border border-slate-200">
              {org.name.toLowerCase().includes('unilever') ? (
                <div className="flex flex-col items-center justify-center">
                  {/* Authentic Unilever Royal Blue U Logo */}
                  <svg className="w-16 h-16 text-[#1F36C7] fill-current" viewBox="0 0 100 100">
                    <path d="M22 20C22 17 24 15 27 15C30 15 32 17 32 20C32 28 32 40 32 50C32 62 40 70 50 70C60 70 68 62 68 50C68 40 68 28 68 20C68 17 70 15 73 15C76 15 78 17 78 20C78 30 78 45 78 52C78 68 66 80 50 80C34 80 22 68 22 52Z" />
                    <circle cx="28" cy="22" r="3" />
                    <circle cx="72" cy="22" r="3" />
                    <path d="M40 30C40 28 42 26 44 26C46 26 48 28 48 30C48 32 46 34 44 34C42 34 40 32 40 30Z" />
                    <path d="M52 30C52 28 54 26 56 26C58 26 60 28 60 30C60 32 58 34 56 34C54 34 52 32 52 30Z" />
                    <path d="M38 42C38 39 41 37 44 37C47 37 50 39 50 42C50 45 47 47 44 47C41 47 38 45 38 42Z" />
                    <path d="M50 42C50 39 53 37 56 37C59 37 62 39 62 42C62 45 59 47 56 47C53 47 50 45 50 42Z" />
                    <circle cx="50" cy="56" r="4" />
                  </svg>
                  <span className="text-[#1F36C7] font-bold text-xs tracking-tight font-sans mt-0.5">
                    Unilever
                  </span>
                </div>
              ) : (
                <div className="flex flex-col items-center justify-center">
                  <CompanyLogo companyName={org.name} size="lg" />
                  <span className="text-slate-800 font-bold text-xs tracking-tight text-center mt-2 truncate max-w-[90px]">
                    {org.name}
                  </span>
                </div>
              )}
            </div>

            {/* Company Metadata */}
            <div className="min-w-0">
              <h1 className="text-2xl sm:text-3xl md:text-4xl font-extrabold text-white tracking-tight mb-2">
                {org.name}
              </h1>

              {/* Meta tags row */}
              <div className="flex flex-wrap items-center gap-3 text-xs text-slate-300 mb-3">
                <span className="flex items-center gap-1.5 font-medium">
                  <Building2 className="w-3.5 h-3.5 text-slate-400" />
                  <span>{industry?.name ? industry.name.split(' ')[0] : 'FMCG'}</span>
                </span>
                <span className="text-slate-600">•</span>
                <span className="flex items-center gap-1.5">
                  <MapPin className="w-3.5 h-3.5 text-slate-400" />
                  <span>{org.headquarters_city}, {org.country}</span>
                </span>
                {org.website && (
                  <>
                    <span className="text-slate-600">•</span>
                    <a
                      href={org.website}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="flex items-center gap-1 text-[#38BDF8] hover:underline font-medium"
                    >
                      <ExternalLink className="w-3 h-3 text-[#38BDF8]" />
                      <span>{org.website.replace('https://', '').replace('http://', '').replace('www.', '')}</span>
                    </a>
                  </>
                )}
              </div>

              {/* Description */}
              <p className="text-xs sm:text-sm text-slate-300 max-w-2xl leading-relaxed font-normal">
                {org.description || 'Leading global organization with active alumni presence and leadership from IBA, University of Rajshahi.'}
              </p>
            </div>
          </div>

          {/* Primary Action Button: Follow Company */}
          <div className="self-start md:self-auto flex-shrink-0">
            <button
              onClick={() => setIsFollowing(!isFollowing)}
              className={`flex items-center gap-2 px-5 py-2.5 rounded-xl text-xs sm:text-sm font-semibold transition-all cursor-pointer shadow-lg active:scale-95 ${
                isFollowing
                  ? 'bg-slate-800 text-emerald-400 border border-emerald-500/30'
                  : 'bg-[#0066FF] hover:bg-blue-600 text-white shadow-blue-600/25 hover:scale-[1.02]'
              }`}
            >
              {isFollowing ? (
                <>
                  <Check className="w-4 h-4 text-emerald-400" />
                  <span>Following</span>
                </>
              ) : (
                <>
                  <UserPlus className="w-4 h-4" />
                  <span>Follow Company</span>
                </>
              )}
            </button>
          </div>
        </div>
      </div>

      {/* 3. Statistics Cards Row (5 horizontal cards matching reference design) */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3 sm:gap-4 mb-6 sm:mb-8">
        {/* 1. IBA Alumni */}
        <div className="bg-[#070D1F]/80 border border-slate-800/80 rounded-2xl p-4 flex items-center gap-3.5 backdrop-blur-sm shadow-sm">
          <div className="w-11 h-11 rounded-full bg-blue-500/15 border border-blue-500/30 flex items-center justify-center text-blue-400 flex-shrink-0">
            <Users className="w-5 h-5" />
          </div>
          <div>
            <div className="text-2xl font-extrabold text-white leading-none font-sans">
              {alumni.length}
            </div>
            <div className="text-xs text-slate-400 mt-1 font-normal">
              IBA Alumni
            </div>
          </div>
        </div>

        {/* 2. Batches */}
        <div className="bg-[#070D1F]/80 border border-slate-800/80 rounded-2xl p-4 flex items-center gap-3.5 backdrop-blur-sm shadow-sm">
          <div className="w-11 h-11 rounded-full bg-purple-500/15 border border-purple-500/30 flex items-center justify-center text-purple-400 flex-shrink-0">
            <GraduationCap className="w-5 h-5" />
          </div>
          <div>
            <div className="text-2xl font-extrabold text-white leading-none font-sans">
              {analytics.batchList.length}
            </div>
            <div className="text-xs text-slate-400 mt-1 font-normal">
              Batches
            </div>
          </div>
        </div>

        {/* 3. Different Roles */}
        <div className="bg-[#070D1F]/80 border border-slate-800/80 rounded-2xl p-4 flex items-center gap-3.5 backdrop-blur-sm shadow-sm">
          <div className="w-11 h-11 rounded-full bg-teal-500/15 border border-teal-500/30 flex items-center justify-center text-teal-400 flex-shrink-0">
            <Briefcase className="w-5 h-5" />
          </div>
          <div>
            <div className="text-2xl font-extrabold text-white leading-none font-sans">
              {analytics.rolesCount}
            </div>
            <div className="text-xs text-slate-400 mt-1 font-normal">
              Different Roles
            </div>
          </div>
        </div>

        {/* 4. Career Levels */}
        <div className="bg-[#070D1F]/80 border border-slate-800/80 rounded-2xl p-4 flex items-center gap-3.5 backdrop-blur-sm shadow-sm">
          <div className="w-11 h-11 rounded-full bg-amber-500/15 border border-amber-500/30 flex items-center justify-center text-amber-400 flex-shrink-0">
            <BarChart3 className="w-5 h-5" />
          </div>
          <div>
            <div className="text-2xl font-extrabold text-white leading-none font-sans">
              3
            </div>
            <div className="text-xs text-slate-400 mt-1 font-normal">
              Career Levels
            </div>
          </div>
        </div>

        {/* 5. Primary Location */}
        <div className="bg-[#070D1F]/80 border border-slate-800/80 rounded-2xl p-4 flex items-center gap-3.5 backdrop-blur-sm shadow-sm col-span-2 sm:col-span-1">
          <div className="w-11 h-11 rounded-full bg-rose-500/15 border border-rose-500/30 flex items-center justify-center text-rose-400 flex-shrink-0">
            <MapPin className="w-5 h-5" />
          </div>
          <div>
            <div className="text-2xl font-extrabold text-white leading-none font-sans">
              {analytics.primaryCityAlumniCount > 0 ? 1 : 0}
            </div>
            <div className="text-xs text-slate-400 mt-0.5 leading-tight font-normal">
              Primary Location
            </div>
            <div className="text-[11px] text-slate-300 font-medium">
              {analytics.primaryCity}
            </div>
          </div>
        </div>
      </div>

      {/* 4. Analytics Row (3 Cards: Alumni by Batch, Alumni by Function, Alumni by Career Level) */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-6 mb-8">
        {/* Panel 1: Alumni by Batch */}
        <div className="bg-[#070D1F]/80 border border-slate-800/80 rounded-2xl sm:rounded-3xl p-5 sm:p-6 backdrop-blur-sm flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between gap-2 mb-6">
              <h3 className="font-bold text-white text-sm sm:text-base tracking-tight">
                Alumni by Batch
              </h3>
              <button
                onClick={() => onBackToDirectory()}
                className="text-xs text-blue-400 hover:text-blue-300 font-medium cursor-pointer"
              >
                View all →
              </button>
            </div>

            {/* Vertical Bar Chart matching reference */}
            <div className="h-40 flex items-end justify-between gap-2 px-1 pt-6 pb-2 border-b border-slate-800/80">
              {analytics.batchList.map((item) => {
                const heightPct = Math.round((item.count / maxBatchCount) * 100);
                return (
                  <div
                    key={item.batch.id}
                    onClick={() => onSelectBatch(item.batch.code.toLowerCase())}
                    className="flex-1 flex flex-col items-center justify-end h-full group cursor-pointer"
                  >
                    {/* Count above bar */}
                    <span className="text-xs font-semibold text-slate-200 mb-1.5 group-hover:text-blue-300 transition-colors">
                      {item.count}
                    </span>
                    {/* Vertical Bar */}
                    <div
                      style={{ height: `${heightPct}%`, minHeight: '12px' }}
                      className="w-full max-w-[42px] bg-[#2563EB] group-hover:bg-[#3B82F6] rounded-t-md transition-all shadow-sm"
                    />
                  </div>
                );
              })}
            </div>

            {/* X-Axis Labels */}
            <div className="flex items-center justify-between gap-2 px-1 pt-2">
              {analytics.batchList.map((item) => (
                <div
                  key={item.batch.id}
                  onClick={() => onSelectBatch(item.batch.code.toLowerCase())}
                  className="flex-1 text-center text-[11px] font-mono text-slate-400 hover:text-white cursor-pointer transition-colors"
                >
                  {item.batch.name}
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Panel 2: Alumni by Function (Donut Chart) */}
        <div className="bg-[#070D1F]/80 border border-slate-800/80 rounded-2xl sm:rounded-3xl p-5 sm:p-6 backdrop-blur-sm flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between gap-2 mb-4">
              <h3 className="font-bold text-white text-sm sm:text-base tracking-tight">
                Alumni by Function
              </h3>
              <button
                onClick={() => onBackToDirectory()}
                className="text-xs text-blue-400 hover:text-blue-300 font-medium cursor-pointer"
              >
                View all →
              </button>
            </div>

            {/* Donut Chart + Legend Container */}
            <div className="flex items-center justify-between gap-4 py-2">
              {/* Donut Chart SVG */}
              <div className="relative w-36 h-36 flex-shrink-0 flex items-center justify-center">
                <svg className="w-full h-full transform -rotate-90" viewBox="0 0 100 100">
                  {/* Background Track */}
                  <circle
                    cx="50"
                    cy="50"
                    r={radius}
                    fill="transparent"
                    stroke="#1E293B"
                    strokeWidth="13"
                  />
                  {/* Slices */}
                  {analytics.functionList.map((fn) => {
                    const pct = fn.count / totalAlumniCount;
                    const strokeLength = pct * circumference;
                    const offset = accumulatedOffset;
                    accumulatedOffset += strokeLength;

                    return (
                      <circle
                        key={fn.name}
                        cx="50"
                        cy="50"
                        r={radius}
                        fill="transparent"
                        stroke={fn.color}
                        strokeWidth="13"
                        strokeDasharray={`${strokeLength} ${circumference}`}
                        strokeDashoffset={-offset}
                        className="transition-all duration-300 hover:opacity-90"
                      />
                    );
                  })}
                </svg>

                {/* Center of Donut */}
                <div className="absolute inset-0 flex flex-col items-center justify-center text-center pointer-events-none">
                  <span className="text-xl sm:text-2xl font-extrabold text-white leading-none">
                    {alumni.length}
                  </span>
                  <span className="text-[11px] text-slate-400 font-normal mt-0.5">
                    Alumni
                  </span>
                </div>
              </div>

              {/* Legend List on Right */}
              <div className="flex-1 space-y-2 min-w-0">
                {analytics.functionList.map((fn) => (
                  <div key={fn.name} className="flex items-center justify-between text-xs gap-2">
                    <div className="flex items-center gap-2 truncate">
                      <span
                        className="w-2.5 h-2.5 rounded-full flex-shrink-0"
                        style={{ backgroundColor: fn.color }}
                      />
                      <span className="text-slate-300 font-medium truncate">
                        {fn.name}
                      </span>
                    </div>
                    <span className="text-slate-200 font-semibold font-mono text-right flex-shrink-0">
                      {fn.count}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>

        {/* Panel 3: Alumni by Career Level */}
        <div className="bg-[#070D1F]/80 border border-slate-800/80 rounded-2xl sm:rounded-3xl p-5 sm:p-6 backdrop-blur-sm flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between gap-2 mb-6">
              <h3 className="font-bold text-white text-sm sm:text-base tracking-tight">
                Alumni by Career Level
              </h3>
            </div>

            {/* Horizontal comparison bars matching reference */}
            <div className="space-y-4 pt-1">
              {/* Entry Level */}
              <div className="flex items-center gap-3">
                <span className="text-xs text-slate-300 font-medium w-22 sm:w-24 flex-shrink-0">
                  Entry Level
                </span>
                <div className="flex-1 bg-slate-900/80 rounded-md h-6 overflow-hidden flex items-center">
                  <div
                    style={{
                      width: `${Math.round((analytics.careerLevels.entry / Math.max(alumni.length, 1)) * 100 * 2.2)}%`,
                      maxWidth: '100%'
                    }}
                    className="bg-[#0066FF] h-full rounded-md transition-all shadow-sm"
                  />
                </div>
                <span className="text-xs font-semibold text-slate-200 w-4 text-right flex-shrink-0">
                  {analytics.careerLevels.entry}
                </span>
              </div>

              {/* Mid Level */}
              <div className="flex items-center gap-3">
                <span className="text-xs text-slate-300 font-medium w-22 sm:w-24 flex-shrink-0">
                  Mid Level
                </span>
                <div className="flex-1 bg-slate-900/80 rounded-md h-6 overflow-hidden flex items-center">
                  <div
                    style={{
                      width: `${Math.round((analytics.careerLevels.mid / Math.max(alumni.length, 1)) * 100 * 2.2)}%`,
                      maxWidth: '100%'
                    }}
                    className="bg-[#3B82F6] h-full rounded-md transition-all shadow-sm"
                  />
                </div>
                <span className="text-xs font-semibold text-slate-200 w-4 text-right flex-shrink-0">
                  {analytics.careerLevels.mid}
                </span>
              </div>

              {/* Senior Level */}
              <div className="flex items-center gap-3">
                <span className="text-xs text-slate-300 font-medium w-22 sm:w-24 flex-shrink-0">
                  Senior Level
                </span>
                <div className="flex-1 bg-slate-900/80 rounded-md h-6 overflow-hidden flex items-center">
                  <div
                    style={{
                      width: `${Math.round((analytics.careerLevels.senior / Math.max(alumni.length, 1)) * 100 * 2.2)}%`,
                      maxWidth: '100%'
                    }}
                    className="bg-[#93C5FD] h-full rounded-md transition-all shadow-sm"
                  />
                </div>
                <span className="text-xs font-semibold text-slate-200 w-4 text-right flex-shrink-0">
                  {analytics.careerLevels.senior}
                </span>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* 5. Alumni List ("IBA Alumni at Unilever Bangladesh") */}
      <div className="bg-[#070D1F]/80 border border-slate-800/90 rounded-2xl sm:rounded-3xl p-5 sm:p-7 backdrop-blur-sm shadow-xl mb-12">
        {/* List Header */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-5 border-b border-slate-800/70">
          <div className="flex items-center gap-2.5">
            <h2 className="text-lg sm:text-xl font-bold text-white tracking-tight">
              IBA Alumni at {org.name}
            </h2>
            <span className="px-2.5 py-0.5 rounded-full text-xs font-mono bg-slate-800/90 border border-slate-700/80 text-slate-300">
              {alumni.length}
            </span>
          </div>

          {/* Sort Control */}
          <div className="flex items-center gap-2 self-start sm:self-auto">
            <span className="text-xs text-slate-400 font-medium">Sort by:</span>
            <div className="relative">
              <select
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value as any)}
                className="appearance-none bg-[#090F1E] border border-slate-700/80 hover:border-slate-600 rounded-lg pl-3 pr-8 py-1.5 text-xs font-medium text-white focus:outline-none focus:border-blue-500 cursor-pointer transition-colors shadow-sm"
              >
                <option value="batch_desc">Batch (Newest)</option>
                <option value="batch_asc">Batch (Oldest)</option>
                <option value="name">Name (A–Z)</option>
                <option value="role">Role</option>
              </select>
              <ChevronDown className="w-3.5 h-3.5 text-slate-400 absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            </div>
          </div>
        </div>

        {/* Alumni Rows */}
        <div className="space-y-3 pt-5">
          {displayedAlumni.map((alumnus) => {
            const batch = batches.find(b => b.id === alumnus.batch_id);
            const fullRecord = profileService.getFullRecordById(alumnus.id);
            const emp = fullRecord?.employment.find(e => e.organization_id === org.id);
            const dept = emp?.department || (alumnus.current_job_title?.includes('Marketing') || alumnus.current_job_title?.includes('Brand') ? 'Marketing' : alumnus.current_job_title?.includes('Finance') ? 'Finance' : alumnus.current_job_title?.includes('HR') || alumnus.current_job_title?.includes('People') ? 'Human Resources' : 'Sales');
            const hasLinkedIn = fullRecord?.socials.some(s => s.platform === 'linkedin') ?? true;

            return (
              <div
                key={alumnus.id}
                onClick={() => onSelectProfile(alumnus.slug)}
                className="rounded-xl p-3.5 sm:p-4 bg-[#091124]/75 border border-slate-800/80 hover:border-blue-500/40 hover:bg-[#0E1A38]/75 transition-all flex items-center justify-between gap-4 cursor-pointer group select-none shadow-sm"
              >
                {/* Left: Avatar + Name + Batch */}
                <div className="flex items-center gap-3.5 sm:gap-4 min-w-0">
                  {/* Photo */}
                  <div className="w-12 h-12 sm:w-14 sm:h-14 rounded-xl overflow-hidden bg-slate-800 border border-slate-700/60 flex-shrink-0 relative">
                    {alumnus.avatar_url ? (
                      <img
                        src={alumnus.avatar_url}
                        alt={alumnus.display_name}
                        className="w-full h-full object-cover object-top"
                        loading="lazy"
                      />
                    ) : (
                      <div className="w-full h-full bg-gradient-to-tr from-blue-900 to-indigo-900 flex items-center justify-center font-bold text-white text-lg font-mono">
                        {alumnus.display_name.charAt(0)}
                      </div>
                    )}
                  </div>

                  {/* Name + LinkedIn + Batch */}
                  <div className="min-w-0 space-y-0.5">
                    <div className="flex items-center gap-2">
                      <h3 className="font-bold text-white text-sm sm:text-base group-hover:text-blue-300 transition-colors tracking-tight truncate">
                        {alumnus.official_name || alumnus.display_name}
                      </h3>
                      {hasLinkedIn && (
                        <span 
                          title="LinkedIn Profile"
                          className="w-4 h-4 rounded-xs bg-[#0A66C2] text-white flex items-center justify-center font-bold text-[9px] font-sans flex-shrink-0"
                        >
                          in
                        </span>
                      )}
                    </div>
                    <div className="text-xs text-slate-400 font-medium">
                      {batch ? batch.name : 'IBA Alumnus'}
                    </div>
                  </div>
                </div>

                {/* Middle: Current Role + Function */}
                <div className="hidden sm:block min-w-0 text-left space-y-0.5 max-w-[240px]">
                  <div className="text-xs sm:text-sm font-semibold text-slate-200 truncate">
                    {alumnus.current_job_title}
                  </div>
                  <div className="text-xs text-slate-400 font-normal truncate">
                    {dept}
                  </div>
                </div>

                {/* Location */}
                <div className="hidden md:flex items-center gap-1.5 text-xs text-slate-400 flex-shrink-0">
                  <MapPin className="w-3.5 h-3.5 text-slate-500 stroke-[2]" />
                  <span>{alumnus.location_city || 'Dhaka'}</span>
                </div>

                {/* Action Arrow Button */}
                <div className="flex-shrink-0 pl-1">
                  <div className="w-9 h-9 rounded-full bg-[#0E172C] group-hover:bg-[#0066FF] border border-slate-800/80 group-hover:border-transparent text-slate-400 group-hover:text-white flex items-center justify-center transition-all shadow-sm">
                    <ArrowRight className="w-4 h-4 stroke-[2]" />
                  </div>
                </div>
              </div>
            );
          })}
        </div>

        {/* 6. View All Action */}
        {alumni.length > 5 && (
          <div className="text-center pt-7">
            <button
              onClick={() => setShowAllAlumni(!showAllAlumni)}
              className="inline-flex items-center gap-2 px-6 py-2.5 rounded-full text-xs font-semibold bg-[#0B1530] border border-blue-500/40 hover:bg-[#0066FF] hover:border-transparent text-white shadow-lg transition-all cursor-pointer"
            >
              <span>{showAllAlumni ? 'Show less' : `View all ${alumni.length} alumni`}</span>
              <ArrowRight className="w-3.5 h-3.5 stroke-[2.5]" />
            </button>
          </div>
        )}
      </div>
    </div>
  );
};
