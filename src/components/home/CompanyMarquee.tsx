import React, { useLayoutEffect, useMemo, useRef, useState } from 'react';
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

  const containerRef = useRef<HTMLDivElement>(null);
  const setRef = useRef<HTMLDivElement>(null);
  const [copies, setCopies] = useState(2);

  // The cycle opens on the last company, then the top company, so the
  // repeat joins the end of the list directly to its start.
  const loopOrgs = useMemo(() => {
    if (orgs.length <= 1) return orgs;
    return [orgs[orgs.length - 1], ...orgs.slice(0, -1)];
  }, [orgs]);

  useLayoutEffect(() => {
    const container = containerRef.current;
    const set = setRef.current;
    if (!container || !set) return;

    const fit = () => {
      const setWidth = set.getBoundingClientRect().width;
      const viewWidth = container.getBoundingClientRect().width;
      if (setWidth <= 0 || viewWidth <= 0) return;
      const needed = Math.max(1, Math.ceil(viewWidth / setWidth));
      setCopies((current) => (current === needed ? current : needed));
    };

    fit();
    const observer = new ResizeObserver(fit);
    observer.observe(container);
    return () => observer.disconnect();
  }, [loopOrgs]);

  if (orgs.length === 0) return null;

  const sets = Array.from({ length: copies * 2 }, (_, index) => index);

  return (
    <div className="w-full pt-10 pb-12 relative z-10">
      <div className="text-center mb-6">
        <span className="text-[11px] font-mono uppercase tracking-[0.25em] text-slate-400 font-medium">
          IBA ALUMNI WORK AT
        </span>
      </div>

      <div className="relative max-w-7xl mx-auto px-4 sm:px-6">
        <div ref={containerRef} className="overflow-hidden mask-fade-edges py-2">
          <div
            className="animate-marquee flex items-center"
            style={{ animationDuration: `${Math.max(copies, 1) * 28}s` }}
          >
            {sets.map((setIndex) => (
              <div
                key={setIndex}
                ref={setIndex === 0 ? setRef : undefined}
                className="flex shrink-0 items-center gap-10 pr-10 sm:gap-14 sm:pr-14"
              >
                {loopOrgs.map((org) => (
                  <div
                    key={`${org.slug}-${setIndex}`}
                    onClick={() => onSelectCompany(org.slug)}
                    className="flex-shrink-0 flex items-center justify-center gap-2 px-4 py-2 opacity-85 hover:opacity-100 transition-all hover:scale-105 cursor-pointer"
                  >
                    <CompanyLogo companyName={org.name} logoUrl={org.logo_url} size="md" />
                    <span className="font-semibold text-xs text-white tracking-tight">{org.name}</span>
                  </div>
                ))}
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};
