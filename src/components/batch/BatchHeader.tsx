import React from 'react';
import { ArrowLeft } from 'lucide-react';

interface BatchHeaderProps {
  batchName: string;
  description: string;
  onBack: () => void;
}

export const BatchHeader: React.FC<BatchHeaderProps> = ({
  batchName,
  description,
  onBack
}) => {
  return (
    <div className="mb-6 sm:mb-8">
      {/* Back to batches navigation */}
      <button
        onClick={onBack}
        className="inline-flex items-center gap-2 text-xs sm:text-sm font-medium text-slate-400 hover:text-white transition-colors cursor-pointer group mb-4"
      >
        <ArrowLeft className="w-4 h-4 group-hover:-translate-x-1 transition-transform" />
        <span>Back to batches</span>
      </button>

      {/* Large Batch Title */}
      <h1 className="text-4xl sm:text-5xl font-extrabold text-white tracking-tight mb-2.5">
        {batchName}
      </h1>

      {/* Dynamic Description */}
      <p className="text-sm sm:text-base text-slate-300 leading-relaxed max-w-2xl">
        {description}
      </p>
    </div>
  );
};
