import React, { useState } from 'react';

interface CompanyLogoProps {
  companyName?: string;
  logoUrl?: string;
  className?: string;
  size?: 'xs' | 'sm' | 'md' | 'lg' | 'xl' | 'fill';
}

export const CompanyLogo: React.FC<CompanyLogoProps> = ({
  companyName = '',
  logoUrl,
  className = '',
  size = 'sm'
}) => {
  const [hasImageError, setHasImageError] = useState(false);

  const iconSizes = {
    xs: 'w-3.5 h-3.5',
    sm: 'w-4 h-4',
    md: 'w-6 h-6',
    lg: 'w-9 h-9',
    xl: 'w-12 h-12',
    fill: 'w-full h-full'
  };

  const currentSize = iconSizes[size] || iconSizes.sm;
  const initial = companyName.trim().charAt(0).toUpperCase() || 'C';

  if (logoUrl && !hasImageError) {
    return (
      <div className={`flex items-center justify-center flex-shrink-0 overflow-hidden ${className}`}>
        <img
          src={logoUrl}
          alt={companyName || 'Company Logo'}
          onError={() => setHasImageError(true)}
          className={`${currentSize} max-w-full max-h-full object-contain`}
          loading="lazy"
        />
      </div>
    );
  }

  return (
    <div className={`${currentSize} rounded bg-slate-800 border border-slate-700 flex items-center justify-center text-[10px] text-blue-400 font-bold flex-shrink-0 ${className}`}>
      {initial}
    </div>
  );
};
