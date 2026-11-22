import React from 'react';

interface DistributionBarProps {
  percentage: number;
  className?: string;
  barColor?: string;
}

export const DistributionBar: React.FC<DistributionBarProps> = ({
  percentage,
  className = '',
  barColor = 'bg-[#3B82F6]'
}) => {
  const clamped = Math.min(100, Math.max(0, percentage));

  return (
    <div className={`w-full bg-[#0F0F11]/75 rounded-full h-3.5 sm:h-4 overflow-hidden border border-slate-800/80 relative flex items-center ${className}`}>
      <div
        className={`h-full rounded-full transition-all duration-700 ease-out shadow-xs ${barColor}`}
        style={{ width: `${clamped}%` }}
      />
    </div>
  );
};
