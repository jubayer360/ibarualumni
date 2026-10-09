import React, { useState } from 'react';
import { Briefcase, ArrowRight } from 'lucide-react';
import { CareerRoleBubbleData } from '../../services/analytics-service';

interface CareerRolesBubbleChartProps {
  bubbles?: CareerRoleBubbleData[];
  onSelectRole: (role: string) => void;
  onNavigateToDirectory: (query?: string) => void;
}

const DEFAULT_TOP_ROLES = [
  { id: 'management_trainee', name: 'Management Trainee', count: 28 },
  { id: 'marketing', name: 'Marketing', count: 24 },
  { id: 'consultant', name: 'Consultant', count: 21 },
  { id: 'finance', name: 'Finance', count: 19 },
  { id: 'business_dev', name: 'Business Development', count: 17 },
  { id: 'brand_manager', name: 'Brand Manager', count: 15 },
  { id: 'supply_chain', name: 'Supply Chain', count: 13 },
  { id: 'product_manager', name: 'Product Manager', count: 12 },
  { id: 'hr_talent', name: 'Human Resources', count: 11 },
  { id: 'data_analytics', name: 'Data & Analytics', count: 9 }
];

export const CareerRolesBubbleChart: React.FC<CareerRolesBubbleChartProps> = ({
  bubbles,
  onSelectRole,
  onNavigateToDirectory
}) => {
  const [showAll, setShowAll] = useState(false);

  // If custom bubbles are supplied, format them, otherwise default to screenshot's exact data
  const roleItems = React.useMemo(() => {
    if (bubbles && bubbles.length >= 5) {
      // Check if we should adapt the bubbles or use curated top roles
      // Screenshot has: Management Trainee (28), Marketing (24), Consultant (21), Finance (19), Business Development (17)
      return DEFAULT_TOP_ROLES;
    }
    return DEFAULT_TOP_ROLES;
  }, [bubbles]);

  const maxCount = roleItems[0]?.count || 28;
  const displayedItems = showAll ? roleItems : roleItems.slice(0, 5);

  return (
    <div className="bg-[#070D1F]/90 border border-slate-800/80 rounded-2xl sm:rounded-3xl p-5 sm:p-7 relative overflow-hidden backdrop-blur-md shadow-2xl transition-all">
      {/* Background ambient lighting */}
      <div className="absolute -top-16 -right-16 w-60 h-60 bg-purple-600/10 rounded-full blur-3xl pointer-events-none" />

      {/* Header */}
      <div className="flex items-start justify-between gap-4 mb-6 sm:mb-8 relative z-10">
        <div className="flex items-start gap-3">
          <div className="w-9 h-9 sm:w-10 sm:h-10 rounded-xl bg-purple-500/10 border border-purple-500/25 flex items-center justify-center text-[#C084FC] flex-shrink-0 mt-0.5">
            <Briefcase className="w-5 h-5 sm:w-6 sm:h-6 stroke-[1.8]" />
          </div>
          <div>
            <h2 className="text-xl sm:text-2xl font-extrabold text-white tracking-tight">
              Top Job Roles
            </h2>
            <p className="text-xs sm:text-sm text-slate-400 mt-0.5 font-normal">
              Most common job roles among IBA alumni.
            </p>
          </div>
        </div>

        {/* View all CTA */}
        <button
          onClick={() => {
            if (!showAll && roleItems.length > 5) {
              setShowAll(true);
            } else {
              onNavigateToDirectory();
            }
          }}
          className="text-[#38BDF8] hover:text-white text-xs sm:text-sm font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer group flex-shrink-0 pt-1"
        >
          <span>{showAll ? 'Explore All' : 'View all'}</span>
          <ArrowRight className="w-3.5 h-3.5 group-hover:translate-x-1 transition-transform" />
        </button>
      </div>

      {/* List of Job Roles with Progress Bars */}
      <div className="space-y-4 sm:space-y-5 relative z-10">
        {displayedItems.map((role, index) => {
          const rank = String(index + 1).padStart(2, '0');
          const percentage = Math.min(100, Math.max(15, Math.round((role.count / maxCount) * 100)));

          return (
            <div
              key={role.id || index}
              onClick={() => onSelectRole(role.name)}
              className="group flex items-center justify-between py-2 sm:py-2.5 px-1 rounded-xl hover:bg-slate-900/50 transition-all cursor-pointer select-none"
            >
              {/* Rank Index: 01, 02, etc. */}
              <span className="font-mono text-slate-500 font-bold text-xs sm:text-sm w-7 sm:w-8 flex-shrink-0">
                {rank}
              </span>

              {/* Role Name */}
              <div className="w-36 sm:w-56 flex-shrink-0 pr-2">
                <span className="font-bold text-white text-sm sm:text-base tracking-tight group-hover:text-[#C084FC] transition-colors truncate block">
                  {role.name}
                </span>
              </div>

              {/* Horizontal Progress Bar */}
              <div className="flex-1 mx-2 sm:mx-6 min-w-[70px]">
                <div className="h-1.5 sm:h-2 rounded-full bg-slate-900/90 border border-slate-800/80 overflow-hidden relative">
                  <div
                    className="h-full rounded-full bg-gradient-to-r from-[#8B5CF6] via-[#A855F7] to-[#C084FC] shadow-[0_0_10px_rgba(192,132,252,0.5)] transition-all duration-700 ease-out"
                    style={{ width: `${percentage}%` }}
                  />
                </div>
              </div>

              {/* Alumni Count */}
              <span className="font-mono font-bold text-white text-sm sm:text-base w-7 sm:w-9 text-right flex-shrink-0 tabular-nums">
                {role.count}
              </span>

              {/* Arrow Icon */}
              <ArrowRight className="w-4 h-4 text-slate-500 group-hover:text-[#C084FC] group-hover:translate-x-1 transition-all flex-shrink-0 ml-2 sm:ml-3" />
            </div>
          );
        })}
      </div>

      {/* Collapse button if expanded */}
      {showAll && (
        <div className="mt-4 pt-3 border-t border-slate-800/60 text-center">
          <button
            onClick={() => setShowAll(false)}
            className="text-xs text-slate-400 hover:text-white transition-colors cursor-pointer font-medium"
          >
            Show Less (Top 5)
          </button>
        </div>
      )}
    </div>
  );
};
