import React from 'react';

interface BatchStatsProps {
  /** Everyone listed: signed up plus roster names added by admins. */
  totalListed: number;
  signedUp: number;
  totalOrganizations: number;
  totalRoles: number;
}

export const BatchStats: React.FC<BatchStatsProps> = ({
  totalListed,
  signedUp,
  totalOrganizations,
  totalRoles
}) => {
  return (
    <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 sm:gap-6 mb-6 sm:mb-8">
      {/* 1. People Listed Card */}
      <div className="bg-[#0F0F11]/90 border border-brand-500/20 rounded-2xl p-5 sm:p-6 backdrop-blur-md shadow-[0_8px_32px_-10px_rgba(0,0,0,0.6)] hover:border-brand-500/40 transition-colors">
        <div className="text-3xl sm:text-4xl lg:text-5xl font-black text-white tracking-tight font-mono mb-1.5">
          {totalListed}
        </div>
        <div className="text-xs sm:text-sm text-slate-400 font-medium">
          People listed
        </div>
        <div className="text-[11px] text-slate-500 mt-1">
          {signedUp} signed up · {totalListed - signedUp} not signed up yet
        </div>
      </div>

      {/* 2. Organizations Card */}
      <div className="bg-[#0F0F11]/90 border border-brand-500/20 rounded-2xl p-5 sm:p-6 backdrop-blur-md shadow-[0_8px_32px_-10px_rgba(0,0,0,0.6)] hover:border-brand-500/40 transition-colors">
        <div className="text-3xl sm:text-4xl lg:text-5xl font-black text-white tracking-tight font-mono mb-1.5">
          {totalOrganizations}
        </div>
        <div className="text-xs sm:text-sm text-slate-400 font-medium">
          Organizations
        </div>
      </div>

      {/* 3. Roles Card */}
      <div className="bg-[#0F0F11]/90 border border-brand-500/20 rounded-2xl p-5 sm:p-6 backdrop-blur-md shadow-[0_8px_32px_-10px_rgba(0,0,0,0.6)] hover:border-brand-500/40 transition-colors">
        <div className="text-3xl sm:text-4xl lg:text-5xl font-black text-white tracking-tight font-mono mb-1.5">
          {totalRoles}
        </div>
        <div className="text-xs sm:text-sm text-slate-400 font-medium">
          Roles
        </div>
      </div>
    </div>
  );
};
