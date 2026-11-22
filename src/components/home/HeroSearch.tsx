import React, { useState, useEffect } from 'react';
import { Search, ArrowRight, Building2, Layers, User, Briefcase, Hash } from 'lucide-react';
import { searchService, UnifiedSearchOutput, DetectedEntityType } from '../../services/search-service';

interface HeroSearchProps {
  onSelectEntity: (type: DetectedEntityType, targetUrl: string) => void;
  onNavigate: (tab: string, param?: string) => void;
}

export const HeroSearch: React.FC<HeroSearchProps> = ({ onSelectEntity, onNavigate }) => {
  const [query, setQuery] = useState('');
  const [searchOutput, setSearchOutput] = useState<UnifiedSearchOutput | null>(null);
  const [isFocused, setIsFocused] = useState(false);
  useEffect(() => {
    if (query.trim().length > 0) {
      setSearchOutput(searchService.executeSearch(query));
    } else {
      setSearchOutput(null);
    }
  }, [query]);

  const handleSearchSubmit = (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (searchOutput && searchOutput.results.length > 0) {
      const top = searchOutput.results[0];
      onSelectEntity(top.type, top.targetUrl);
    } else if (query.trim()) {
      onNavigate('directory', query.trim());
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter') {
      handleSearchSubmit();
    }
  };

  return (
    <div className="relative w-full max-w-4xl mx-auto text-center pt-4 sm:pt-6 pb-0 px-4">
      {/* Eyebrow pill */}
      <div className="mb-5 flex justify-center">
        <span className="eyebrow-pill">One IBA · Every batch · One network</span>
      </div>

      {/* Main headline: words rise in, the second line carries the shine */}
      <h1 className="font-display text-[2.6rem] leading-[1.05] sm:text-6xl md:text-7xl font-black tracking-tight text-white mb-6">
        <span className="rise" style={{ animationDelay: '0ms' }}>Find</span>{' '}
        <span className="rise" style={{ animationDelay: '80ms' }}>your</span>
        <br />
        <span className="rise" style={{ animationDelay: '180ms' }}>
          <span className="trend-underline">
            <span className="text-shine">IBA people.</span>
            <svg viewBox="0 0 100 10" preserveAspectRatio="none" aria-hidden="true" focusable="false">
              <defs>
                <linearGradient id="hero-trend" x1="0" y1="0" x2="1" y2="0">
                  <stop offset="0%" stopColor="#1c9a5c" />
                  <stop offset="100%" stopColor="#3b82f6" />
                </linearGradient>
              </defs>
              <path
                d="M0,8 L18,6.5 L30,7.5 L46,4.5 L58,5.5 L74,2.5 L86,3.5 L100,0.5"
                pathLength={1}
                fill="none"
                stroke="url(#hero-trend)"
                strokeWidth="2.5"
                strokeLinecap="round"
                strokeLinejoin="round"
                vectorEffect="non-scaling-stroke"
              />
            </svg>
          </span>
        </span>
      </h1>

      {/* Supporting text */}
      <p className="text-slate-400 text-[15px] sm:text-lg max-w-xl mx-auto mb-8 font-normal leading-relaxed">
        Discover where IBA graduates work, what they do, and how the network connects.
      </p>

      {/* Prominent Search Box (Luminous white pill with circular blue arrow button) */}
      <div className="relative text-left max-w-2xl mx-auto z-30">
        <form onSubmit={handleSearchSubmit} className="relative">
          <div className="relative flex items-center w-full rounded-2xl bg-[#141416]/90 backdrop-blur-md border border-white/10 text-white search-box-luminous transition-all duration-300 focus-within:border-brand-500/60 focus-within:ring-4 focus-within:ring-brand-500/15">
            {/* Search Icon */}
            <div className="pl-5 pr-2">
              <Search className="w-5 h-5 text-slate-400 stroke-[2.2]" />
            </div>

            {/* Input field */}
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              onFocus={() => setIsFocused(true)}
              onBlur={() => setTimeout(() => setIsFocused(false), 250)}
              onKeyDown={handleKeyDown}
              placeholder="Search by name, organization, batch, role, or Student ID"
              className="w-full py-4 pr-14 text-sm sm:text-base bg-transparent text-white placeholder:text-slate-500 focus:outline-none font-normal"
            />

            {/* Submit arrow button matching reference image */}
            <button
              type="submit"
              className="absolute right-2 w-10 h-10 rounded-full bg-[#157F4A] hover:bg-[#11663C] flex items-center justify-center text-white shadow-md shadow-brand-600/30 transition-transform active:scale-95 cursor-pointer"
            >
              <ArrowRight className="w-4 h-4 stroke-[2.5]" />
            </button>
          </div>
        </form>


        {/* Search Results Popover */}
        {isFocused && searchOutput && searchOutput.results.length > 0 && (
          <div className="absolute top-full mt-3 w-full glass-panel rounded-2xl border border-brand-500/30 overflow-hidden shadow-2xl backdrop-blur-xl animate-in fade-in slide-in-from-top-2 duration-150 z-50">
            <div className="px-4 py-2 border-b border-slate-800 flex items-center justify-between text-xs text-slate-400 bg-slate-950/80">
              <span className="font-medium">
                Detected: <strong className="text-brand-400 capitalize">{searchOutput.detectedType.replace('_', ' ')}</strong>
              </span>
              <span>{searchOutput.totalMatches} match{searchOutput.totalMatches > 1 ? 'es' : ''}</span>
            </div>

            <div className="divide-y divide-slate-800/60 max-h-72 overflow-y-auto">
              {searchOutput.results.map((item) => (
                <div
                  key={item.id}
                  onClick={() => onSelectEntity(item.type, item.targetUrl)}
                  className="px-4 py-3 flex items-center justify-between hover:bg-brand-600/10 cursor-pointer transition-colors group"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    {item.imageUrl ? (
                      <img
                        src={item.imageUrl}
                        alt={item.title}
                        className="w-8 h-8 rounded-lg object-cover object-top flex-shrink-0 bg-slate-800"
                        loading="lazy"
                        decoding="async"
                      />
                    ) : (
                      <div className="p-2 rounded-lg bg-slate-800/70 text-brand-400 flex-shrink-0">
                        {item.type === 'organization' && <Building2 className="w-4 h-4 text-emerald-400" />}
                        {item.type === 'batch' && <Layers className="w-4 h-4 text-purple-400" />}
                        {item.type === 'person' && <User className="w-4 h-4 text-brand-400" />}
                        {item.type === 'career_role' && <Briefcase className="w-4 h-4 text-amber-400" />}
                        {item.type === 'student_id' && <Hash className="w-4 h-4 text-cyan-400" />}
                        {item.type === 'general' && <Search className="w-4 h-4 text-slate-400" />}
                      </div>
                    )}
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="text-sm font-semibold text-slate-100 group-hover:text-brand-300">
                          {item.title}
                        </span>
                        {item.badge && (
                          <span className="text-[10px] px-1.5 py-0.5 rounded font-mono border border-brand-500/30 bg-brand-500/10 text-brand-300">
                            {item.badge}
                          </span>
                        )}
                      </div>
                      {item.subtitle && <p className="text-xs text-slate-400 mt-0.5">{item.subtitle}</p>}
                    </div>
                  </div>
                  <ArrowRight className="w-4 h-4 flex-shrink-0 text-slate-500 group-hover:text-brand-400 transition-transform group-hover:translate-x-0.5" />
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
