import React from 'react';
import linkedinIcon from '../../logo_&_icon/LinkedIn_icon.webp';
import facebookIcon from '../../logo_&_icon/Facebook_icon.png';

interface SocialLinksProps {
  linkedinUrl?: string;
  facebookUrl?: string;
  className?: string;
}

const LINKS = [
  { key: 'linkedin', label: 'LinkedIn', icon: linkedinIcon },
  { key: 'facebook', label: 'Facebook', icon: facebookIcon },
] as const;

/** LinkedIn and Facebook buttons for a full profile, using the brand icons in src/logo_&_icon. */
export const SocialLinks: React.FC<SocialLinksProps> = ({ linkedinUrl, facebookUrl, className = '' }) => {
  const urls: Record<(typeof LINKS)[number]['key'], string | undefined> = { linkedin: linkedinUrl, facebook: facebookUrl };
  const items = LINKS.filter((item) => urls[item.key]);
  if (items.length === 0) return null;

  return (
    <div className={`flex items-center gap-2 ${className}`}>
      {items.map((item) => (
        <a
          key={item.key}
          href={urls[item.key]}
          target="_blank"
          rel="noopener noreferrer"
          title={`View ${item.label} profile`}
          aria-label={`View ${item.label} profile`}
          className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700/80 bg-slate-900/70 px-2 py-1 text-[11px] font-medium text-slate-200 transition-colors hover:border-brand-500/50 hover:text-white"
        >
          <img src={item.icon} alt="" className="h-4 w-4 rounded-[3px] object-contain" />
          <span>{item.label}</span>
        </a>
      ))}
    </div>
  );
};
