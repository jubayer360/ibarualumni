import React, { useMemo } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { organizationService } from '../../services/organization-service';
import { profileService } from '../../services/profile-service';
import { useLiveRecords } from '../../hooks/useLiveRecords';
import { CompanyLogo } from '../shared/CompanyLogo';

interface CompanyMarqueeProps {
  onSelectCompany: (slug: string) => void;
}

export const CompanyMarquee: React.FC<CompanyMarqueeProps> = ({ onSelectCompany }) => {
  const tick = useLiveRecords();

  const orgs = useMemo(() => {
    return organizationService.getAllOrganizations()
      .map((org) => ({
        org,
        alumniCount: profileService.getAlumniByOrganization(org.id).length,
      }))
      .sort((left, right) => {
        if (right.alumniCount !== left.alumniCount) return right.alumniCount - left.alumniCount;
        return left.org.name.localeCompare(right.org.name);
      })
      .slice(0, 15)
      .map((entry) => entry.org);
  }, [tick]);

  if (orgs.length === 0) return null;

  // Two copies make the scroll repeat: the company with the fewest alumni
  // is followed immediately by the company with the most.
  const marqueeList = [...orgs, ...orgs];

  return (
    <div className="w-full pt-10 pb-12 relative z-10">
      <div className="text-center mb-6">
        <span className="text-[11px] font-mono uppercase tracking-[0.25em] text-slate-400 font-medium">
          IBA ALUMNI WORK AT
        </span>
      </div>

      <div className="relative max-w-7xl mx-auto px-4 sm:px-6">
        <div className="absolute left-4 top-1/2 -translate-y-1/2 z-20 hidden md:flex items-center">
          <button className="w-9 h-9 rounded-full glass-panel border border-slate-700/60 hover:border-blue-500/40 text-slate-400 hover:text-white flex items-center justify-center transition-colors">
            <ChevronLeft className="w-4 h-4" />
          </button>
        </div>

        <div className="absolute right-4 top-1/2 -translate-y-1/2 z-20 hidden md:flex items-center">
          <button className="w-9 h-9 rounded-full glass-panel border border-slate-700/60 hover:border-blue-500/40 text-slate-400 hover:text-white flex items-center justify-center transition-colors">
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>

        <div className="overflow-hidden mask-fade-edges py-2">
          <div className="marquee-start-center">
          <div className="animate-marquee flex items-center gap-10 sm:gap-14">
            {marqueeList.map((org, idx) => (
              <div
                key={`${org.slug}-${idx}`}
                onClick={() => onSelectCompany(org.slug)}
                className="flex-shrink-0 flex items-center justify-center gap-2 px-4 py-2 opacity-85 hover:opacity-100 transition-all hover:scale-105 cursor-pointer"
              >
                <CompanyLogo companyName={org.name} logoUrl={org.logo_url} size="md" />
                <span className="font-semibold text-xs text-white tracking-tight">{org.name}</span>
              </div>
            ))}
          </div>
          </div>
        </div>
      </div>
    </div>
  );
};
