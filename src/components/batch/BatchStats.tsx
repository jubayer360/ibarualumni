import React from 'react';

interface BatchStatsProps {
  totalAlumni: number;
  totalOrganizations: number;
  totalCountries: number;
}

export const BatchStats: React.FC<BatchStatsProps> = ({
  totalAlumni,
  totalOrganizations,
  totalCountries
}) => {
  return (
    <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 sm:gap-6 mb-6 sm:mb-8">
      {/* 1. Alumni Card */}
      <div className="bg-[#070D1F]/90 border border-blue-500/20 rounded-2xl p-5 sm:p-6 backdrop-blur-md shadow-[0_8px_32px_-10px_rgba(0,0,0,0.6)] hover:border-blue-500/40 transition-colors">
        <div className="text-3xl sm:text-4xl lg:text-5xl font-black text-white tracking-tight font-mono mb-1.5">
          {totalAlumni}
        </div>
        <div className="text-xs sm:text-sm text-slate-400 font-medium">
          Alumni
        </div>
      </div>

      {/* 2. Organizations Card */}
      <div className="bg-[#070D1F]/90 border border-blue-500/20 rounded-2xl p-5 sm:p-6 backdrop-blur-md shadow-[0_8px_32px_-10px_rgba(0,0,0,0.6)] hover:border-blue-500/40 transition-colors">
        <div className="text-3xl sm:text-4xl lg:text-5xl font-black text-white tracking-tight font-mono mb-1.5">
          {totalOrganizations}
        </div>
        <div className="text-xs sm:text-sm text-slate-400 font-medium">
          Organizations
        </div>
      </div>

      {/* 3. Countries Card */}
      <div className="bg-[#070D1F]/90 border border-blue-500/20 rounded-2xl p-5 sm:p-6 backdrop-blur-md shadow-[0_8px_32px_-10px_rgba(0,0,0,0.6)] hover:border-blue-500/40 transition-colors">
        <div className="text-3xl sm:text-4xl lg:text-5xl font-black text-white tracking-tight font-mono mb-1.5">
          {totalCountries}
        </div>
        <div className="text-xs sm:text-sm text-slate-400 font-medium">
          Countries
        </div>
      </div>
    </div>
  );
};
