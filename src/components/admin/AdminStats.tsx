import React from 'react';
import { Users, CheckCircle, Clock, Building2 } from 'lucide-react';

interface AdminStatsProps {
  totalPeople: number;
  verifiedCount: number;
  pendingReviewCount: number;
  companiesCount: number;
}

export const AdminStats: React.FC<AdminStatsProps> = ({
  totalPeople,
  verifiedCount,
  pendingReviewCount,
  companiesCount
}) => {
  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-5 mb-7">
      {/* 1. Total People */}
      <div className="bg-[#0F0F11]/90 border border-brand-500/20 rounded-2xl p-4 sm:p-5 flex items-center gap-4 backdrop-blur-md shadow-[0_8px_32px_-10px_rgba(0,0,0,0.6)]">
        <div className="w-12 h-12 rounded-full bg-brand-600/20 border border-brand-500/30 flex items-center justify-center text-[#3B82F6] flex-shrink-0 shadow-inner">
          <Users className="w-6 h-6 stroke-[2]" />
        </div>
        <div>
          <div className="text-2xl sm:text-3xl font-extrabold text-white tracking-tight font-mono">
            {totalPeople.toLocaleString()}
          </div>
          <div className="text-xs text-slate-400 font-medium">
            Total People
          </div>
        </div>
      </div>

      {/* 2. Verified */}
      <div className="bg-[#0F0F11]/90 border border-emerald-500/20 rounded-2xl p-4 sm:p-5 flex items-center gap-4 backdrop-blur-md shadow-[0_8px_32px_-10px_rgba(0,0,0,0.6)]">
        <div className="w-12 h-12 rounded-full bg-emerald-600/20 border border-emerald-500/30 flex items-center justify-center text-emerald-400 flex-shrink-0 shadow-inner">
          <CheckCircle className="w-6 h-6 stroke-[2]" />
        </div>
        <div>
          <div className="text-2xl sm:text-3xl font-extrabold text-white tracking-tight font-mono">
            {verifiedCount.toLocaleString()}
          </div>
          <div className="text-xs text-slate-400 font-medium">
            Verified
          </div>
        </div>
      </div>

      {/* 3. Pending Review */}
      <div className="bg-[#0F0F11]/90 border border-amber-500/20 rounded-2xl p-4 sm:p-5 flex items-center gap-4 backdrop-blur-md shadow-[0_8px_32px_-10px_rgba(0,0,0,0.6)]">
        <div className="w-12 h-12 rounded-full bg-amber-600/20 border border-amber-500/30 flex items-center justify-center text-amber-400 flex-shrink-0 shadow-inner">
          <Clock className="w-6 h-6 stroke-[2]" />
        </div>
        <div>
          <div className="text-2xl sm:text-3xl font-extrabold text-white tracking-tight font-mono">
            {pendingReviewCount}
          </div>
          <div className="text-xs text-slate-400 font-medium">
            Pending Review
          </div>
        </div>
      </div>

      {/* 4. Companies */}
      <div className="bg-[#0F0F11]/90 border border-purple-500/20 rounded-2xl p-4 sm:p-5 flex items-center gap-4 backdrop-blur-md shadow-[0_8px_32px_-10px_rgba(0,0,0,0.6)]">
        <div className="w-12 h-12 rounded-full bg-purple-600/20 border border-purple-500/30 flex items-center justify-center text-purple-400 flex-shrink-0 shadow-inner">
          <Building2 className="w-6 h-6 stroke-[2]" />
        </div>
        <div>
          <div className="text-2xl sm:text-3xl font-extrabold text-white tracking-tight font-mono">
            {companiesCount}
          </div>
          <div className="text-xs text-slate-400 font-medium">
            Companies
          </div>
        </div>
      </div>
    </div>
  );
};
