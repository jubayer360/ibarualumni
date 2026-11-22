import React from 'react';
import { analyticsService } from '../../services/analytics-service';
import { useLiveRecords } from '../../hooks/useLiveRecords';
import { linkProps } from '../../lib/router';

interface NetworkMetricsProps {
  onNavigate: (tab: string, param?: string) => void;
}

export const NetworkMetrics: React.FC<NetworkMetricsProps> = ({ onNavigate }) => {
  useLiveRecords();

  const metrics = analyticsService.getNetworkSummaryMetrics();

  const items = [
    {
      id: 'people',
      valueColor: 'text-brand-400',
      value: metrics.totalAlumni.toLocaleString('en-US'),
      label: 'People',
      tab: 'directory' as const
    },
    {
      id: 'batches',
      valueColor: 'text-[#5b9cf8]',
      value: metrics.totalBatches.toString(),
      label: 'Batches',
      tab: 'batches' as const
    },
    {
      id: 'organizations',
      valueColor: 'text-brand-400',
      value: metrics.totalOrganizations.toLocaleString('en-US'),
      label: 'Organizations',
      tab: 'companies' as const
    },
    {
      id: 'industries',
      valueColor: 'text-[#5b9cf8]',
      value: metrics.totalIndustries.toLocaleString('en-US'),
      label: 'Industries',
      tab: 'analytics' as const
    }
  ];

  return (
    <div className="w-full max-w-4xl mx-auto px-4 pt-8 sm:pt-10 pb-2">
      {/* Stat tiles: a 2 × 2 grid on phones, a single row from sm up. */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 sm:gap-4">
        {items.map((item) => (
          <a
            key={item.id}
            {...linkProps(item.tab, onNavigate)}
            className="surface-card surface-card--interactive group flex flex-col items-center justify-center overflow-hidden px-3 py-5 sm:py-6 text-center"
          >
            <span aria-hidden="true" className="pointer-events-none absolute inset-x-6 top-0 h-px bg-gradient-to-r from-transparent via-brand-400/70 to-transparent group-hover:via-[#5b9cf8]/80 transition-colors" />
            <div className={`font-display text-3xl sm:text-4xl font-black leading-none tabular-nums ${item.valueColor}`}>
              {item.value}
            </div>
            <div className="mt-2.5 text-[11px] font-semibold uppercase tracking-[0.16em] text-slate-400 group-hover:text-slate-200 transition-colors">
              {item.label}
            </div>
          </a>
        ))}
      </div>
    </div>
  );
};
