import React, { useEffect, useRef, useState } from 'react';
import { analyticsService } from '../../services/analytics-service';
import { useLiveRecords } from '../../hooks/useLiveRecords';
import { linkProps } from '../../lib/router';

// Counts up from the number on screen to the target (0 on first load), easing
// out so it settles gently. Live data updates count from the old value.
const CountUp: React.FC<{ value: number; delay?: number; duration?: number }> = ({ value, delay = 0, duration = 1400 }) => {
  const [shown, setShown] = useState(0);
  const shownRef = useRef(0);

  useEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      shownRef.current = value;
      setShown(value);
      return;
    }
    const from = shownRef.current;
    if (from === value) return;
    let frame = 0;
    let start = 0;
    const tick = (now: number) => {
      if (!start) start = now + delay;
      const t = Math.min(1, Math.max(0, (now - start) / duration));
      const eased = 1 - Math.pow(1 - t, 3);
      const next = Math.round(from + (value - from) * eased);
      shownRef.current = next;
      setShown(next);
      if (t < 1) frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [value, delay, duration]);

  return (
    <>
      <span aria-hidden="true">{shown.toLocaleString('en-US')}</span>
      <span className="sr-only">{value.toLocaleString('en-US')}</span>
    </>
  );
};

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
      value: metrics.totalAlumni,
      label: 'People',
      tab: 'directory' as const
    },
    {
      id: 'batches',
      valueColor: 'text-[#5b9cf8]',
      value: metrics.totalBatches,
      label: 'Batches',
      tab: 'batches' as const
    },
    {
      id: 'organizations',
      valueColor: 'text-brand-400',
      value: metrics.totalOrganizations,
      label: 'Organizations',
      tab: 'companies' as const
    },
    {
      id: 'industries',
      valueColor: 'text-[#5b9cf8]',
      value: metrics.totalIndustries,
      label: 'Industries',
      tab: 'analytics' as const
    }
  ];

  return (
    <div className="w-full max-w-4xl mx-auto px-4 pt-8 sm:pt-10 pb-2">
      {/* Stat tiles: a 2 × 2 grid on phones, a single row from sm up. */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 sm:gap-4">
        {items.map((item, index) => (
          <a
            key={item.id}
            {...linkProps(item.tab, onNavigate)}
            className="surface-card surface-card--interactive group flex flex-col items-center justify-center overflow-hidden px-3 py-5 sm:py-6 text-center"
          >
            <span aria-hidden="true" className="pointer-events-none absolute inset-x-6 top-0 h-px bg-gradient-to-r from-transparent via-brand-400/70 to-transparent group-hover:via-[#5b9cf8]/80 transition-colors" />
            <div className={`font-display text-3xl sm:text-4xl font-black leading-none tabular-nums ${item.valueColor}`}>
              <CountUp value={item.value} delay={index * 90} />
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
