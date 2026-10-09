import React from 'react';
import { User, Building2, Briefcase, MapPin } from 'lucide-react';
import { AnalyticsKPIs } from '../../services/analytics-service';

interface AnalyticsKPISummaryProps {
  kpis: AnalyticsKPIs;
}

export const AnalyticsKPISummary: React.FC<AnalyticsKPISummaryProps> = ({ kpis }) => {
  return (
    <div className="grid grid-cols-2 md:grid-cols-4 gap-4 sm:gap-5 mb-7">
      {/* 1. Alumni in Network */}
      <div className="bg-[#070D1F]/90 border border-blue-500/20 rounded-2xl p-4 sm:p-5 flex items-center gap-4 backdrop-blur-md shadow-[0_8px_32px_-10px_rgba(0,0,0,0.6)]">
        <div className="w-12 h-12 rounded-full bg-amber-500/15 border border-amber-500/30 flex items-center justify-center text-amber-400 flex-shrink-0 shadow-inner">
          <User className="w-6 h-6 stroke-[2]" />
        </div>
        <div>
          <div className="text-2xl sm:text-3xl font-extrabold text-white tracking-tight font-mono">
            {kpis.totalAlumni.toLocaleString()}
          </div>
          <div className="text-xs text-slate-400 font-medium">
            Alumni in Network
          </div>
        </div>
      </div>

      {/* 2. Organizations */}
      <div className="bg-[#070D1F]/90 border border-blue-500/20 rounded-2xl p-4 sm:p-5 flex items-center gap-4 backdrop-blur-md shadow-[0_8px_32px_-10px_rgba(0,0,0,0.6)]">
        <div className="w-12 h-12 rounded-full bg-blue-600/20 border border-blue-500/30 flex items-center justify-center text-[#38BDF8] flex-shrink-0 shadow-inner">
          <Building2 className="w-6 h-6 stroke-[2]" />
        </div>
        <div>
          <div className="text-2xl sm:text-3xl font-extrabold text-white tracking-tight font-mono">
            {kpis.totalOrganizations.toLocaleString()}
          </div>
          <div className="text-xs text-slate-400 font-medium">
            Organizations
          </div>
        </div>
      </div>

      {/* 3. Industries */}
      <div className="bg-[#070D1F]/90 border border-blue-500/20 rounded-2xl p-4 sm:p-5 flex items-center gap-4 backdrop-blur-md shadow-[0_8px_32px_-10px_rgba(0,0,0,0.6)]">
        <div className="w-12 h-12 rounded-full bg-purple-600/20 border border-purple-500/30 flex items-center justify-center text-purple-400 flex-shrink-0 shadow-inner">
          <Briefcase className="w-6 h-6 stroke-[2]" />
        </div>
        <div>
          <div className="text-2xl sm:text-3xl font-extrabold text-white tracking-tight font-mono">
            {kpis.totalIndustries}
          </div>
          <div className="text-xs text-slate-400 font-medium">
            Industries
          </div>
        </div>
      </div>

      {/* 4. Countries */}
      <div className="bg-[#070D1F]/90 border border-blue-500/20 rounded-2xl p-4 sm:p-5 flex items-center gap-4 backdrop-blur-md shadow-[0_8px_32px_-10px_rgba(0,0,0,0.6)]">
        <div className="w-12 h-12 rounded-full bg-teal-600/20 border border-teal-500/30 flex items-center justify-center text-teal-400 flex-shrink-0 shadow-inner">
          <MapPin className="w-6 h-6 stroke-[2]" />
        </div>
        <div>
          <div className="text-2xl sm:text-3xl font-extrabold text-white tracking-tight font-mono">
            {kpis.totalCountries}
          </div>
          <div className="text-xs text-slate-400 font-medium">
            Countries
          </div>
        </div>
      </div>
    </div>
  );
};
