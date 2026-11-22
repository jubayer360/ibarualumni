import React from 'react';
import { CompanyLogo } from '../shared/CompanyLogo';
import { InternshipEntry } from './types';
import { getCompanyForEntry } from './logic';

interface ProgrammeLogoProps {
  entry: Pick<InternshipEntry, 'company' | 'company_id'>;
  size?: 'sm' | 'md' | 'lg';
}

const TILE = {
  sm: { box: 'w-10 h-10 rounded-xl p-1.5', logo: 'lg' },
  md: { box: 'w-12 h-12 rounded-xl p-2', logo: 'lg' },
  lg: { box: 'w-16 h-16 sm:w-20 sm:h-20 rounded-2xl p-2.5', logo: 'xl' },
} as const;

/** The company's directory logo on a white tile; falls back to a known logo or an initial. */
export const ProgrammeLogo: React.FC<ProgrammeLogoProps> = ({ entry, size = 'md' }) => {
  const org = getCompanyForEntry(entry as InternshipEntry);
  const tile = TILE[size];
  return (
    <div className={`${tile.box} bg-white flex items-center justify-center shrink-0 overflow-hidden shadow-sm`} aria-hidden="true">
      <CompanyLogo companyName={org?.name || entry.company} logoUrl={org?.logo_url} size={tile.logo} className="w-full h-full" />
    </div>
  );
};
