import React, { useState } from 'react';
import { Search, Building2, MapPin, Users } from 'lucide-react';
import { organizationService } from '../../services/organization-service';
import { profileService } from '../../services/profile-service';
import { CompanyLogo } from '../shared/CompanyLogo';

export const AdminCompaniesView: React.FC = () => {
  const [searchQuery, setSearchQuery] = useState('');
  const orgs = organizationService.getAllOrganizations();

  const filtered = orgs.filter(o => 
    o.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
    o.slug.toLowerCase().includes(searchQuery.toLowerCase())
  );

  return (
    <div className="bg-[#070D1F]/90 border border-blue-500/20 rounded-2xl p-6 backdrop-blur-md shadow-lg animate-in fade-in duration-200">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6">
        <div>
          <h2 className="text-xl font-bold text-white tracking-tight">
            Organizations & Employers
          </h2>
          <p className="text-xs text-slate-400 mt-0.5">
            Canonical enterprise entities and corporate partners ({orgs.length} total)
          </p>
        </div>

        <div className="relative w-full sm:w-72">
          <Search className="w-4 h-4 text-slate-500 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            placeholder="Search organizations..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full bg-[#0A1224] border border-slate-800 focus:border-blue-500 rounded-xl pl-10 pr-4 py-2 text-xs text-white placeholder-slate-500 focus:outline-none transition-colors"
          />
        </div>
      </div>

      <div className="overflow-x-auto">
        <table className="w-full text-left border-collapse">
          <thead>
            <tr className="border-b border-slate-800 text-[11px] font-mono uppercase tracking-wider text-slate-400">
              <th className="py-3 px-3">Company</th>
              <th className="py-3 px-3">Headquarters</th>
              <th className="py-3 px-3">Alumni Count</th>
              <th className="py-3 px-3">Slug</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-800/60 text-xs">
            {filtered.map((o) => {
              const count = profileService.getAlumniByOrganization(o.id).length;

              return (
                <tr key={o.id} className="hover:bg-slate-900/40 transition-colors">
                  <td className="py-3 px-3">
                    <div className="flex items-center gap-3">
                      <div className="w-8 h-8 rounded-lg bg-white p-1 flex items-center justify-center flex-shrink-0 shadow-xs border border-slate-200/20">
                        <CompanyLogo companyName={o.name} size="sm" />
                      </div>
                      <span className="font-semibold text-white">{o.name}</span>
                    </div>
                  </td>
                  <td className="py-3 px-3 text-slate-300">
                    {o.headquarters_city || 'Dhaka'}, {o.country || 'Bangladesh'}
                  </td>
                  <td className="py-3 px-3 text-blue-400 font-mono font-medium">
                    {count} alumni
                  </td>
                  <td className="py-3 px-3 text-slate-400 font-mono text-[11px]">
                    {o.slug}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
};
