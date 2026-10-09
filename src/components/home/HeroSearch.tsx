import React, { useState, useEffect, useRef } from 'react';
import { Search, ArrowRight, Building2, Layers, User, Briefcase, Hash, CreditCard } from 'lucide-react';
import { searchService, UnifiedSearchOutput, DetectedEntityType } from '../../services/search-service';

interface HeroSearchProps {
  onSelectEntity: (type: DetectedEntityType, targetUrl: string) => void;
  onNavigate: (tab: string, param?: string) => void;
}

export const HeroSearch: React.FC<HeroSearchProps> = ({ onSelectEntity, onNavigate }) => {
  const [query, setQuery] = useState('');
  const [searchOutput, setSearchOutput] = useState<UnifiedSearchOutput | null>(null);
  const [isFocused, setIsFocused] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (query.trim().length > 0) {
      const output = searchService.executeSearch(query);
      setSearchOutput(output);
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

  const handleQuickTagClick = (tagValue: string) => {
    setQuery(tagValue);
    inputRef.current?.focus();
  };

  return (
    <div className="relative w-full max-w-4xl mx-auto text-center pt-4 sm:pt-6 pb-6 px-4">
      {/* Eyebrow matching reference design */}
      <p className="text-[11px] sm:text-xs font-mono uppercase tracking-[0.28em] text-slate-400 font-semibold mb-3">
        ONE IBA. EVERY BATCH. ONE NETWORK.
      </p>

      {/* Main Headline */}
      <h1 className="text-4xl sm:text-5xl md:text-6xl font-extrabold tracking-tight text-white mb-3">
        Find your <span className="text-[#38BDF8]">IBA</span> people.
      </h1>

      {/* Supporting text */}
      <p className="text-slate-300 text-sm sm:text-base max-w-xl mx-auto mb-8 font-normal leading-relaxed">
        Discover where IBA graduates work, what they do, and how the network connects.
      </p>

      {/* Prominent Search Box (Luminous white pill with circular blue arrow button) */}
      <div className="relative text-left max-w-2xl mx-auto z-30">
        <form onSubmit={handleSearchSubmit} className="relative">
          <div className="relative flex items-center w-full rounded-full bg-white text-slate-900 shadow-2xl search-box-luminous transition-all duration-300 ring-2 ring-blue-400/30">
            {/* Search Icon */}
            <div className="pl-5 pr-2 text-slate-400">
              <Search className="w-5 h-5 text-slate-500 stroke-[2.2]" />
            </div>

            {/* Input field */}
            <input
              ref={inputRef}
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              onFocus={() => setIsFocused(true)}
              onBlur={() => setTimeout(() => setIsFocused(false), 250)}
              onKeyDown={handleKeyDown}
              placeholder="Search by name, organization, batch, role, or Student ID"
              className="w-full py-4 pr-14 text-sm sm:text-base bg-transparent text-slate-900 placeholder:text-slate-400 focus:outline-none font-normal"
            />

            {/* Submit arrow button matching reference image */}
            <button
              type="submit"
              className="absolute right-2 w-10 h-10 rounded-full bg-[#0066FF] hover:bg-[#0052CC] flex items-center justify-center text-white shadow-md shadow-blue-600/30 transition-transform active:scale-95 cursor-pointer"
            >
              <ArrowRight className="w-4 h-4 stroke-[2.5]" />
            </button>
          </div>
        </form>

        {/* Search Results Popover */}
        {isFocused && searchOutput && searchOutput.results.length > 0 && (
          <div className="absolute top-full mt-3 w-full glass-panel rounded-2xl border border-blue-500/30 overflow-hidden shadow-2xl backdrop-blur-xl animate-in fade-in slide-in-from-top-2 duration-150 z-50">
            <div className="px-4 py-2 border-b border-slate-800 flex items-center justify-between text-xs text-slate-400 bg-slate-950/80">
              <span className="font-medium">
                Detected: <strong className="text-blue-400 capitalize">{searchOutput.detectedType.replace('_', ' ')}</strong>
              </span>
              <span>{searchOutput.totalMatches} match{searchOutput.totalMatches > 1 ? 'es' : ''}</span>
            </div>

            <div className="divide-y divide-slate-800/60 max-h-72 overflow-y-auto">
              {searchOutput.results.map((item) => (
                <div
                  key={item.id}
                  onClick={() => onSelectEntity(item.type, item.targetUrl)}
                  className="px-4 py-3 flex items-center justify-between hover:bg-blue-600/10 cursor-pointer transition-colors group"
                >
                  <div className="flex items-center gap-3">
                    <div className="p-2 rounded-lg bg-slate-800/70 text-blue-400">
                      {item.type === 'organization' && <Building2 className="w-4 h-4 text-emerald-400" />}
                      {item.type === 'batch' && <Layers className="w-4 h-4 text-purple-400" />}
                      {item.type === 'person' && <User className="w-4 h-4 text-blue-400" />}
                      {item.type === 'career_role' && <Briefcase className="w-4 h-4 text-amber-400" />}
                      {item.type === 'student_id' && <Hash className="w-4 h-4 text-cyan-400" />}
                      {item.type === 'general' && <Search className="w-4 h-4 text-slate-400" />}
                    </div>
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="text-sm font-semibold text-slate-100 group-hover:text-blue-300">
                          {item.title}
                        </span>
                        {item.badge && (
                          <span className="text-[10px] px-1.5 py-0.5 rounded font-mono border border-blue-500/30 bg-blue-500/10 text-blue-300">
                            {item.badge}
                          </span>
                        )}
                      </div>
                      <p className="text-xs text-slate-400 mt-0.5">{item.subtitle}</p>
                    </div>
                  </div>
                  <ArrowRight className="w-4 h-4 text-slate-500 group-hover:text-blue-400 transition-transform group-hover:translate-x-0.5" />
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Subtle Example Pills matching reference design */}
        <div className="mt-5 flex flex-wrap items-center justify-center gap-2 text-xs">
          <button
            onClick={() => handleQuickTagClick('2113285101')}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-slate-900/60 hover:bg-slate-800/80 border border-slate-800 hover:border-blue-500/40 text-slate-300 hover:text-white transition-all cursor-pointer"
          >
            <CreditCard className="w-3.5 h-3.5 text-blue-400" />
            <span>Student ID</span>
          </button>

          <button
            onClick={() => handleQuickTagClick('Amreto')}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-slate-900/60 hover:bg-slate-800/80 border border-slate-800 hover:border-blue-500/40 text-slate-300 hover:text-white transition-all cursor-pointer"
          >
            <User className="w-3.5 h-3.5 text-sky-400" />
            <span>Name</span>
          </button>

          <button
            onClick={() => handleQuickTagClick('BBA 06')}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-slate-900/60 hover:bg-slate-800/80 border border-slate-800 hover:border-purple-500/40 text-slate-300 hover:text-white transition-all cursor-pointer"
          >
            <Layers className="w-3.5 h-3.5 text-purple-400" />
            <span>BBA 06</span>
          </button>

          <button
            onClick={() => handleQuickTagClick('BAT')}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-slate-900/60 hover:bg-slate-800/80 border border-slate-800 hover:border-emerald-500/40 text-slate-300 hover:text-white transition-all cursor-pointer"
          >
            <Building2 className="w-3.5 h-3.5 text-emerald-400" />
            <span>BAT</span>
          </button>

          <button
            onClick={() => handleQuickTagClick('Marketing')}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-slate-900/60 hover:bg-slate-800/80 border border-slate-800 hover:border-amber-500/40 text-slate-300 hover:text-white transition-all cursor-pointer"
          >
            <Briefcase className="w-3.5 h-3.5 text-amber-400" />
            <span>Marketing</span>
          </button>
        </div>
      </div>
    </div>
  );
};
