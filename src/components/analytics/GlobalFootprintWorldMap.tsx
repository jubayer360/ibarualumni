import React, { useState } from 'react';
import { MapPin, Plus, Minus, RotateCcw, ArrowRight } from 'lucide-react';
import { CountryMarkerData } from '../../services/analytics-service';

interface GlobalFootprintWorldMapProps {
  countries: CountryMarkerData[];
  onSelectCountry: (countryName: string) => void;
  onExploreAll?: () => void;
}

export const GlobalFootprintWorldMap: React.FC<GlobalFootprintWorldMapProps> = ({
  countries,
  onSelectCountry,
  onExploreAll
}) => {
  const [zoomLevel, setZoomLevel] = useState<number>(1);
  const [hoveredCountry, setHoveredCountry] = useState<CountryMarkerData | null>(null);

  const handleZoomIn = () => setZoomLevel(prev => Math.min(1.6, prev + 0.2));
  const handleZoomOut = () => setZoomLevel(prev => Math.max(0.8, prev - 0.2));
  const handleResetZoom = () => setZoomLevel(1);

  return (
    <div className="bg-[#0F0F11]/90 border border-brand-500/20 rounded-2xl p-5 sm:p-6 mb-7 backdrop-blur-md shadow-[0_8px_32px_-10px_rgba(0,0,0,0.6)] relative overflow-hidden group">
      {/* Header */}
      <div className="flex items-start justify-between gap-4 mb-4 relative z-20">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-teal-600/15 border border-teal-500/30 flex items-center justify-center text-teal-400 flex-shrink-0 shadow-inner">
            <MapPin className="w-5 h-5 stroke-[2]" />
          </div>
          <div>
            <h2 className="text-base sm:text-lg font-bold text-white tracking-tight">
              Global IBA footprint
            </h2>
            <p className="text-xs text-slate-400 mt-0.5">
              Countries where IBA alumni are currently based.
            </p>
          </div>
        </div>

        {onExploreAll && (
          <button
            onClick={onExploreAll}
            className="w-8 h-8 rounded-full bg-slate-900 border border-slate-800 text-slate-400 hover:text-white hover:bg-brand-600 hover:border-transparent flex items-center justify-center transition-all cursor-pointer shadow-xs flex-shrink-0"
            title="Explore global directory"
          >
            <ArrowRight className="w-4 h-4" />
          </button>
        )}
      </div>

      {/* World Map Interactive Stage */}
      <div className="relative w-full h-[400px] sm:h-[480px] lg:h-[540px] rounded-xl overflow-hidden bg-[#0A0A0B] border border-slate-800/80 shadow-inner flex items-center justify-center select-none">
        {/* Vector World Map Representation */}
        <div
          className="w-full h-full relative transition-transform duration-300 ease-out flex items-center justify-center"
          style={{ transform: `scale(${zoomLevel})` }}
        >
          {/* SVG World Continents & Grid Lines */}
          <svg
            viewBox="0 0 1000 500"
            className="w-full h-full object-cover pointer-events-none opacity-85"
            preserveAspectRatio="xMidYMid slice"
          >
            <defs>
              {/* Radial gradient for Bangladesh superhub */}
              <radialGradient id="bd-glow" cx="50%" cy="50%" r="50%">
                <stop offset="0%" stopColor="#3B82F6" stopOpacity="0.9" />
                <stop offset="50%" stopColor="#0284C7" stopOpacity="0.4" />
                <stop offset="100%" stopColor="#0369A1" stopOpacity="0" />
              </radialGradient>

              {/* Grid pattern */}
              <pattern id="map-grid" width="40" height="40" patternUnits="userSpaceOnUse">
                <path d="M 40 0 L 0 0 0 40" fill="none" stroke="#262626" strokeWidth="0.5" strokeDasharray="2,3" opacity="0.4" />
              </pattern>
            </defs>

            {/* Subtle Map Coordinates Grid */}
            <rect width="1000" height="500" fill="url(#map-grid)" />

            {/* Stylized Vector World Continents */}
            <g fill="#18181B" stroke="#27272A" strokeWidth="0.75" opacity="0.95">
              {/* North America */}
              <path d="M 120 70 Q 180 50 250 60 Q 320 80 300 130 Q 260 140 280 180 Q 250 220 200 210 Q 180 180 150 170 Q 120 130 110 90 Z" />
              <path d="M 180 160 Q 240 180 230 220 Q 200 240 170 200 Z" />
              <path d="M 140 220 Q 180 230 190 260 Q 160 270 140 230 Z" />
              
              {/* Greenland */}
              <path d="M 280 30 Q 350 30 340 70 Q 290 80 280 40 Z" />

              {/* South America */}
              <path d="M 230 270 Q 300 270 330 320 Q 340 380 290 440 Q 250 450 240 370 Q 220 320 230 270 Z" />

              {/* Europe */}
              <path d="M 440 80 Q 520 70 540 120 Q 510 150 470 150 Q 430 130 440 90 Z" />
              {/* British Isles */}
              <path d="M 440 110 Q 470 110 465 140 Q 435 140 440 110 Z" />
              <path d="M 425 125 Q 435 125 435 145 Q 425 145 425 125 Z" />
              {/* Scandinavia */}
              <path d="M 480 60 Q 540 50 530 110 Q 490 100 480 60 Z" />

              {/* Africa */}
              <path d="M 450 170 Q 560 160 580 240 Q 570 310 520 370 Q 480 370 460 300 Q 430 240 450 170 Z" />
              {/* Madagascar */}
              <path d="M 600 320 Q 615 320 610 360 Q 595 360 600 320 Z" />

              {/* Asia & Middle East */}
              <path d="M 540 90 Q 750 70 850 120 Q 880 180 820 220 Q 750 250 680 230 Q 640 240 600 200 Q 550 180 540 120 Z" />
              {/* Arabian Peninsula */}
              <path d="M 580 190 Q 640 190 630 240 Q 580 250 580 190 Z" />
              {/* Indian Subcontinent */}
              <path d="M 670 190 Q 740 190 730 280 Q 690 300 660 250 Q 650 210 670 190 Z" />
              {/* Southeast Asia */}
              <path d="M 740 220 Q 820 230 800 300 Q 760 300 740 240 Z" />
              {/* Japan */}
              <path d="M 850 140 Q 875 140 870 190 Q 850 190 850 140 Z" />

              {/* Australia & Oceania */}
              <path d="M 780 320 Q 900 310 890 400 Q 810 430 770 380 Q 760 340 780 320 Z" />
              {/* New Zealand */}
              <path d="M 910 390 Q 930 390 925 430 Q 905 430 910 390 Z" />
            </g>

            {/* Flight Connection Arcs from Bangladesh Hub */}
            <g stroke="#3B82F6" strokeWidth="0.8" strokeDasharray="3,4" fill="none" opacity="0.35">
              {/* BD to UK */}
              <path d="M 715 222 Q 580 120 475 137" />
              {/* BD to USA */}
              <path d="M 715 222 Q 450 100 225 185" />
              {/* BD to Canada */}
              <path d="M 715 222 Q 430 80 205 130" />
              {/* BD to UAE */}
              <path d="M 715 222 Q 670 215 615 217" />
              {/* BD to Singapore */}
              <path d="M 715 222 Q 740 250 748 277" />
              {/* BD to Australia */}
              <path d="M 715 222 Q 790 300 850 367" />
            </g>
          </svg>

          {/* Interactive Country Markers & Floating Callout Cards */}
          {countries.map((c) => {
            const isHovered = hoveredCountry?.code === c.code;

            return (
              <div
                key={c.code}
                className="absolute transform -translate-x-1/2 -translate-y-1/2 cursor-pointer z-10"
                style={{
                  left: `${c.xPercent}%`,
                  top: `${c.yPercent}%`
                }}
                onMouseEnter={() => setHoveredCountry(c)}
                onMouseLeave={() => setHoveredCountry(null)}
                onClick={() => onSelectCountry(c.name)}
              >
                {/* 1. Glowing Marker Node */}
                <div className="relative flex items-center justify-center">
                  {/* Bangladesh Superhub Pulse */}
                  {c.code === 'BD' && (
                    <>
                      <div className="absolute w-14 h-14 rounded-full bg-cyan-400/20 animate-ping pointer-events-none" />
                      <div className="absolute w-9 h-9 rounded-full bg-cyan-400/40 pointer-events-none shadow-[0_0_20px_rgba(56,189,248,0.8)]" />
                    </>
                  )}

                  {/* Standard Marker Glow for other countries */}
                  {c.isMajor && c.code !== 'BD' && (
                    <div className="absolute w-7 h-7 rounded-full bg-brand-500/30 animate-pulse pointer-events-none" />
                  )}

                  {/* Core Node Circle */}
                  <div
                    className={`rounded-full border transition-all ${
                      c.code === 'BD'
                        ? 'w-5 h-5 bg-cyan-400 border-white shadow-[0_0_15px_rgba(56,189,248,1)]'
                        : c.isMajor
                        ? 'w-3.5 h-3.5 bg-[#3B82F6] border-white/80 shadow-[0_0_10px_rgba(56,189,248,0.7)]'
                        : 'w-2 h-2 bg-brand-400/80 border-brand-200/50'
                    } ${isHovered ? 'scale-150' : 'scale-100'}`}
                  />
                </div>

                {/* 2. Floating Callout Card matching reference design */}
                {c.hasCallout && (
                  <div
                    className={`absolute z-30 transition-all duration-200 pointer-events-auto ${
                      c.code === 'BD'
                        ? 'top-4 left-4'
                        : c.code === 'GB'
                        ? 'bottom-4 -left-12'
                        : c.code === 'US'
                        ? 'top-4 left-2'
                        : c.code === 'CA'
                        ? 'bottom-4 left-0'
                        : c.code === 'AE'
                        ? 'top-4 -left-10'
                        : c.code === 'SG'
                        ? 'top-4 left-2'
                        : 'top-4 -left-10'
                    }`}
                  >
                    <div
                      className={`bg-[#0F0F11]/90 border rounded-xl px-3 py-2 shadow-2xl backdrop-blur-md text-left transition-all ${
                        isHovered || c.code === 'BD'
                          ? 'border-cyan-400/60 bg-[#141416] shadow-[0_0_20px_rgba(56,189,248,0.25)]'
                          : 'border-slate-800 hover:border-slate-700'
                      }`}
                    >
                      <div className="text-[11px] font-bold text-white tracking-tight flex items-center gap-1">
                        <span>{c.name}</span>
                      </div>
                      <div className="text-[12px] font-black text-cyan-400 font-mono leading-tight mt-0.5">
                        {c.alumniCount.toLocaleString()} alumni
                      </div>
                      <div className="text-[9.5px] text-slate-400 font-mono leading-tight mt-0.5">
                        {c.percentage}% of network
                      </div>
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>

        {/* Hover Floating Tooltip */}
        {hoveredCountry && !hoveredCountry.hasCallout && (
          <div
            className="absolute z-40 bg-[#0F0F11]/95 border border-cyan-400/50 rounded-xl px-3 py-2 shadow-2xl backdrop-blur-md pointer-events-none text-center"
            style={{
              left: `${hoveredCountry.xPercent}%`,
              top: `${Math.max(12, hoveredCountry.yPercent - 10)}%`,
              transform: 'translate(-50%, -100%)'
            }}
          >
            <div className="text-xs font-bold text-white">{hoveredCountry.name}</div>
            <div className="text-xs font-mono font-bold text-cyan-400">
              {hoveredCountry.alumniCount} alumni • {hoveredCountry.percentage}%
            </div>
            <div className="text-[10px] text-slate-400">Click to view alumni →</div>
          </div>
        )}

        {/* Bottom Left Map Controls & Visual Density Legend */}
        <div className="absolute bottom-4 left-4 z-20 flex flex-col sm:flex-row items-start sm:items-center gap-3">
          {/* Zoom Buttons */}
          <div className="flex items-center bg-[#0F0F11]/90 border border-slate-800 rounded-xl p-1 gap-1 shadow-lg">
            <button
              onClick={handleZoomIn}
              className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition-colors cursor-pointer"
              title="Zoom in"
            >
              <Plus className="w-3.5 h-3.5" />
            </button>
            <button
              onClick={handleZoomOut}
              className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition-colors cursor-pointer"
              title="Zoom out"
            >
              <Minus className="w-3.5 h-3.5" />
            </button>
            <button
              onClick={handleResetZoom}
              className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition-colors cursor-pointer"
              title="Reset world view"
            >
              <RotateCcw className="w-3 h-3" />
            </button>
          </div>

          {/* Concentration Scale Legend matching reference image */}
          <div className="bg-[#0F0F11]/90 border border-slate-800 rounded-xl px-3 py-1.5 text-[11px] text-slate-400 flex items-center gap-2 shadow-lg select-none">
            <span>Fewer alumni</span>
            <div className="flex items-center gap-1.5">
              <span className="w-1.5 h-1.5 rounded-full bg-brand-900" />
              <span className="w-2 h-2 rounded-full bg-brand-600" />
              <span className="w-2.5 h-2.5 rounded-full bg-sky-500" />
              <span className="w-3 h-3 rounded-full bg-cyan-400 shadow-[0_0_8px_rgba(56,189,248,0.8)]" />
            </div>
            <span>More alumni</span>
          </div>
        </div>
      </div>

      <div className="pt-3 border-t border-slate-800/80 text-center">
        <p className="text-[11px] text-slate-400">
          Click on any country node or callout card to open the country-specific alumni directory
        </p>
      </div>
    </div>
  );
};
