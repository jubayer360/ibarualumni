import React from 'react';
import { Users, GraduationCap, Briefcase, BarChart3 } from 'lucide-react';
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
      icon: Users,
      iconColor: 'text-[#38BDF8]',
      iconBg: 'bg-blue-500/10 border-blue-500/25',
      value: metrics.totalAlumni.toLocaleString('en-US'),
      label: 'People',
      tab: 'directory' as const
    },
    {
      id: 'batches',
      icon: GraduationCap,
      iconColor: 'text-[#C084FC]',
      iconBg: 'bg-purple-500/10 border-purple-500/25',
      value: metrics.totalBatches.toString(),
      label: 'Batches',
      tab: 'batches' as const
    },
    {
      id: 'organizations',
      icon: Briefcase,
      iconColor: 'text-[#2DD4BF]',
      iconBg: 'bg-teal-500/10 border-teal-500/25',
      value: metrics.totalOrganizations.toLocaleString('en-US'),
      label: 'Organizations',
      tab: 'companies' as const
    },
    {
      id: 'industries',
      icon: BarChart3,
      iconColor: 'text-[#FB923C]',
      iconBg: 'bg-amber-500/10 border-amber-500/25',
      value: metrics.totalIndustries.toLocaleString('en-US'),
      label: 'Industries',
      tab: 'analytics' as const
    }
  ];

  return (
    <div className="w-full max-w-3xl mx-auto px-4 pt-7 sm:pt-8 pb-2">
      {/* One glass panel: a 2 × 2 grid on phones, a single row from sm up. */}
      <div className="grid grid-cols-2 sm:grid-cols-4 overflow-hidden rounded-2xl border border-slate-800/80 bg-[#070D1F]/60 backdrop-blur-md shadow-[0_8px_32px_-12px_rgba(0,0,0,0.6)] divide-slate-800/80 [&>*:nth-child(odd)]:border-r [&>*:nth-child(-n+2)]:border-b sm:[&>*]:border-b-0 sm:[&>*]:border-r sm:[&>*:last-child]:border-r-0 [&>*]:border-slate-800/80">
        {items.map((item) => {
          const Icon = item.icon;
          return (
            <a
              key={item.id}
              {...linkProps(item.tab, onNavigate)}
              className="group flex items-center gap-3 px-3.5 py-3.5 sm:px-5 sm:py-4 transition-colors hover:bg-white/[0.03]"
            >
              <div className={`flex h-10 w-10 flex-shrink-0 items-center justify-center rounded-xl border ${item.iconBg} transition-transform group-hover:scale-105`}>
                <Icon className={`h-[18px] w-[18px] ${item.iconColor} stroke-[2]`} />
              </div>
              <div className="min-w-0">
                <div className="text-xl sm:text-2xl font-extrabold leading-none tracking-tight text-white tabular-nums">
                  {item.value}
                </div>
                <div className="mt-1 text-xs font-medium text-slate-400">{item.label}</div>
              </div>
            </a>
          );
        })}
      </div>
    </div>
  );
};
