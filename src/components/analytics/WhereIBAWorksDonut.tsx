import React, { useState } from 'react';
import { Building2, ArrowRight } from 'lucide-react';
import { OrgSegmentData } from '../../services/analytics-service';
import { CompanyLogo } from '../shared/CompanyLogo';

interface WhereIBAWorksDonutProps {
  segments?: OrgSegmentData[];
  totalAlumni?: number;
  onSelectCompany: (slug: string) => void;
  onNavigateToDirectory: (query?: string) => void;
}

const DEFAULT_TOP_ORGS = [
  { id: 'bat', name: 'BAT', slug: 'bat-bangladesh', count: 62 },
  { id: 'unilever', name: 'Unilever', slug: 'unilever-bangladesh', count: 57 },
  { id: 'scb', name: 'Standard Chartered', slug: 'standard-chartered-bangladesh', count: 49 },
  { id: 'hsbc', name: 'HSBC', slug: 'hsbc', count: 47 },
  { id: 'gp', name: 'Grameenphone', slug: 'grameenphone', count: 45 },
  { id: 'brac', name: 'BRAC Bank', slug: 'brac-bank', count: 38 },
  { id: 'bkash', name: 'bKash', slug: 'bkash', count: 34 },
  { id: 'nestle', name: 'Nestlé', slug: 'nestle-bangladesh', count: 28 },
  { id: 'robi', name: 'Robi', slug: 'robi', count: 26 },
  { id: 'marico', name: 'Marico', slug: 'marico-bangladesh', count: 24 }
];

export const WhereIBAWorksDonut: React.FC<WhereIBAWorksDonutProps> = ({
  segments,
  onSelectCompany,
  onNavigateToDirectory
}) => {
  const [showAll, setShowAll] = useState(false);

  // Use segments from props if provided, otherwise default list
  const orgItems = React.useMemo(() => {
    if (segments && segments.length > 0) {
      // Filter out 'others' slice and sort descending
      const valid = segments.filter(s => s.id !== 'others');
      if (valid.length >= 5) {
        return valid.map(s => ({
          id: s.id,
          name: s.shortName || s.name,
          slug: s.slug || s.name.toLowerCase().replace(/[^a-z0-9]/g, '-'),
          count: s.count
        })).sort((a, b) => b.count - a.count);
      }
    }
    return DEFAULT_TOP_ORGS;
  }, [segments]);

  const maxCount = orgItems[0]?.count || 62;
  const displayedItems = showAll ? orgItems : orgItems.slice(0, 5);

  const renderCompanyLogoTile = (slug: string, name: string) => {
    const s = slug.toLowerCase();
    const n = name.toLowerCase();

    if (s.includes('bat') || n.includes('bat')) {
      return (
        <div className="w-9 h-9 sm:w-10 sm:h-10 rounded-xl bg-white shadow-sm flex items-center justify-center p-1 flex-shrink-0 mr-3 sm:mr-4 border border-slate-200">
          <span className="font-black text-xs sm:text-sm tracking-tighter text-[#002D62] leading-none">BAT</span>
        </div>
      );
    }

    if (s.includes('unilever') || n.includes('unilever')) {
      return (
        <div className="w-9 h-9 sm:w-10 sm:h-10 rounded-xl bg-white shadow-sm flex items-center justify-center p-1.5 flex-shrink-0 mr-3 sm:mr-4 border border-slate-200">
          <svg className="w-5 h-5 sm:w-6 sm:h-6 fill-[#1F36C7]" viewBox="0 0 24 24">
            <path d="M4 3C4 7.4 7.6 11 12 11C16.4 11 20 7.4 20 3H17.5C17.5 6 15 8.5 12 8.5C9 8.5 6.5 6 6.5 3H4ZM4 13C4 17.4 7.6 21 12 21C16.4 21 20 17.4 20 13H17.5C17.5 16 15 18.5 12 18.5C9 18.5 6.5 16 6.5 13H4Z" />
          </svg>
        </div>
      );
    }

    if (s.includes('standard') || s.includes('scb') || n.includes('standard')) {
      return (
        <div className="w-9 h-9 sm:w-10 sm:h-10 rounded-xl bg-white shadow-sm flex items-center justify-center p-1.5 flex-shrink-0 mr-3 sm:mr-4 border border-slate-200">
          <svg className="w-5 h-5 sm:w-6 sm:h-6" viewBox="0 0 24 24" fill="none">
            <path d="M6 15C6 11 10 9 14 7C16 6 18 5 18 3" stroke="#0079C1" strokeWidth="3" strokeLinecap="round" />
            <path d="M18 9C18 13 14 15 10 17C8 18 6 19 6 21" stroke="#00A54F" strokeWidth="3" strokeLinecap="round" />
          </svg>
        </div>
      );
    }

    if (s.includes('hsbc') || n.includes('hsbc')) {
      return (
        <div className="w-9 h-9 sm:w-10 sm:h-10 rounded-xl bg-white shadow-sm flex items-center justify-center p-1.5 flex-shrink-0 mr-3 sm:mr-4 border border-slate-200">
          <svg className="w-5 h-5 sm:w-6 sm:h-6" viewBox="0 0 24 24">
            <polygon points="2,12 8,6 8,18" fill="#DB0011" />
            <polygon points="22,12 16,6 16,18" fill="#DB0011" />
            <polygon points="12,2 8,6 16,6" fill="#DB0011" />
            <polygon points="12,22 8,18 16,18" fill="#DB0011" />
            <polygon points="8,6 16,6 12,12" fill="white" />
            <polygon points="8,18 16,18 12,12" fill="white" />
          </svg>
        </div>
      );
    }

    if (s.includes('grameenphone') || s.includes('gp') || n.includes('grameenphone')) {
      return (
        <div className="w-9 h-9 sm:w-10 sm:h-10 rounded-xl bg-white shadow-sm flex items-center justify-center p-1.5 flex-shrink-0 mr-3 sm:mr-4 border border-slate-200">
          <svg className="w-5 h-5 sm:w-6 sm:h-6 fill-[#00AEEF]" viewBox="0 0 24 24">
            <path d="M12 2C6.48 2 2 6.48 2 12C2 15.66 4.02 18.84 7 20.57V17.5C5.81 16.32 5 14.67 5 12.83C5 9.06 8.06 6 11.83 6C15.6 6 18.67 9.06 18.67 12.83C18.67 14.67 17.86 16.32 16.67 17.5V20.57C19.65 18.84 21.67 15.66 21.67 12C21.67 6.48 17.19 2 12 2Z" />
          </svg>
        </div>
      );
    }

    return (
      <div className="w-9 h-9 sm:w-10 sm:h-10 rounded-xl bg-white shadow-sm flex items-center justify-center p-1.5 flex-shrink-0 mr-3 sm:mr-4 border border-slate-200">
        <CompanyLogo companyName={name} size="sm" />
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
          <div className="w-9 h-9 sm:w-10 sm:h-10 rounded-xl bg-cyan-500/10 border border-cyan-500/25 flex items-center justify-center text-[#38BDF8] flex-shrink-0 mt-0.5">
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
      </div>

      {/* List of Organizations with Progress Bars */}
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
              {renderCompanyLogoTile(org.slug, org.name)}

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
