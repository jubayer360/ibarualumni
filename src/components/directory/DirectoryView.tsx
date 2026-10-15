import React, { useState, useMemo } from 'react';
import { useLiveRecords } from '../../hooks/useLiveRecords';
import { Search, Filter, Layers, MapPin, ExternalLink, X, Briefcase } from 'lucide-react';
import { profileService, DirectoryFilterParams } from '../../services/profile-service';
import { batchService } from '../../services/batch-service';
import { sortByLabel } from '../../lib/sort-alpha';
import { organizationService } from '../../services/organization-service';
import { AlumniProfile } from '../../types/database.types';
import { CompanyLogo } from '../shared/CompanyLogo';
import { useFullDirectory } from '../../lib/directory-access';

interface DirectoryViewProps {
  initialQuery?: string;
  initialBatchCode?: string;
  initialOrgSlug?: string;
  onSelectProfile: (slug: string) => void;
  onSelectBatch: (code: string) => void;
  onSelectCompany: (slug: string) => void;
}

export const DirectoryView: React.FC<DirectoryViewProps> = ({
  initialQuery = '',
  initialBatchCode,
  initialOrgSlug,
  onSelectProfile,
  onSelectBatch,
  onSelectCompany
}) => {
  const fullDirectory = useFullDirectory();
  const [searchQuery, setSearchQuery] = useState(initialQuery);
  const [selectedBatchId, setSelectedBatchId] = useState<string>(() => {
    if (initialBatchCode) {
      const b = batchService.getBatchByCode(initialBatchCode);
      return b?.id || '';
    }
    return '';
  });
  const [selectedOrgId, setSelectedOrgId] = useState<string>(() => {
    if (initialOrgSlug) {
      const org = organizationService.getOrganizationBySlug(initialOrgSlug);
      return org?.id || '';
    }
    return '';
  });
  const [selectedIndustryId, setSelectedIndustryId] = useState<string>('');
  const [selectedCity, setSelectedCity] = useState<string>('');
  const liveTick = useLiveRecords();

  const batches = batchService.getAllBatches();
  const organizations = organizationService.getAllOrganizations();
  const industries = organizationService.getAllIndustries();

  const filterParams: DirectoryFilterParams = useMemo(() => ({
    query: searchQuery,
    batchId: selectedBatchId || undefined,
    organizationId: selectedOrgId || undefined,
    industryId: selectedIndustryId || undefined,
    city: selectedCity || undefined
  }), [searchQuery, selectedBatchId, selectedOrgId, selectedIndustryId, selectedCity]);

  const profiles: AlumniProfile[] = useMemo(() => {
    return profileService.filterDirectory(filterParams);
  }, [filterParams, liveTick]);

  // Unique cities from active profiles for filter dropdown
  const availableCities = useMemo(() => {
    const all = profileService.getAllProfiles();
    return sortByLabel(
      Array.from(new Set(all.map(p => p.location_city).filter(Boolean))) as string[],
      (city) => city
    );
  }, [liveTick]);

  const resetFilters = () => {
    setSearchQuery('');
    setSelectedBatchId('');
    setSelectedOrgId('');
    setSelectedIndustryId('');
    setSelectedCity('');
  };

  const hasActiveFilters = searchQuery || selectedBatchId || selectedOrgId || selectedIndustryId || selectedCity;

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
      {/* Directory Header */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-6">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <span className="text-xs font-mono text-blue-400 uppercase tracking-wider">
              Network Directory
            </span>
            <span className="text-xs text-slate-500">•</span>
            <span className="text-xs text-slate-400">
              {profiles.length} Verified Profile{profiles.length === 1 ? '' : 's'}
            </span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-bold text-white tracking-tight">
            IBA RU Alumni Network
          </h1>
          <p className="text-sm text-slate-400 mt-0.5">
            Structured relational directory. Select any individual for full career journey.
          </p>
        </div>

        {hasActiveFilters && (
          <button
            onClick={resetFilters}
            className="flex items-center gap-1.5 text-xs text-blue-400 hover:text-blue-300 px-3 py-1.5 rounded bg-blue-950/40 border border-blue-500/20 self-start md:self-auto"
          >
            <X className="w-3.5 h-3.5" />
            Clear All Filters
          </button>
        )}
      </div>

      {/* Structured Filter Controls */}
      <div className="glass-panel p-4 rounded-xl border border-blue-500/20 mb-6 space-y-3">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
          {/* Free Text / Name / Role Input */}
          <div className="relative lg:col-span-2">
            <Search className="w-4 h-4 absolute left-3 top-3 text-slate-400" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search name, job title, or keywords..."
              className="w-full bg-slate-900/80 border border-slate-800 rounded-lg pl-9 pr-3 py-2 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-blue-500/50"
            />
          </div>

          {/* Batch Filter */}
          <div>
            <select
              value={selectedBatchId}
              onChange={(e) => setSelectedBatchId(e.target.value)}
              className="w-full bg-slate-900/80 border border-slate-800 rounded-lg px-3 py-2 text-xs text-slate-200 focus:outline-none focus:border-blue-500/50"
            >
              <option value="">All Batches</option>
              {sortByLabel(batches, (b) => b.name).map(b => (
                <option key={b.id} value={b.id}>
                  {b.name}{b.graduation_year ? ` · ${b.graduation_year}` : ''}
                </option>
              ))}
            </select>
          </div>

          {/* Organization Filter */}
          <div>
            <select
              value={selectedOrgId}
              onChange={(e) => setSelectedOrgId(e.target.value)}
              className="w-full bg-slate-900/80 border border-slate-800 rounded-lg px-3 py-2 text-xs text-slate-200 focus:outline-none focus:border-blue-500/50"
            >
              <option value="">All Organizations</option>
              {sortByLabel(organizations, (org) => org.name).map(org => (
                <option key={org.id} value={org.id}>
                  {org.name}
                </option>
              ))}
            </select>
          </div>

          {/* Industry Filter */}
          <div>
            <select
              value={selectedIndustryId}
              onChange={(e) => setSelectedIndustryId(e.target.value)}
              className="w-full bg-slate-900/80 border border-slate-800 rounded-lg px-3 py-2 text-xs text-slate-200 focus:outline-none focus:border-blue-500/50"
            >
              <option value="">All Industries</option>
              {sortByLabel(industries, (ind) => ind.name).map(ind => (
                <option key={ind.id} value={ind.id}>
                  {ind.name}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Secondary row filters */}
        <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-slate-800/80 text-xs">
          <span className="text-slate-400 flex items-center gap-1 font-mono text-[11px]">
            <MapPin className="w-3 h-3 text-slate-400" /> Location:
          </span>
          <button
            onClick={() => setSelectedCity('')}
            className={`px-2 py-0.5 rounded text-[11px] font-mono transition-colors ${
              !selectedCity ? 'bg-blue-600 text-white font-medium' : 'text-slate-400 hover:text-white'
            }`}
          >
            All Cities
          </button>
          {availableCities.map(city => (
            <button
              key={city}
              onClick={() => setSelectedCity(city)}
              className={`px-2 py-0.5 rounded text-[11px] font-mono transition-colors ${
                selectedCity === city
                  ? 'bg-blue-600 text-white font-medium'
                  : 'bg-slate-900/60 text-slate-400 hover:text-white border border-slate-800'
              }`}
            >
              {city}
            </button>
          ))}
        </div>
      </div>

      {/* Directory Table / Compact List */}
      {profiles.length === 0 ? (
        <div className="glass-panel p-12 rounded-xl text-center border border-slate-800">
          <Briefcase className="w-10 h-10 text-slate-600 mx-auto mb-3" />
          <h3 className="text-lg font-semibold text-slate-200">No matching alumni found</h3>
          <p className="text-xs text-slate-400 mt-1 max-w-sm mx-auto">
            Try adjusting your search criteria, clearing the batch filter, or searching by organization.
          </p>
          <button
            onClick={resetFilters}
            className="mt-4 px-4 py-1.5 rounded text-xs bg-blue-600/30 text-blue-300 border border-blue-500/40 hover:bg-blue-600/50"
          >
            Reset Filters
          </button>
        </div>
      ) : (
        <div className="glass-panel rounded-xl border border-blue-500/15 overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-900/90 border-b border-slate-800 text-slate-400 font-medium uppercase font-mono tracking-wider text-[11px]">
                <tr>
                  <th className="py-3 px-4">Name</th>
                  {fullDirectory && <th className="py-3 px-4">Batch</th>}
                  <th className="py-3 px-4">Company</th>
                  {fullDirectory && <th className="py-3 px-4">Role / Designation</th>}
                  {fullDirectory && <th className="py-3 px-4">Location</th>}
                  <th className="py-3 px-4 text-right">Profile</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/60 text-slate-300">
                {profiles.map((p) => {
                  const batch = batches.find(b => b.id === p.batch_id);
                  return (
                    <tr
                      key={p.id}
                      onClick={() => onSelectProfile(p.slug)}
                      className="hover:bg-blue-600/10 cursor-pointer transition-colors group"
                    >
                      {/* Name & Headline */}
                      <td className="py-3.5 px-4">
                        <div className="flex items-center gap-3">
                          <div className="w-8 h-8 rounded-lg overflow-hidden bg-gradient-to-br from-blue-700 to-indigo-800 flex items-center justify-center font-bold text-xs text-white">
                            {p.avatar_url ? (
                              <img src={p.avatar_url} alt="" className="w-full h-full object-cover object-top" loading="lazy" decoding="async" />
                            ) : p.display_name.charAt(0)}
                          </div>
                          <div>
                            <div className="font-semibold text-slate-100 group-hover:text-blue-300 transition-colors text-sm">
                              {p.display_name}
                            </div>
                            {fullDirectory && (
                            <div className="text-[11px] text-slate-500 truncate max-w-xs">
                              {p.headline || 'IBA RU Alumnus'}
                            </div>
                            )}
                          </div>
                        </div>
                      </td>

                      {/* Batch Navigation Tag */}
                      {fullDirectory && (
                      <td className="py-3.5 px-4 whitespace-nowrap">
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            if (batch) onSelectBatch(batch.code.toLowerCase());
                          }}
                          className="inline-flex items-center px-2 py-0.5 rounded text-[11px] font-medium bg-purple-500/15 text-purple-300 border border-purple-500/30 hover:bg-purple-500/25 transition-colors"
                        >
                          {batch?.name || 'BBA'}
                        </button>
                      </td>
                      )}

                      {/* Organization */}
                      <td className="py-3.5 px-4">
                        {p.current_organization_name ? (
                          <button
                            onClick={(e) => {
                              e.stopPropagation();
                              const org = (p.current_organization_id ? organizations.find(o => o.id === p.current_organization_id) : undefined)
                                || organizationService.findCanonicalOrganization(p.current_organization_name || '');
                              if (org) onSelectCompany(org.slug);
                            }}
                            className="font-medium text-slate-200 hover:text-emerald-400 transition-colors flex items-center gap-2"
                          >
                            <CompanyLogo
                              companyName={p.current_organization_name}
                              logoUrl={p.current_organization_id ? organizations.find(o => o.id === p.current_organization_id)?.logo_url : undefined}
                              size="xs"
                            />
                            <span className="truncate max-w-[180px]">{p.current_organization_name}</span>
                          </button>
                        ) : (
                          <span className="text-slate-600 font-mono text-[11px]">—</span>
                        )}
                      </td>

                      {fullDirectory && (
                      <td className="py-3.5 px-4">
                        <span className="text-slate-300 truncate max-w-[180px] block">
                          {p.current_job_title || '—'}
                        </span>
                      </td>
                      )}

                      {fullDirectory && (
                      <td className="py-3.5 px-4 whitespace-nowrap">
                        <span className="text-slate-400 flex items-center gap-1">
                          <MapPin className="w-3 h-3 text-slate-500" />
                          {p.location_city ? `${p.location_city}, ${p.location_country || ''}` : (p.location_country || '—')}
                        </span>
                      </td>
                      )}

                      {/* Action */}
                      <td className="py-3.5 px-4 text-right whitespace-nowrap">
                        <span className="inline-flex items-center gap-1 text-[11px] font-medium text-blue-400 group-hover:text-blue-300">
                          View <ExternalLink className="w-3 h-3" />
                        </span>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
};
