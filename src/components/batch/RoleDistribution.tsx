import React from 'react';
import { DistributionBar } from './DistributionBar';
import { BatchRoleStat } from '../../services/batch-analytics-service';

interface RoleDistributionProps {
  batchName: string;
  roles: BatchRoleStat[];
}

export const RoleDistribution: React.FC<RoleDistributionProps> = ({
  batchName,
  roles
}) => {
  return (
    <div className="bg-[#0F0F11]/90 border border-brand-500/20 rounded-2xl p-6 sm:p-8 backdrop-blur-md shadow-[0_8px_32px_-10px_rgba(0,0,0,0.6)]">
      {/* Section Title & Subtitle */}
      <h2 className="text-xl sm:text-2xl font-bold text-white tracking-tight">
        Roles
      </h2>
      <p className="text-xs sm:text-sm text-slate-400 mt-1 mb-6 sm:mb-8">
        What {batchName} alumni do
      </p>

      {/* Role Rows */}
      <div className="space-y-5 sm:space-y-6">
        {roles.map((role) => (
          <div
            key={role.name}
            className="flex items-center justify-between group"
          >
            {/* Role Name */}
            <div className="w-48 sm:w-60 md:w-64 text-xs sm:text-sm font-medium text-slate-200 truncate flex-shrink-0">
              {role.name}
            </div>

            {/* Horizontal Proportional Bar */}
            <div className="flex-1 mx-4 sm:mx-8">
              <DistributionBar
                percentage={role.percentage}
                barColor="bg-[#3B82F6] group-hover:bg-[#60A5FA]"
              />
            </div>

            {/* Alumni Count */}
            <div className="w-8 text-right font-medium text-xs sm:text-sm text-slate-300 font-mono">
              {role.count}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};
