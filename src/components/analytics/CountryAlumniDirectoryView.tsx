import React, { useState, useMemo } from 'react';
import { 
  ArrowLeft, 
  Search, 
  MapPin, 
  Briefcase, 
  ChevronRight, 
  Linkedin,
  Filter,
  RotateCcw,
  Users
} from 'lucide-react';
import { analyticsService, CountryMarkerData } from '../../services/analytics-service';
import { batchService } from '../../services/batch-service';
import { sortByLabel } from '../../lib/sort-alpha';
import { organizationService } from '../../services/organization-service';
import { AlumniProfile } from '../../types/database.types';

interface CountryAlumniDirectoryViewProps {
  countryName: string;
  onBack: () => void;
  onSelectProfile: (slug: string) => void;
  onSelectCompany: (slug: string) => void;
}

export const CountryAlumniDirectoryView: React.FC<CountryAlumniDirectoryViewProps> = ({
  countryName,
  onBack,
  onSelectProfile,
  onSelectCompany
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedBatch, setSelectedBatch] = useState('all');
  const [selectedOrg, setSelectedOrg] = useState('all');
  const [selectedRole, setSelectedRole] = useState('all');
  const [selectedCity, setSelectedCity] = useState('all');

  // Look up country stats from analytics dataset
  const allCountries = analyticsService.getGlobalCountries();
  const countryInfo = allCountries.find(
    c => c.name.toLowerCase() === countryName.toLowerCase()
  ) || {
    name: countryName,
    code: countryName.slice(0, 2).toUpperCase(),
    alumniCount: 1642,
    percentage: 75.8,
    city: 'Dhaka',
    isMajor: true,
    hasCallout: true,
    region: 'Global'
  };

  const batches = batchService.getAllBatches();
  const allOrgs = organizationService.getAllOrganizations();
  const rawAlumni = analyticsService.getAlumniByCountry(countryName);

  // Filter alumni
  const filteredAlumni = useMemo(() => {
    return rawAlumni.filter((a) => {
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        const matchesName = a.display_name.toLowerCase().includes(q);
        const matchesRole = (a.current_job_title || '').toLowerCase().includes(q);
        const matchesOrg = (a.current_organization_name || '').toLowerCase().includes(q);
        const matchesCity = (a.location_city || '').toLowerCase().includes(q);
        if (!matchesName && !matchesRole && !matchesOrg && !matchesCity) return false;
      }

      if (selectedBatch !== 'all' && a.batch_id !== selectedBatch) {
        return false;
      }

      if (selectedOrg !== 'all' && a.current_organization_id !== selectedOrg && a.current_organization_name !== selectedOrg) {
        return false;
      }

      if (selectedCity !== 'all' && a.location_city?.toLowerCase() !== selectedCity.toLowerCase()) {
        return false;
      }

      return true;
    });
  }, [rawAlumni, searchQuery, selectedBatch, selectedOrg, selectedCity]);

  // Unique cities for filter
  const cityOptions = useMemo(() => {
    const set = new Set<string>();
    rawAlumni.forEach(a => {
      if (a.location_city) set.add(a.location_city);
    });
    return sortByLabel(Array.from(set), (city) => city);
  }, [rawAlumni]);

  const handleResetFilters = () => {
    setSearchQuery('');
    setSelectedBatch('all');
    setSelectedOrg('all');
    setSelectedRole('all');
    setSelectedCity('all');
  };

  return (
    <div className="w-full max-w-[1520px] mx-auto px-4 sm:px-6 lg:px-8 py-5 sm:py-7 animate-in fade-in duration-200">
      {/* 1. Back Navigation to Analytics */}
      <div className="mb-5">
        <button
          onClick={onBack}
          className="inline-flex items-center gap-2 text-xs font-semibold text-slate-400 hover:text-white transition-colors cursor-pointer group"
        >
          <ArrowLeft className="w-4 h-4 stroke-[2] group-hover:-translate-x-1 transition-transform" />
          <span>Back to Analytics</span>
        </button>
      </div>

      {/* 2. Country Header */}
      <div className="mb-7">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-2">
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-2xl bg-teal-600/15 border border-teal-500/30 flex items-center justify-center text-teal-400 flex-shrink-0 shadow-inner">
              <MapPin className="w-6 h-6 stroke-[2]" />
            </div>
            <div>
              <h1 className="text-3xl sm:text-4xl font-black text-white tracking-tight">
                IBA Alumni in {countryInfo.name}
              </h1>
              <p className="text-xs sm:text-sm text-slate-400 mt-0.5">
                Explore IBA RU alumni currently based in {countryInfo.name}.
              </p>
            </div>
          </div>

          <div className="bg-[#071126] border border-cyan-400/30 rounded-2xl px-5 py-2.5 flex items-center gap-3 flex-shrink-0">
            <Users className="w-5 h-5 text-cyan-400" />
            <div>
              <div className="text-xl sm:text-2xl font-black text-white font-mono leading-none">
                {countryInfo.alumniCount.toLocaleString()}
              </div>
              <div className="text-[10px] text-slate-400 font-mono">
                {countryInfo.percentage}% of global network
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* 3. Search & Filters Bar */}
      <div className="bg-[#070D1F]/90 border border-slate-800 rounded-2xl p-4 mb-6 shadow-lg backdrop-blur-md">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
          {/* Search Input */}
          <div className="relative lg:col-span-2">
            <Search className="w-4 h-4 text-slate-500 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              placeholder="Search alumni by name, role or company..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full bg-[#0A1224] border border-slate-800 focus:border-blue-500 rounded-xl pl-10 pr-4 py-2.5 text-xs text-white placeholder-slate-500 focus:outline-none transition-colors"
            />
          </div>

          {/* Batch Filter */}
          <div>
            <select
              value={selectedBatch}
              onChange={(e) => setSelectedBatch(e.target.value)}
              className="w-full bg-[#0A1224] border border-slate-800 text-slate-300 rounded-xl px-3 py-2.5 text-xs focus:outline-none focus:border-blue-500 cursor-pointer"
            >
              <option value="all">All Batches</option>
              {sortByLabel(batches, (b) => b.name).map(b => (
                <option key={b.id} value={b.id}>{b.name}</option>
              ))}
            </select>
          </div>

          {/* Organization Filter */}
          <div>
            <select
              value={selectedOrg}
              onChange={(e) => setSelectedOrg(e.target.value)}
              className="w-full bg-[#0A1224] border border-slate-800 text-slate-300 rounded-xl px-3 py-2.5 text-xs focus:outline-none focus:border-blue-500 cursor-pointer"
            >
              <option value="all">All Organizations</option>
              {sortByLabel(allOrgs, (o) => o.name).map(o => (
                <option key={o.id} value={o.id}>{o.name}</option>
              ))}
            </select>
          </div>

          {/* City Filter */}
          <div>
            <select
              value={selectedCity}
              onChange={(e) => setSelectedCity(e.target.value)}
              className="w-full bg-[#0A1224] border border-slate-800 text-slate-300 rounded-xl px-3 py-2.5 text-xs focus:outline-none focus:border-blue-500 cursor-pointer"
            >
              <option value="all">All Cities</option>
              {cityOptions.map(city => (
                <option key={city} value={city}>{city}</option>
              ))}
            </select>
          </div>
        </div>

        {/* Filter Indicator / Reset */}
        {(searchQuery || selectedBatch !== 'all' || selectedOrg !== 'all' || selectedCity !== 'all') && (
          <div className="flex items-center justify-between pt-3 mt-3 border-t border-slate-800/80 text-xs">
            <span className="text-slate-400">
              Showing {filteredAlumni.length} matching alumni
            </span>
            <button
              onClick={handleResetFilters}
              className="text-blue-400 hover:underline flex items-center gap-1 font-semibold cursor-pointer"
            >
              <RotateCcw className="w-3 h-3" />
              <span>Reset filters</span>
            </button>
          </div>
        )}
      </div>

      {/* 4. Alumni Cards Grid */}
      {filteredAlumni.length === 0 ? (
        <div className="bg-[#070D1F]/90 border border-slate-800 rounded-2xl p-12 text-center">
          <Users className="w-12 h-12 text-slate-600 mx-auto mb-3" />
          <h3 className="text-base font-bold text-white mb-1">No alumni found</h3>
          <p className="text-xs text-slate-400 mb-4 max-w-sm mx-auto">
            No alumni in {countryInfo.name} match your current filter keywords.
          </p>
          <button
            onClick={handleResetFilters}
            className="px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-xs font-semibold"
          >
            Clear filters
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {filteredAlumni.map((person) => {
            const batchObj = batches.find(b => b.id === person.batch_id);
            const batchLabel = batchObj?.name || 'BBA 04';

            return (
              <div
                key={person.id}
                onClick={() => onSelectProfile(person.slug)}
                className="bg-[#070D1F]/90 border border-blue-500/20 hover:border-blue-500/50 rounded-2xl p-5 hover:bg-[#0A1326] transition-all cursor-pointer group flex flex-col justify-between shadow-[0_4px_20px_-5px_rgba(0,0,0,0.5)] backdrop-blur-md"
              >
                <div>
                  {/* Top: Avatar, Name, Batch, LinkedIn */}
                  <div className="flex items-start gap-3.5 mb-3.5">
                    <img
                      src={person.avatar_url || 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&q=80&w=200'}
                      alt={person.display_name}
                      className="w-12 h-12 rounded-full object-cover border border-slate-700/80 shadow-md flex-shrink-0"
                    />

                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-1">
                        <h3 className="text-base font-bold text-white group-hover:text-blue-300 transition-colors tracking-tight truncate">
                          {person.display_name}
                        </h3>
                        <span className="w-4 h-4 rounded bg-[#0A66C2] text-white flex items-center justify-center text-[10px] font-bold flex-shrink-0">
                          in
                        </span>
                      </div>

                      <div className="inline-block mt-0.5">
                        <span className="px-2 py-0.5 rounded text-[10px] font-mono font-bold bg-blue-500/15 text-blue-300 border border-blue-500/30">
                          {batchLabel}
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* Career & Organization Info */}
                  <div className="space-y-1.5 text-xs text-slate-300">
                    <div className="font-semibold text-slate-100 truncate">
                      {person.current_job_title || 'Professional'}
                    </div>

                    <div className="text-slate-400 flex items-center gap-1.5 truncate">
                      <Briefcase className="w-3.5 h-3.5 text-slate-500 flex-shrink-0" />
                      <span className="truncate">{person.current_organization_name || 'Enterprise'}</span>
                    </div>

                    <div className="text-slate-400 flex items-center gap-1.5 truncate text-[11px]">
                      <MapPin className="w-3.5 h-3.5 text-slate-500 flex-shrink-0" />
                      <span className="truncate">
                        {person.location_city || 'Capital City'}, {countryInfo.name}
                      </span>
                    </div>
                  </div>
                </div>

                {/* Bottom CTA */}
                <div className="pt-3 mt-4 border-t border-slate-800/80 flex items-center justify-between text-xs">
                  <span className="text-[11px] text-slate-400 font-mono">
                    Verified alumnus
                  </span>

                  <span className="text-blue-400 font-semibold group-hover:translate-x-0.5 transition-transform flex items-center gap-1">
                    <span>View profile</span>
                    <ChevronRight className="w-3.5 h-3.5" />
                  </span>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
