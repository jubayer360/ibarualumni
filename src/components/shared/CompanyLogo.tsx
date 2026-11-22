import React, { useState, useMemo } from 'react';
import { organizationService } from '../../services/organization-service';

interface CompanyLogoProps {
  companyName?: string;
  logoUrl?: string;
  className?: string;
  size?: 'xs' | 'sm' | 'md' | 'lg' | 'xl' | 'fill';
}

const KNOWN_COMPANY_DOMAINS: Record<string, string> = {
  grameenphone: 'grameenphone.com',
  gp: 'grameenphone.com',
  unilever: 'unilever.com',
  'unilever bangladesh': 'unilever.com',
  bkash: 'bkash.com',
  'brac bank': 'bracbank.com',
  brac: 'brac.net',
  bat: 'bat.com',
  'bat bangladesh': 'bat.com',
  'british american tobacco': 'bat.com',
  banglalink: 'banglalink.net',
  robi: 'robi.com.bd',
  'robi axiata': 'robi.com.bd',
  pathao: 'pathao.com',
  daraz: 'daraz.com.bd',
  'daraz bangladesh': 'daraz.com.bd',
  'standard chartered': 'sc.com',
  'standard chartered bangladesh': 'sc.com',
  'standard chartered bank': 'sc.com',
  scb: 'sc.com',
  nestle: 'nestle.com',
  'nestle bangladesh': 'nestle.com',
  'nestlé bangladesh': 'nestle.com',
  'square pharmaceuticals': 'squarepharma.com.bd',
  square: 'squarepharma.com.bd',
  'beximco pharmaceuticals': 'beximcopharma.com',
  beximco: 'beximcopharma.com',
  'idlc finance': 'idlc.com',
  idlc: 'idlc.com',
  walton: 'waltonbd.com',
  'walton hi-tech': 'waltonbd.com',
  'city bank': 'thecitybank.com',
  marico: 'marico.com',
  'marico bangladesh': 'marico.com',
  'eastern bank': 'ebl.com.bd',
  ebl: 'ebl.com.bd',
  apex: 'apexfootwearltd.com',
  'apex footwear': 'apexfootwearltd.com',
  renata: 'renata-ltd.com',
  'renata limited': 'renata-ltd.com',
  pran: 'pranfoods.net',
  'pran-rfl': 'pranfoods.net',
  'pran-rfl group': 'pranfoods.net',
  aci: 'aci-bd.com',
  'aci limited': 'aci-bd.com',
  google: 'google.com',
  microsoft: 'microsoft.com',
  amazon: 'amazon.com',
  mckinsey: 'mckinsey.com',
  'mckinsey & company': 'mckinsey.com',
  hsbc: 'hsbc.com',
  shopee: 'shopee.com',
  grab: 'grab.com',
};

function extractDomain(urlOrDomain?: string): string | null {
  if (!urlOrDomain) return null;
  const cleaned = urlOrDomain.trim().toLowerCase();
  try {
    const withProto = cleaned.startsWith('http://') || cleaned.startsWith('https://') ? cleaned : `https://${cleaned}`;
    const parsed = new URL(withProto);
    return parsed.hostname.replace(/^www\./, '');
  } catch {
    return cleaned.replace(/^https?:\/\//, '').replace(/^www\./, '').split('/')[0] || null;
  }
}

export const CompanyLogo: React.FC<CompanyLogoProps> = ({
  companyName = '',
  logoUrl,
  className = '',
  size = 'sm'
}) => {
  const [hasImageError, setHasImageError] = useState(false);

  const iconSizes = {
    xs: 'w-4 h-4',
    sm: 'w-5 h-5',
    md: 'w-7 h-7',
    lg: 'w-9 h-9',
    xl: 'w-12 h-12',
    fill: 'w-full h-full'
  };

  const currentSize = iconSizes[size] || iconSizes.sm;
  const initial = companyName.trim().charAt(0).toUpperCase() || 'C';

  // Resolve best logo URL
  const resolvedLogoUrl = useMemo(() => {
    if (logoUrl?.trim()) return logoUrl.trim();

    if (!companyName?.trim()) return undefined;

    // Check canonical organization service
    const org = organizationService.findCanonicalOrganization(companyName);
    if (org?.logo_url?.trim()) return org.logo_url.trim();

    // Check website on canonical org
    const orgDomain = extractDomain(org?.website_url || org?.website);
    if (orgDomain) {
      return `https://www.google.com/s2/favicons?domain=${orgDomain}&sz=128`;
    }

    // Check dictionary of well-known company domains
    const normalized = companyName.trim().toLowerCase();
    const domain = KNOWN_COMPANY_DOMAINS[normalized];
    if (domain) {
      return `https://www.google.com/s2/favicons?domain=${domain}&sz=128`;
    }

    // Try domain match for substrings
    for (const [key, dom] of Object.entries(KNOWN_COMPANY_DOMAINS)) {
      if (normalized.includes(key) || key.includes(normalized)) {
        return `https://www.google.com/s2/favicons?domain=${dom}&sz=128`;
      }
    }

    return undefined;
  }, [logoUrl, companyName]);

  if (resolvedLogoUrl && !hasImageError) {
    return (
      <div className={`flex items-center justify-center flex-shrink-0 overflow-hidden ${className}`}>
        <img
          src={resolvedLogoUrl}
          alt={companyName || 'Company Logo'}
          onError={() => setHasImageError(true)}
          className={`${currentSize} max-w-full max-h-full object-contain`}
          loading="lazy"
        />
      </div>
    );
  }

  return (
    <div className={`${currentSize} rounded bg-slate-800 border border-slate-700 flex items-center justify-center text-[10px] text-brand-400 font-bold flex-shrink-0 ${className}`}>
      {initial}
    </div>
  );
};
