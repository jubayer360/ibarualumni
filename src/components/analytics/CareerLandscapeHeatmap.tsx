import React, { useState } from 'react';
import { GraduationCap, ArrowRight } from 'lucide-react';
import { analyticsService, HeatmapCellData } from '../../services/analytics-service';

interface CareerLandscapeHeatmapProps {
  onSelectCell: (batch: string, industry: string) => void;
  onExploreAll?: () => void;
}

export const CareerLandscapeHeatmap: React.FC<CareerLandscapeHeatmapProps> = ({
  onSelectCell,
  onExploreAll
}) => {
  const { batches, industries, matrix } = analyticsService.getHeatmapData();
  const [hoveredCell, setHoveredCell] = useState<HeatmapCellData | null>(null);

  // Helper to map intensity (0.15 to 1.0) to color
  const getCellColor = (intensity: number) => {
    if (intensity > 0.85) return 'bg-[#3B82F6] shadow-[0_0_12px_rgba(56,189,248,0.6)] border-cyan-300/60';
    if (intensity > 0.65) return 'bg-[#0284C7] shadow-[0_0_8px_rgba(2,132,199,0.4)] border-sky-400/40';
    if (intensity > 0.45) return 'bg-[#0369A1] border-brand-500/30';
    if (intensity > 0.3) return 'bg-[#1E3A8A] border-indigo-700/30';
    return 'bg-[#171717] border-slate-800/60';
  };

  return (
    <div className="bg-[#0F0F11]/90 border border-brand-500/20 rounded-2xl p-5 sm:p-6 mb-7 backdrop-blur-md shadow-[0_8px_32px_-10px_rgba(0,0,0,0.6)] relative overflow-hidden group">
      {/* Header */}
      <div className="flex items-start justify-between gap-4 mb-6">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-brand-600/15 border border-brand-500/30 flex items-center justify-center text-[#3B82F6] flex-shrink-0 shadow-inner">
            <GraduationCap className="w-5 h-5 stroke-[2]" />
          </div>
          <div>
            <h2 className="text-base sm:text-lg font-bold text-white tracking-tight">
              Career landscape across batches
            </h2>
            <p className="text-xs text-slate-400 mt-0.5">
              Industry distribution of alumni across batches (graduated cohorts).
            </p>
          </div>
        </div>

        {onExploreAll && (
          <button
            onClick={onExploreAll}
            className="w-8 h-8 rounded-full bg-slate-900 border border-slate-800 text-slate-400 hover:text-white hover:bg-brand-600 hover:border-transparent flex items-center justify-center transition-all cursor-pointer shadow-xs flex-shrink-0"
            title="Explore all cohorts"
          >
            <ArrowRight className="w-4 h-4" />
          </button>
        )}
      </div>

      {/* Heatmap Grid & Legend Row */}
      <div className="flex flex-col lg:flex-row items-stretch gap-6 select-none">
        {/* Heatmap Grid (Scrollable on small screens) */}
        <div className="flex-1 overflow-x-auto pb-2">
          <div className="min-w-[680px]">
            {/* Column Headers: Industries */}
            <div className="grid grid-cols-9 gap-2 mb-2 text-center">
              <div className="text-xs font-mono text-slate-500 text-left pl-2"></div>
              {industries.map((ind) => (
                <div
                  key={ind}
                  className="text-[11px] font-medium text-slate-300 truncate px-1"
                  title={ind}
                >
                  {ind}
                </div>
              ))}
            </div>

            {/* Rows: Batches */}
            <div className="space-y-2">
              {batches.map((b) => (
                <div key={b.code} className="grid grid-cols-9 gap-2 items-center">
                  {/* Batch Label */}
                  <div className="text-xs font-mono font-bold text-slate-300 pl-2">
                    {b.label}
                  </div>

                  {/* Industry Cells */}
                  {industries.map((ind) => {
                    const cell = matrix.find(m => m.batch === b.label && m.industry === ind);
                    const count = cell?.count ?? 0;
                    const intensity = count > 0 ? cell?.intensity ?? 0 : 0;
                    const isHovered = hoveredCell?.batch === b.label && hoveredCell?.industry === ind;

                    if (count === 0) {
                      return (
                        <div
                          key={`${b.code}-${ind}`}
                          className="h-7 sm:h-8 rounded-lg border border-slate-800/40 bg-slate-950/40"
                          title={`${b.label} • ${ind}: no alumni`}
                        />
                      );
                    }

                    return (
                      <div
                        key={`${b.code}-${ind}`}
                        onMouseEnter={() => cell && setHoveredCell(cell)}
                        onMouseLeave={() => setHoveredCell(null)}
                        onClick={() => onSelectCell(b.code, ind)}
                        className={`h-7 sm:h-8 rounded-lg border transition-all cursor-pointer flex items-center justify-center ${getCellColor(
                          intensity
                        )} ${
                          isHovered 
                            ? 'scale-105 z-10 brightness-125 border-white' 
                            : 'hover:border-slate-400'
                        }`}
                        title={`${b.label} • ${ind}: ${count} alumni`}
                      >
                        <span className={`text-[11px] font-mono font-bold ${
                          intensity > 0.6 ? 'text-slate-950' : 'text-slate-200'
                        }`}>
                          {count}
                        </span>
                      </div>
                    );
                  })}
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Right Side Vertical Gradient Legend matching reference image */}
        <div className="hidden lg:flex flex-col items-center justify-between w-28 py-3 text-[10px] text-slate-400 flex-shrink-0 select-none">
          <span className="text-center leading-tight">Higher number of alumni</span>
          
          <div className="w-3.5 flex-1 my-2 rounded-full bg-gradient-to-b from-[#3B82F6] via-[#0284C7] to-[#18181B] border border-slate-700/50 shadow-inner" />

          <span className="text-center leading-tight">Lower number of alumni</span>
        </div>
      </div>

      {/* Floating Tooltip Indicator */}
      {hoveredCell && (
        <div className="mt-3 text-center text-xs text-brand-300 font-medium">
          <span className="text-white font-bold">{hoveredCell.batch}</span> • {hoveredCell.industry}:{' '}
          <span className="text-cyan-400 font-mono font-bold">{hoveredCell.count} alumni</span> •{' '}
          <span className="text-slate-400 text-[11px]">Click to filter directory →</span>
        </div>
      )}
    </div>
  );
};
