import React, { useState } from 'react';
import { Building2, ArrowRight, Sparkles } from 'lucide-react';
import { OrgSegmentData } from '../../services/analytics-service';
import { CompanyLogo } from '../shared/CompanyLogo';

interface WhereIBAWorksDonutProps {
  segments?: OrgSegmentData[];
  totalAlumni?: number;
  onSelectCompany: (slug: string) => void;
  onNavigateToDirectory: (query?: string) => void;
}

export const WhereIBAWorksDonut: React.FC<WhereIBAWorksDonutProps> = ({
  segments = [],
  totalAlumni = 0,
  onSelectCompany,
  onNavigateToDirectory
}) => {
  const [showAll, setShowAll] = useState(false);

  // Dynamic segments calculation - zero static/dummy data fallback
  const orgItems = React.useMemo(() => {
    if (!segments || segments.length === 0) {
      return [];
    }

    return segments
      .filter(s => s.id !== 'others')
      .map(s => ({
        id: s.id,
        name: s.shortName || s.name,
        slug: s.slug || s.name.toLowerCase().replace(/[^a-z0-9]/g, '-'),
        count: s.count,
        logoUrl: s.logoUrl
      }))
      .sort((a, b) => b.count - a.count);
  }, [segments]);

  const maxCount = orgItems[0]?.count || 1;
  const displayedItems = showAll ? orgItems : orgItems.slice(0, 5);

  const renderCompanyLogoTile = (name: string, logoUrl?: string) => {
    return (
      <div className="w-9 h-9 sm:w-10 sm:h-10 rounded-xl bg-white shadow-xs flex items-center justify-center p-1 flex-shrink-0 mr-3 sm:mr-4 border border-slate-200">
        <CompanyLogo companyName={name} logoUrl={logoUrl} size="sm" />
      </div>
    );
  };

  return (
    <div className="bg-[#070D1F]/90 border border-slate-800/80 rounded-2xl sm:rounded-3xl p-5 sm:p-7 relative overflow-hidden backdrop-blur-md shadow-2xl transition-all">
      {/* Background ambient lighting */}
      <div className="absolute -top-16 -right-16 w-60 h-60 bg-blue-600/10 rounded-full blur-3xl pointer-events-none" />

      {/* Header */}
      <div className="flex items-start justify-between gap-4 mb-6 sm:mb-8 relative z-10">
        <div className="flex items-start gap-3">
          <div className="w-9 h-9 sm:w-10 sm:h-10 rounded-xl bg-blue-500/10 border border-blue-500/25 flex items-center justify-center text-[#38BDF8] flex-shrink-0 mt-0.5">
            <Building2 className="w-5 h-5 sm:w-6 sm:h-6 stroke-[1.8]" />
          </div>
          <div>
            <h2 className="text-xl sm:text-2xl font-extrabold text-white tracking-tight">
              Top Organizations
            </h2>
            <p className="text-xs sm:text-sm text-slate-400 mt-0.5 font-normal">
              Organizations with the most IBA alumni.
            </p>
          </div>
        </div>

        {/* View all CTA */}
        {orgItems.length > 0 && (
          <button
            onClick={() => {
              if (!showAll && orgItems.length > 5) {
                setShowAll(true);
              } else {
                onNavigateToDirectory('organizations');
              }
            }}
            className="text-[#38BDF8] hover:text-white text-xs sm:text-sm font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer group flex-shrink-0 pt-1"
          >
            <span>{showAll ? 'Explore All' : 'View all'}</span>
            <ArrowRight className="w-3.5 h-3.5 group-hover:translate-x-1 transition-transform" />
          </button>
        )}
      </div>

      {/* List of Organizations with Progress Bars */}
      {orgItems.length === 0 ? (
        <div className="py-12 px-4 text-center rounded-2xl border border-dashed border-slate-800/80 bg-slate-900/30">
          <Building2 className="w-10 h-10 text-slate-600 mx-auto mb-3" />
          <h3 className="text-sm font-semibold text-white mb-1">
            No Corporate Employment Data Yet
          </h3>
          <p className="text-xs text-slate-400 max-w-sm mx-auto mb-4">
            Alumni records and verified employers registered in the database will dynamically populate this leaderboard.
          </p>
          <button
            onClick={() => onNavigateToDirectory()}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-semibold bg-blue-600/20 text-blue-300 border border-blue-500/30 hover:bg-blue-600/30 transition-colors cursor-pointer"
          >
            <span>Browse Organizations</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>
      ) : (
        <div className="space-y-4 sm:space-y-5 relative z-10">
          {displayedItems.map((org, index) => {
            const rank = String(index + 1).padStart(2, '0');
            const percentage = Math.min(100, Math.max(12, Math.round((org.count / maxCount) * 100)));

            return (
              <div
                key={org.id || org.slug || index}
                onClick={() => onSelectCompany(org.slug)}
                className="group flex items-center justify-between py-1 px-1 rounded-xl hover:bg-slate-900/50 transition-all cursor-pointer select-none"
              >
                {/* Rank Index: 01, 02, etc. */}
                <span className="font-mono text-slate-500 font-bold text-xs sm:text-sm w-6 sm:w-8 flex-shrink-0">
                  {rank}
                </span>

                {/* Company Logo in White Tile */}
                {renderCompanyLogoTile(org.name, org.logoUrl)}

                {/* Company Name */}
                <div className="w-28 sm:w-44 flex-shrink-0 pr-2">
                  <span className="font-bold text-white text-sm sm:text-base tracking-tight group-hover:text-[#38BDF8] transition-colors truncate block">
                    {org.name}
                  </span>
                </div>

                {/* Horizontal Progress Bar */}
                <div className="flex-1 mx-2 sm:mx-6 min-w-[70px]">
                  <div className="h-1.5 sm:h-2 rounded-full bg-slate-900/90 border border-slate-800/80 overflow-hidden relative">
                    <div
                      className="h-full rounded-full bg-gradient-to-r from-[#0066FF] via-[#0284C7] to-[#38BDF8] shadow-[0_0_10px_rgba(56,189,248,0.5)] transition-all duration-700 ease-out"
                      style={{ width: `${percentage}%` }}
                    />
                  </div>
                </div>

                {/* Alumni Count */}
                <span className="font-mono font-bold text-white text-sm sm:text-base w-7 sm:w-9 text-right flex-shrink-0 tabular-nums">
                  {org.count}
                </span>

                {/* Arrow Icon */}
                <ArrowRight className="w-4 h-4 text-slate-500 group-hover:text-[#38BDF8] group-hover:translate-x-1 transition-all flex-shrink-0 ml-2 sm:ml-3" />
              </div>
            );
          })}
        </div>
      )}

      {/* Collapse button if expanded */}
      {showAll && orgItems.length > 5 && (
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
