import React from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';

interface CompanyMarqueeProps {
  onSelectCompany: (slug: string) => void;
}

interface BrandItem {
  name: string;
  slug: string;
  renderLogo: () => React.ReactNode;
}

export const CompanyMarquee: React.FC<CompanyMarqueeProps> = ({ onSelectCompany }) => {
  const brands: BrandItem[] = [
    // 1. BAT
    {
      name: 'BAT Bangladesh',
      slug: 'bat-bangladesh',
      renderLogo: () => (
        <div className="flex items-center gap-1 font-black text-lg tracking-wider text-[#0066FF]">
          <span>BAT</span>
          <svg className="w-5 h-4 -ml-1 text-[#00A3FF]" viewBox="0 0 24 16" fill="currentColor">
            <path d="M0 8C8 0 16 0 24 8C16 4 8 4 0 8Z" />
          </svg>
        </div>
      )
    },
    // 2. Unilever
    {
      name: 'Unilever Bangladesh',
      slug: 'unilever-bangladesh',
      renderLogo: () => (
        <div className="flex items-center gap-1.5 text-[#1F36C7]">
          <svg className="w-6 h-6 fill-current" viewBox="0 0 24 24">
            <path d="M4 3C4 7.4 7.6 11 12 11C16.4 11 20 7.4 20 3H17.5C17.5 6 15 8.5 12 8.5C9 8.5 6.5 6 6.5 3H4ZM4 13C4 17.4 7.6 21 12 21C16.4 21 20 17.4 20 13H17.5C17.5 16 15 18.5 12 18.5C9 18.5 6.5 16 6.5 13H4Z" />
          </svg>
          <span className="font-bold text-xs tracking-tight text-white font-serif">Unilever</span>
        </div>
      )
    },
    // 3. BRAC Bank
    {
      name: 'BRAC Bank',
      slug: 'brac-bank',
      renderLogo: () => (
        <div className="flex items-center gap-1.5">
          <div className="w-6 h-6 rounded bg-[#0070BA] flex items-center justify-center p-0.5 relative overflow-hidden">
            <div className="w-2.5 h-2.5 rounded-full bg-[#FFD100] absolute top-1 right-1" />
            <div className="w-3 h-3 border-2 border-white rounded-full" />
          </div>
          <span className="font-extrabold text-xs tracking-tight text-white">BRAC BANK</span>
        </div>
      )
    },
    // 4. bKash
    {
      name: 'bKash',
      slug: 'bkash',
      renderLogo: () => (
        <div className="flex items-center gap-1.5">
          <svg className="w-5 h-5 text-[#E2136E]" viewBox="0 0 24 24" fill="currentColor">
            <polygon points="12,2 22,8 14,14 12,22 8,14 2,8" />
          </svg>
          <span className="font-bold text-sm tracking-tight text-[#E2136E]">bKash</span>
        </div>
      )
    },
    // 5. Grameenphone
    {
      name: 'Grameenphone',
      slug: 'grameenphone',
      renderLogo: () => (
        <div className="flex items-center gap-1.5">
          <svg className="w-5 h-5 text-[#00AEEF]" viewBox="0 0 24 24" fill="currentColor">
            <path d="M12 2C6.48 2 2 6.48 2 12C2 15.66 4.02 18.84 7 20.57V17.5C5.81 16.32 5 14.67 5 12.83C5 9.06 8.06 6 11.83 6C15.6 6 18.67 9.06 18.67 12.83C18.67 14.67 17.86 16.32 16.67 17.5V20.57C19.65 18.84 21.67 15.66 21.67 12C21.67 6.48 17.19 2 12 2Z" />
          </svg>
          <span className="font-semibold text-xs tracking-tight text-white lowercase">grameenphone</span>
        </div>
      )
    },
    // 6. Nestlé
    {
      name: 'Nestlé Bangladesh',
      slug: 'nestle-bangladesh',
      renderLogo: () => (
        <div className="flex items-center gap-1 text-slate-200">
          <span className="font-serif font-black text-sm tracking-wide">Nestlé</span>
        </div>
      )
    },
    // 7. Robi
    {
      name: 'Robi Axiata',
      slug: 'banglalink', // maps into telecommunications
      renderLogo: () => (
        <div className="flex items-center gap-1.5">
          <div className="w-4 h-4 bg-gradient-to-tr from-[#ED1C24] via-[#F7931E] to-[#FFF200] transform rotate-45 rounded-xs" />
          <span className="font-bold text-sm text-[#ED1C24]">রবি</span>
        </div>
      )
    },
    // 8. Marico
    {
      name: 'Marico Bangladesh',
      slug: 'marico-bangladesh',
      renderLogo: () => (
        <div className="flex items-center gap-1.5">
          <span className="font-black text-base text-[#009944] leading-none">M</span>
          <span className="font-semibold text-xs text-slate-200 lowercase">marico</span>
        </div>
      )
    },
    // 9. Daraz
    {
      name: 'Daraz Bangladesh',
      slug: 'daraz-bangladesh',
      renderLogo: () => (
        <div className="flex items-center gap-1.5">
          <div className="w-4 h-4 bg-[#F85606] rounded flex items-center justify-center font-bold text-white text-[10px]">
            d
          </div>
          <span className="font-bold text-sm text-[#F85606]">Daraz</span>
        </div>
      )
    },
    // 10. Standard Chartered
    {
      name: 'Standard Chartered',
      slug: 'standard-chartered-bangladesh',
      renderLogo: () => (
        <div className="flex items-center gap-1">
          <div className="w-2.5 h-2.5 rounded-full bg-[#009944]" />
          <div className="w-2.5 h-2.5 rounded-full bg-[#0070BA] -ml-1" />
          <span className="font-semibold text-[11px] text-white tracking-tight ml-1">StanChart</span>
        </div>
      )
    }
  ];

  // Infinite duplicate list for smooth scroll
  const marqueeList = [...brands, ...brands];

  return (
    <div className="w-full pt-10 pb-12 relative z-10">
      {/* Eyebrow header matching reference image */}
      <div className="text-center mb-6">
        <span className="text-[11px] font-mono uppercase tracking-[0.25em] text-slate-400 font-medium">
          IBA ALUMNI WORK AT
        </span>
      </div>

      <div className="relative max-w-7xl mx-auto px-4 sm:px-6">
        {/* Navigation control arrows on left & right matching reference */}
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

        {/* Marquee Row with horizontal fade mask */}
        <div className="overflow-hidden mask-fade-edges py-2">
          <div className="animate-marquee flex items-center gap-10 sm:gap-14">
            {marqueeList.map((brand, idx) => (
              <div
                key={`${brand.slug}-${idx}`}
                onClick={() => onSelectCompany(brand.slug)}
                className="flex-shrink-0 flex items-center justify-center px-4 py-2 opacity-85 hover:opacity-100 transition-all hover:scale-105 cursor-pointer filter grayscale-20 hover:grayscale-0"
              >
                {brand.renderLogo()}
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};
