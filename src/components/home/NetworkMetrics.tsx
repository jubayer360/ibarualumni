import React, { useState, useEffect } from 'react';
import { Users, GraduationCap, Briefcase, BarChart3 } from 'lucide-react';
import { analyticsService } from '../../services/analytics-service';
import { profileService } from '../../services/profile-service';

interface NetworkMetricsProps {
  onNavigate: (tab: string, param?: string) => void;
}

export const NetworkMetrics: React.FC<NetworkMetricsProps> = ({ onNavigate }) => {
  const [, setTick] = useState(0);

  useEffect(() => {
    return profileService.subscribe(() => setTick(t => t + 1));
  }, []);

  const metrics = analyticsService.getNetworkSummaryMetrics();

  const items = [
    {
      id: 'people',
      icon: Users,
      iconColor: 'text-[#38BDF8]',
      iconBg: 'bg-blue-500/10 border-blue-500/25',
      value: `${metrics.totalAlumni}+`,
      label: 'People',
      action: () => onNavigate('directory')
    },
    {
      id: 'batches',
      icon: GraduationCap,
      iconColor: 'text-[#C084FC]',
      iconBg: 'bg-purple-500/10 border-purple-500/25',
      value: metrics.totalBatches.toString(),
      label: 'Batches',
      action: () => onNavigate('batches')
    },
    {
      id: 'organizations',
      icon: Briefcase,
      iconColor: 'text-[#2DD4BF]',
      iconBg: 'bg-teal-500/10 border-teal-500/25',
      value: `${metrics.totalOrganizations}+`,
      label: 'Organizations',
      action: () => onNavigate('companies')
    },
    {
      id: 'industries',
      icon: BarChart3,
      iconColor: 'text-[#FB923C]',
      iconBg: 'bg-amber-500/10 border-amber-500/25',
      value: `${metrics.totalIndustries}+`,
      label: 'Industries',
      action: () => onNavigate('analytics')
    }
  ];

  return (
    <div className="w-full max-w-3xl mx-auto px-4 pt-4 pb-6">
      <div className="flex flex-wrap items-center justify-center gap-6 sm:gap-10">
        {items.map((item, index) => {
          const Icon = item.icon;
          return (
            <React.Fragment key={item.id}>
              <div
                onClick={item.action}
                className="flex items-center gap-3 cursor-pointer group select-none hover:opacity-90 transition-opacity"
              >
                {/* Icon Container matching reference design */}
                <div className={`w-11 h-11 rounded-xl flex items-center justify-center border ${item.iconBg} backdrop-blur-md transition-transform group-hover:scale-105`}>
                  <Icon className={`w-5 h-5 ${item.iconColor} stroke-[2]`} />
                </div>

                {/* Values & Label */}
                <div className="text-left">
                  <div className="text-xl sm:text-2xl font-extrabold text-white tracking-tight font-mono leading-none">
                    {item.value}
                  </div>
                  <div className="text-xs text-slate-400 font-medium mt-1">
                    {item.label}
                  </div>
                </div>
              </div>

              {/* Subtle vertical divider between metric items */}
              {index < items.length - 1 && (
                <div className="hidden sm:block h-8 w-px bg-slate-800/80" />
              )}
            </React.Fragment>
          );
        })}
      </div>
    </div>
  );
};
