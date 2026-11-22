import React, { useLayoutEffect, useMemo, useRef, useState } from 'react';
import { organizationService } from '../../services/organization-service';
import { useLiveRecords } from '../../hooks/useLiveRecords';
import { CompanyLogo } from '../shared/CompanyLogo';
import type { Organization } from '../../types/database.types';

interface CompanyMarqueeProps {
  onSelectCompany: (slug: string) => void;
}

// Companies shown on the home page, in display order (company slugs).
const MARQUEE_COMPANY_SLUGS = [
  'ubl', // Unilever
  'gp', // Grameenphone
  'bl', // Banglalink
  'bkash',
  'robi',
  'bat',
  'marico',
  'programming-hero',
  'chorcha',
];

export const CompanyMarquee: React.FC<CompanyMarqueeProps> = ({ onSelectCompany }) => {
  const tick = useLiveRecords();

  const orgs = useMemo(() => {
    return MARQUEE_COMPANY_SLUGS
      .map((slug) => organizationService.getOrganizationBySlug(slug))
      .filter((org): org is Organization => Boolean(org));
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
    <div className="w-full pt-12 pb-10 relative z-10">
      <div className="max-w-4xl mx-auto px-4 mb-5">
        <h2 className="section-label">IBA alumni work at</h2>
      </div>

      <div className="relative border-y border-white/[0.07] bg-white/[0.015]">
        <div ref={containerRef} className="overflow-hidden mask-fade-edges py-4">
          <div
            className="animate-marquee flex items-center"
            style={{ animationDuration: `${Math.max(copies, 1) * 28}s` }}
          >
            {sets.map((setIndex) => (
              <div
                key={setIndex}
                ref={setIndex === 0 ? setRef : undefined}
                className="flex shrink-0 items-center gap-3 pr-3 sm:gap-4 sm:pr-4"
              >
                {loopOrgs.map((org) => (
                  <button
                    type="button"
                    key={`${org.slug}-${setIndex}`}
                    onClick={() => onSelectCompany(org.slug)}
                    className="flex-shrink-0 flex items-center justify-center gap-2.5 rounded-full border border-white/10 bg-white/[0.04] pl-2 pr-4 py-1.5 transition-colors hover:border-brand-500/50 hover:bg-brand-500/10 cursor-pointer"
                  >
                    <CompanyLogo companyName={org.name} logoUrl={org.logo_url} size="md" />
                    <span className="font-semibold text-sm text-white/85 tracking-tight whitespace-nowrap">{org.name}</span>
                  </button>
                ))}
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};
