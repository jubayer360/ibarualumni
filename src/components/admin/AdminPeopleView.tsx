import React, { useState, useMemo } from 'react';
import { Search, Users, ExternalLink, ShieldCheck } from 'lucide-react';
import { useLiveRecords } from '../../hooks/useLiveRecords';
import { profileService } from '../../services/profile-service';

export const AdminPeopleView: React.FC = () => {
  useLiveRecords();
  const [searchQuery, setSearchQuery] = useState('');
  const allProfiles = profileService.getAllProfiles();

  const filtered = useMemo(() => {
    if (!searchQuery.trim()) return allProfiles;
    const q = searchQuery.toLowerCase();
    return allProfiles.filter(p => 
      p.display_name.toLowerCase().includes(q) ||
      p.current_job_title?.toLowerCase().includes(q) ||
      p.current_organization_name?.toLowerCase().includes(q) ||
      p.location_city?.toLowerCase().includes(q)
    );
  }, [allProfiles, searchQuery]);

  return (
    <div className="bg-[#070D1F]/90 border border-blue-500/20 rounded-2xl p-6 backdrop-blur-md shadow-lg animate-in fade-in duration-200">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6">
        <div>
          <h2 className="text-xl font-bold text-white tracking-tight">
            Alumni Governance & People
          </h2>
          <p className="text-xs text-slate-400 mt-0.5">
            Manage canonical records across all cohorts ({allProfiles.length} total alumni)
          </p>
        </div>

        <div className="relative w-full sm:w-72">
          <Search className="w-4 h-4 text-slate-500 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            placeholder="Search alumni by name, role, org..."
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
              <th className="py-3 px-3">Name</th>
              <th className="py-3 px-3">Role</th>
              <th className="py-3 px-3">Organization</th>
              <th className="py-3 px-3">Location</th>
              <th className="py-3 px-3">Status</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-800/60 text-xs">
            {filtered.slice(0, 20).map((p) => (
              <tr key={p.id} className="hover:bg-slate-900/40 transition-colors">
                <td className="py-3 px-3">
                  <div className="flex items-center gap-3">
                    <img
                      src={p.avatar_url || 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&q=80&w=200'}
                      alt={p.display_name}
                      className="w-8 h-8 rounded-full object-cover border border-slate-700"
                    />
                    <div>
                      <div className="font-semibold text-white">{p.display_name}</div>
                      <div className="text-[10px] text-slate-400 font-mono">{p.slug}</div>
                    </div>
                  </div>
                </td>
                <td className="py-3 px-3 text-slate-300">
                  {p.current_job_title || 'Alumnus'}
                </td>
                <td className="py-3 px-3 text-slate-300 font-medium">
                  {p.current_organization_name || 'Enterprise'}
                </td>
                <td className="py-3 px-3 text-slate-400">
                  {p.location_city || 'Dhaka'}, {p.location_country || 'Bangladesh'}
                </td>
                <td className="py-3 px-3">
                  <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-semibold bg-emerald-500/15 text-emerald-300 border border-emerald-500/30">
                    <ShieldCheck className="w-3 h-3 text-emerald-400" />
                    <span>Verified</span>
                  </span>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
};
