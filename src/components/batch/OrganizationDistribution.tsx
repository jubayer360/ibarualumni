import React from 'react';
import { CompanyLogo } from '../shared/CompanyLogo';
import { DistributionBar } from './DistributionBar';
import { BatchOrganizationStat } from '../../services/batch-analytics-service';

interface OrganizationDistributionProps {
  batchName: string;
  organizations: BatchOrganizationStat[];
  onSelectCompany: (slug: string) => void;
}

export const OrganizationDistribution: React.FC<OrganizationDistributionProps> = ({
  batchName,
  organizations,
  onSelectCompany
}) => {
  return (
    <div className="bg-[#0F0F11]/90 border border-brand-500/20 rounded-2xl p-6 sm:p-8 mb-6 sm:mb-8 backdrop-blur-md shadow-[0_8px_32px_-10px_rgba(0,0,0,0.6)]">
      {/* Section Title & Subtitle */}
      <h2 className="text-xl sm:text-2xl font-bold text-white tracking-tight">
        Where {batchName} works
      </h2>
      <p className="text-xs sm:text-sm text-slate-400 mt-1 mb-6 sm:mb-8">
        Top organizations by number of alumni
      </p>

      {/* Organization Rows */}
      <div className="space-y-5 sm:space-y-6">
        {organizations.map((org) => (
          <div
            key={org.slug || org.name}
            className="flex items-center justify-between group"
          >
            {/* Organization Identity (Fixed alignment) */}
            <button
              onClick={() => onSelectCompany(org.slug)}
              className="w-48 sm:w-60 md:w-64 flex items-center gap-3 text-left flex-shrink-0 cursor-pointer group-hover:text-brand-300 transition-colors"
            >
              <div className="w-7 h-7 rounded-lg bg-slate-900/80 border border-slate-800 flex items-center justify-center flex-shrink-0 group-hover:border-brand-500/40 transition-colors">
                <CompanyLogo companyName={org.name} size="sm" />
              </div>
              <span className="text-xs sm:text-sm font-medium text-slate-200 group-hover:text-brand-300 truncate transition-colors">
                {org.name}
              </span>
            </button>

            {/* Horizontal Proportional Bar */}
            <div className="flex-1 mx-4 sm:mx-8">
              <DistributionBar
                percentage={org.percentage}
                barColor="bg-[#3B82F6] group-hover:bg-[#60A5FA]"
              />
            </div>

            {/* Alumni Count */}
            <div className="w-8 text-right font-medium text-xs sm:text-sm text-slate-300 font-mono">
              {org.count}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};
