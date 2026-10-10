import React, { useState } from 'react';

interface CompanyLogoProps {
  companyName?: string;
  logoUrl?: string;
  className?: string;
  size?: 'xs' | 'sm' | 'md' | 'lg' | 'xl';
}

export const CompanyLogo: React.FC<CompanyLogoProps> = ({ 
  companyName = '', 
  logoUrl,
  className = '',
  size = 'sm' 
}) => {
  const [hasImageError, setHasImageError] = useState(false);
  const name = companyName.toLowerCase();

  const iconSizes = {
    xs: 'w-3.5 h-3.5',
    sm: 'w-4 h-4',
    md: 'w-6 h-6',
    lg: 'w-9 h-9',
    xl: 'w-12 h-12'
  };

  const currentSize = iconSizes[size] || iconSizes.sm;

  // 1. If explicit uploaded/hosted logo URL is provided and valid, prioritize it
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

  // 2. Curated SVG Vector Brand Marks
  if (name.includes('unilever')) {
    return (
      <div className={`flex items-center justify-center text-[#1F36C7] flex-shrink-0 ${className}`}>
        <svg className={`${currentSize} fill-current`} viewBox="0 0 24 24">
          <path d="M4 3C4 7.4 7.6 11 12 11C16.4 11 20 7.4 20 3H17.5C17.5 6 15 8.5 12 8.5C9 8.5 6.5 6 6.5 3H4ZM4 13C4 17.4 7.6 21 12 21C16.4 21 20 17.4 20 13H17.5C17.5 16 15 18.5 12 18.5C9 18.5 6.5 16 6.5 13H4Z" />
        </svg>
      </div>
    );
  }

  if (name.includes('bat') || name.includes('tobacco')) {
    return (
      <div className={`flex flex-col items-center justify-center text-[#002D62] font-black flex-shrink-0 ${className}`}>
        <div className="flex items-center gap-0.5">
          <span className="font-black text-sm tracking-tighter text-[#002D62] leading-none">BAT</span>
          <div className="w-1.5 h-2 bg-[#E2136E] rounded-tr-full rounded-bl-full" />
        </div>
      </div>
    );
  }

  if (name.includes('bkash')) {
    return (
      <div className={`flex items-center justify-center text-[#E2136E] flex-shrink-0 ${className}`}>
        <svg className={`${currentSize} fill-current`} viewBox="0 0 24 24">
          <polygon points="12,2 22,8 14,14 12,22 8,14 2,8" />
        </svg>
      </div>
    );
  }

  if (name.includes('grameenphone') || name.includes('gp')) {
    return (
      <div className={`flex items-center justify-center text-[#00AEEF] flex-shrink-0 ${className}`}>
        <svg className={`${currentSize} fill-current`} viewBox="0 0 24 24">
          <path d="M12 2C6.48 2 2 6.48 2 12C2 15.66 4.02 18.84 7 20.57V17.5C5.81 16.32 5 14.67 5 12.83C5 9.06 8.06 6 11.83 6C15.6 6 18.67 9.06 18.67 12.83C18.67 14.67 17.86 16.32 16.67 17.5V20.57C19.65 18.84 21.67 15.66 21.67 12C21.67 6.48 17.19 2 12 2Z" />
        </svg>
      </div>
    );
  }

  if (name.includes('hsbc')) {
    return (
      <div className={`flex items-center justify-center flex-shrink-0 ${className}`}>
        <svg className={`${currentSize}`} viewBox="0 0 24 24">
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

  if (name.includes('nestle') || name.includes('nestlé')) {
    return (
      <div className={`flex flex-col items-center justify-center text-[#3B2314] flex-shrink-0 ${className}`}>
        <span className="font-serif font-black text-xs tracking-tight text-[#3B2314] leading-none">Nestlé</span>
      </div>
    );
  }

  if (name.includes('brac')) {
    return (
      <div className={`w-8 h-8 rounded-lg bg-[#0070BA] flex flex-col items-center justify-center relative overflow-hidden shadow-xs p-1 flex-shrink-0 ${className}`}>
        <div className="w-4 h-4 bg-[#FFD100] transform rotate-45 translate-x-2 -translate-y-2 absolute top-0 right-0" />
        <span className="text-[7.5px] font-black text-white tracking-tight leading-none z-10">BRAC</span>
        <span className="text-[5.5px] font-bold text-white/90 tracking-tighter leading-none z-10 mt-0.5">BANK</span>
      </div>
    );
  }

  if (name.includes('scb') || name.includes('standard chartered')) {
    return (
      <div className={`flex items-center justify-center flex-shrink-0 ${className}`}>
        <svg className={`${currentSize}`} viewBox="0 0 24 24" fill="none">
          <path d="M6 15C6 11 10 9 14 7C16 6 18 5 18 3" stroke="#0079C1" strokeWidth="3" strokeLinecap="round" />
          <path d="M18 9C18 13 14 15 10 17C8 18 6 19 6 21" stroke="#00A54F" strokeWidth="3" strokeLinecap="round" />
        </svg>
      </div>
    );
  }

  if (name.includes('aci')) {
    return (
      <div className={`w-8 h-8 rounded-full bg-[#008A44] flex flex-col items-center justify-center text-white font-extrabold text-[9px] tracking-tighter flex-shrink-0 shadow-xs ${className}`}>
        <span>ACI</span>
      </div>
    );
  }

  if (name.includes('city bank')) {
    return (
      <div className={`flex flex-col items-center justify-center flex-shrink-0 ${className}`}>
        <div className="w-4 h-4 bg-[#ED1C24] transform rotate-45 rounded-xs flex items-center justify-center shadow-xs">
          <div className="w-1.5 h-1.5 bg-white rounded-full" />
        </div>
        <span className="text-[7px] font-bold text-[#ED1C24] tracking-tighter mt-0.5 leading-none">city bank</span>
      </div>
    );
  }

  if (name.includes('robi')) {
    return (
      <div className={`w-7 h-7 flex items-center justify-center relative flex-shrink-0 ${className}`}>
        <div className="w-4 h-4 bg-gradient-to-tr from-[#ED1C24] via-[#F7931E] to-[#FFF200] transform rotate-45 rounded-xs shadow-xs" />
      </div>
    );
  }

  if (name.includes('banglalink')) {
    return (
      <div className={`w-4 h-4 bg-gradient-to-tr from-[#ED1C24] via-[#F7931E] to-[#FFF200] transform rotate-45 rounded-xs flex-shrink-0 ${className}`} />
    );
  }

  if (name.includes('marico')) {
    return (
      <div className={`flex flex-col items-center justify-center text-[#008542] flex-shrink-0 ${className}`}>
        <span className="font-black text-sm text-[#008542] leading-none">M</span>
        <span className="font-bold text-[7px] text-[#008542] tracking-tighter leading-none mt-0.5">marico</span>
      </div>
    );
  }

  if (name.includes('daraz')) {
    return (
      <div className={`flex items-center gap-1 text-[#F85606] font-bold text-[10px] flex-shrink-0 ${className}`}>
        <div className="w-3.5 h-3.5 bg-[#F85606] rounded-xs flex items-center justify-center text-white text-[9px] font-black">d</div>
        <span className="tracking-tight text-[#F85606] font-extrabold text-[10px]">Daraz</span>
      </div>
    );
  }

  // Default fallback initial
  return (
    <div className={`w-5 h-5 rounded bg-slate-800 border border-slate-700 flex items-center justify-center text-[10px] text-blue-400 font-bold flex-shrink-0 ${className}`}>
      {companyName ? companyName.charAt(0).toUpperCase() : 'C'}
    </div>
  );
};
