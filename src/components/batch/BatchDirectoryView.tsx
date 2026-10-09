import React, { useState } from 'react';
import { 
  GraduationCap, 
  BookOpen, 
  Users, 
  ArrowRight, 
  Sparkles,
  Layers,
  UserCheck
} from 'lucide-react';
import { BatchProfilePage } from './BatchProfilePage';

interface BatchDirectoryViewProps {
  selectedCode?: string;
  onSelectBatch: (code: string) => void;
  onSelectProfile: (slug: string) => void;
  onSelectCompany: (slug: string) => void;
  onNavigateToClaim: () => void;
}

interface BatchCardItem {
  id: string;
  code: string;
  name: string;
  pill: string;
  pillType: 'graduated' | 'current';
  count: number;
  countLabel: 'Alumni' | 'Students';
  description: string;
}

const GRADUATED_BATCHES: BatchCardItem[] = [
  {
    id: 'batch-bb1',
    code: 'bb1',
    name: 'BBA 01',
    pill: 'Class of 2020',
    pillType: 'graduated',
    count: 42,
    countLabel: 'Alumni',
    description: 'The pioneering undergraduate batch of IBA, University of Rajshahi.'
  },
  {
    id: 'batch-bb2',
    code: 'bb2',
    name: 'BBA 02',
    pill: 'Class of 2021',
    pillType: 'graduated',
    count: 45,
    countLabel: 'Alumni',
    description: 'Second undergraduate batch of IBA RU.'
  },
  {
    id: 'batch-bb3',
    code: 'bb3',
    name: 'BBA 03',
    pill: 'Class of 2022',
    pillType: 'graduated',
    count: 52,
    countLabel: 'Alumni',
    description: 'Third undergraduate batch of IBA RU.'
  },
  {
    id: 'batch-bb4',
    code: 'bb4',
    name: 'BBA 04',
    pill: 'Class of 2023',
    pillType: 'graduated',
    count: 48,
    countLabel: 'Alumni',
    description: 'Fourth undergraduate batch of IBA RU.'
  },
  {
    id: 'batch-bb5',
    code: 'bb5',
    name: 'BBA 05',
    pill: 'Class of 2024',
    pillType: 'graduated',
    count: 41,
    countLabel: 'Alumni',
    description: 'Fifth undergraduate batch of IBA RU.'
  },
  {
    id: 'batch-bb6',
    code: 'bb6',
    name: 'BBA 06',
    pill: 'Class of 2025',
    pillType: 'graduated',
    count: 38,
    countLabel: 'Alumni',
    description: 'Sixth undergraduate batch of IBA RU (Graduated). Source of the initial data.'
  }
];

const CURRENT_BATCHES: BatchCardItem[] = [
  {
    id: 'batch-bb7',
    code: 'bb7',
    name: 'BBA 07',
    pill: 'Intake 2022',
    pillType: 'current',
    count: 60,
    countLabel: 'Students',
    description: 'Current 4th-year student batch at IBA RU.'
  },
  {
    id: 'batch-bb8',
    code: 'bb8',
    name: 'BBA 08',
    pill: 'Intake 2023',
    pillType: 'current',
    count: 58,
    countLabel: 'Students',
    description: 'Current 3rd-year student batch at IBA RU.'
  },
  {
    id: 'batch-bb9',
    code: 'bb9',
    name: 'BBA 09',
    pill: 'Intake 2024',
    pillType: 'current',
    count: 53,
    countLabel: 'Students',
    description: 'Current 2nd-year student batch at IBA RU.'
  },
  {
    id: 'batch-bb10',
    code: 'bb10',
    name: 'BBA 10',
    pill: 'Intake 2025',
    pillType: 'current',
    count: 49,
    countLabel: 'Students',
    description: 'Current 1st-year student batch at IBA RU.'
  },
  {
    id: 'batch-bb11',
    code: 'bb11',
    name: 'BBA 11',
    pill: 'Intake 2026',
    pillType: 'current',
    count: 46,
    countLabel: 'Students',
    description: 'Incoming freshmen student batch at IBA RU.'
  }
];

export const BatchDirectoryView: React.FC<BatchDirectoryViewProps> = ({
  selectedCode,
  onSelectBatch,
  onSelectProfile,
  onSelectCompany
}) => {
  // Navigation tabs state: 'all' displays both sections, or focus on 'graduated' / 'current'
  const [activeTab, setActiveTab] = useState<'all' | 'graduated' | 'current'>('all');

  // If a specific batch code is requested, render the dedicated Batch Profile/Analytics page
  if (selectedCode) {
    return (
      <BatchProfilePage
        batchCode={selectedCode}
        onBack={() => onSelectBatch('')}
        onSelectCompany={onSelectCompany}
        onSelectProfile={onSelectProfile}
      />
    );
  }

  const showGraduated = activeTab === 'all' || activeTab === 'graduated';
  const showCurrent = activeTab === 'all' || activeTab === 'current';

  return (
    <div className="w-full max-w-[1520px] mx-auto px-4 sm:px-6 lg:px-8 py-5 sm:py-7 animate-in fade-in duration-200">
      {/* 1. Hero Section */}
      <div className="mb-6">
        <span className="text-[11px] font-mono font-bold tracking-[0.25em] text-[#38BDF8] uppercase mb-1.5 block">
          BATCHES
        </span>
        <h1 className="text-4xl sm:text-5xl font-black text-white tracking-tight mb-2">
          BBA Batches
        </h1>
        <p className="text-base sm:text-lg text-slate-200 font-medium mb-1">
          Every cohort. One IBA network.
        </p>
        <p className="text-xs sm:text-sm text-slate-400 font-normal max-w-3xl leading-relaxed">
          Explore institutional cohorts from foundational graduates to current undergraduate students.
        </p>
      </div>

      {/* 2. Stats Strip: 4 metrics in a unified compact horizontal bar */}
      <div className="bg-[#070D1F]/80 border border-blue-500/20 rounded-2xl p-4 sm:p-5 mb-6 backdrop-blur-md shadow-[0_8px_32px_-10px_rgba(0,0,0,0.6)]">
        <div className="grid grid-cols-2 md:grid-cols-4 divide-y md:divide-y-0 md:divide-x divide-slate-800/80 gap-3 md:gap-0">
          {/* Stat 1: Total Batches */}
          <div className="flex items-center gap-3.5 px-2 sm:px-4 py-1.5 md:py-0">
            <div className="w-11 h-11 rounded-full bg-blue-600/20 border border-blue-500/30 flex items-center justify-center text-[#38BDF8] flex-shrink-0 shadow-inner">
              <GraduationCap className="w-5 h-5 stroke-[2]" />
            </div>
            <div>
              <div className="text-2xl sm:text-3xl font-extrabold text-white tracking-tight font-mono">
                11
              </div>
              <div className="text-xs text-slate-400 font-medium">
                Total Batches
              </div>
            </div>
          </div>

          {/* Stat 2: Graduated Batches */}
          <div className="flex items-center gap-3.5 px-2 sm:px-4 py-1.5 md:py-0">
            <div className="w-11 h-11 rounded-full bg-emerald-600/20 border border-emerald-500/30 flex items-center justify-center text-emerald-400 flex-shrink-0 shadow-inner">
              <GraduationCap className="w-5 h-5 stroke-[2]" />
            </div>
            <div>
              <div className="text-2xl sm:text-3xl font-extrabold text-white tracking-tight font-mono">
                6
              </div>
              <div className="text-xs text-slate-400 font-medium">
                Graduated Batches
              </div>
            </div>
          </div>

          {/* Stat 3: Current Batches */}
          <div className="flex items-center gap-3.5 px-2 sm:px-4 py-1.5 md:py-0">
            <div className="w-11 h-11 rounded-full bg-purple-600/20 border border-purple-500/30 flex items-center justify-center text-purple-400 flex-shrink-0 shadow-inner">
              <Users className="w-5 h-5 stroke-[2]" />
            </div>
            <div>
              <div className="text-2xl sm:text-3xl font-extrabold text-white tracking-tight font-mono">
                5
              </div>
              <div className="text-xs text-slate-400 font-medium">
                Current Batches
              </div>
            </div>
          </div>

          {/* Stat 4: Total People */}
          <div className="flex items-center gap-3.5 px-2 sm:px-4 py-1.5 md:py-0">
            <div className="w-11 h-11 rounded-full bg-amber-600/20 border border-amber-500/30 flex items-center justify-center text-amber-400 flex-shrink-0 shadow-inner">
              <UserCheck className="w-5 h-5 stroke-[2]" />
            </div>
            <div>
              <div className="text-2xl sm:text-3xl font-extrabold text-white tracking-tight font-mono">
                250+
              </div>
              <div className="text-xs text-slate-400 font-medium">
                Total People
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* 3. Batch Navigation Segmented Tabs */}
      <div className="flex flex-wrap items-center gap-3 mb-6">
        {/* Tab 1: Graduated Alumni Batches */}
        <button
          onClick={() => setActiveTab(activeTab === 'graduated' ? 'all' : 'graduated')}
          className={`inline-flex items-center gap-2.5 px-4 sm:px-5 py-2.5 rounded-xl text-xs sm:text-sm font-semibold transition-all cursor-pointer ${
            activeTab === 'graduated' || activeTab === 'all'
              ? 'bg-blue-600/20 text-white border border-blue-500/40 border-b-2 border-b-[#38BDF8] shadow-[0_0_15px_rgba(56,189,248,0.25)]'
              : 'bg-slate-900/60 text-slate-400 hover:text-white border border-slate-800 hover:border-slate-700'
          }`}
        >
          <Users className="w-4 h-4 text-[#38BDF8]" />
          <span>Graduated Alumni Batches (BBA 01 – BBA 06)</span>
        </button>

        {/* Tab 2: Current Undergraduate Batches */}
        <button
          onClick={() => setActiveTab(activeTab === 'current' ? 'all' : 'current')}
          className={`inline-flex items-center gap-2.5 px-4 sm:px-5 py-2.5 rounded-xl text-xs sm:text-sm font-semibold transition-all cursor-pointer ${
            activeTab === 'current'
              ? 'bg-blue-600/20 text-white border border-blue-500/40 border-b-2 border-b-[#38BDF8] shadow-[0_0_15px_rgba(56,189,248,0.25)]'
              : 'bg-slate-900/60 text-slate-400 hover:text-white border border-slate-800 hover:border-slate-700'
          }`}
        >
          <BookOpen className="w-4 h-4 text-purple-400" />
          <span>Current Undergraduate Batches (BBA 07 – BBA 11)</span>
        </button>
      </div>

      {/* 4. Graduated Alumni Batches Section (BBA 01 – BBA 06) */}
      {showGraduated && (
        <div className="bg-[#050A18]/70 border border-blue-500/15 rounded-2xl p-5 sm:p-6 mb-6 backdrop-blur-md shadow-[0_8px_32px_-12px_rgba(0,0,0,0.7)]">
          {/* Section Header */}
          <div className="flex items-center justify-between gap-4 mb-4">
            <div className="flex items-center gap-3">
              <div className="w-7 h-7 rounded-lg bg-blue-500/15 border border-blue-500/30 flex items-center justify-center text-blue-400 flex-shrink-0">
                <GraduationCap className="w-4 h-4" />
              </div>
              <div>
                <h2 className="text-base sm:text-lg font-bold text-white tracking-tight leading-snug">
                  Graduated Alumni Batches
                </h2>
                <p className="text-xs text-slate-400">
                  Alumni cohorts who have completed their BBA at IBA RU.
                </p>
              </div>
            </div>
            <span className="text-xs font-mono text-slate-400">
              6 batches
            </span>
          </div>

          {/* 6 Compact Cards in a Single Horizontal Row on Desktop */}
          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-3 sm:gap-3.5">
            {GRADUATED_BATCHES.map((batch) => (
              <div
                key={batch.id}
                onClick={() => onSelectBatch(batch.code)}
                className="bg-[#070D1F]/90 border border-blue-500/20 rounded-xl p-3.5 sm:p-4 hover:border-blue-500/50 hover:bg-[#0B1528] transition-all cursor-pointer group flex flex-col justify-between shadow-xs"
              >
                <div>
                  {/* Top: Name + Pill */}
                  <div className="flex items-center justify-between gap-1.5 mb-2.5">
                    <h3 className="font-bold text-slate-100 text-sm sm:text-base group-hover:text-blue-300 transition-colors">
                      {batch.name}
                    </h3>
                    <span className="px-2 py-0.5 rounded-full text-[10px] font-mono font-medium bg-emerald-500/15 text-emerald-400 border border-emerald-500/30 whitespace-nowrap">
                      {batch.pill}
                    </span>
                  </div>

                  {/* Middle: Count & Icon + Circular Arrow */}
                  <div className="flex items-center justify-between gap-2 my-2">
                    <div className="flex items-center gap-2">
                      <div className="w-7 h-7 rounded-full bg-blue-500/15 border border-blue-500/25 flex items-center justify-center text-[#38BDF8] flex-shrink-0">
                        <Users className="w-3.5 h-3.5" />
                      </div>
                      <div>
                        <div className="text-base font-bold text-white font-mono leading-none">
                          {batch.count}
                        </div>
                        <div className="text-[10px] text-slate-400 font-sans leading-none mt-0.5">
                          {batch.countLabel}
                        </div>
                      </div>
                    </div>

                    <div className="w-7 h-7 rounded-full bg-slate-800/80 border border-slate-700/80 group-hover:bg-blue-600 group-hover:border-blue-500 text-slate-400 group-hover:text-white flex items-center justify-center transition-all shadow-xs flex-shrink-0">
                      <ArrowRight className="w-3.5 h-3.5 group-hover:translate-x-0.5 transition-transform" />
                    </div>
                  </div>
                </div>

                {/* Bottom: Description */}
                <p className="text-[11px] text-slate-400 leading-snug line-clamp-3 mt-3 pt-2.5 border-t border-slate-800/60">
                  {batch.description}
                </p>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* 5. Current Undergraduate Batches Section (BBA 07 – BBA 11) */}
      {showCurrent && (
        <div className="bg-[#050A18]/70 border border-blue-500/15 rounded-2xl p-5 sm:p-6 mb-6 backdrop-blur-md shadow-[0_8px_32px_-12px_rgba(0,0,0,0.7)]">
          {/* Section Header */}
          <div className="flex items-center justify-between gap-4 mb-4">
            <div className="flex items-center gap-3">
              <div className="w-7 h-7 rounded-lg bg-blue-500/15 border border-blue-500/30 flex items-center justify-center text-blue-400 flex-shrink-0">
                <BookOpen className="w-4 h-4" />
              </div>
              <div>
                <h2 className="text-base sm:text-lg font-bold text-white tracking-tight leading-snug">
                  Current Undergraduate Batches
                </h2>
                <p className="text-xs text-slate-400">
                  Cohorts currently studying at IBA RU.
                </p>
              </div>
            </div>
            <span className="text-xs font-mono text-slate-400">
              5 batches
            </span>
          </div>

          {/* 5 Compact Cards in a Single Horizontal Row on Desktop */}
          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-3 sm:gap-3.5">
            {CURRENT_BATCHES.map((batch) => (
              <div
                key={batch.id}
                onClick={() => onSelectBatch(batch.code)}
                className="bg-[#070D1F]/90 border border-blue-500/20 rounded-xl p-3.5 sm:p-4 hover:border-blue-500/50 hover:bg-[#0B1528] transition-all cursor-pointer group flex flex-col justify-between shadow-xs"
              >
                <div>
                  {/* Top: Name + Pill */}
                  <div className="flex items-center justify-between gap-1.5 mb-2.5">
                    <h3 className="font-bold text-slate-100 text-sm sm:text-base group-hover:text-blue-300 transition-colors">
                      {batch.name}
                    </h3>
                    <span className="px-2 py-0.5 rounded-full text-[10px] font-mono font-medium bg-blue-500/15 text-blue-400 border border-blue-500/30 whitespace-nowrap">
                      {batch.pill}
                    </span>
                  </div>

                  {/* Middle: Count & Icon + Circular Arrow */}
                  <div className="flex items-center justify-between gap-2 my-2">
                    <div className="flex items-center gap-2">
                      <div className="w-7 h-7 rounded-full bg-purple-500/15 border border-purple-500/25 flex items-center justify-center text-purple-400 flex-shrink-0">
                        <Users className="w-3.5 h-3.5" />
                      </div>
                      <div>
                        <div className="text-base font-bold text-white font-mono leading-none">
                          {batch.count}
                        </div>
                        <div className="text-[10px] text-slate-400 font-sans leading-none mt-0.5">
                          {batch.countLabel}
                        </div>
                      </div>
                    </div>

                    <div className="w-7 h-7 rounded-full bg-slate-800/80 border border-slate-700/80 group-hover:bg-blue-600 group-hover:border-blue-500 text-slate-400 group-hover:text-white flex items-center justify-center transition-all shadow-xs flex-shrink-0">
                      <ArrowRight className="w-3.5 h-3.5 group-hover:translate-x-0.5 transition-transform" />
                    </div>
                  </div>
                </div>

                {/* Bottom: Description */}
                <p className="text-[11px] text-slate-400 leading-snug line-clamp-3 mt-3 pt-2.5 border-t border-slate-800/60">
                  {batch.description}
                </p>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* 6. Bottom CTA Strip */}
      <div className="bg-[#070D1F]/90 border border-blue-500/20 rounded-2xl p-5 sm:p-6 flex flex-col sm:flex-row items-center justify-between gap-4 backdrop-blur-md shadow-[0_8px_32px_-10px_rgba(0,0,0,0.6)]">
        <div className="flex items-center gap-4 text-center sm:text-left">
          <div className="w-12 h-12 rounded-full bg-blue-600/20 border border-blue-500/30 flex items-center justify-center text-[#38BDF8] flex-shrink-0 shadow-inner">
            <Users className="w-6 h-6 stroke-[2]" />
          </div>
          <div>
            <h3 className="text-base sm:text-lg font-bold text-white">
              Explore alumni by batch
            </h3>
            <p className="text-xs sm:text-sm text-slate-400 mt-0.5">
              Discover where IBA graduates from each cohort are working and what they’re doing.
            </p>
          </div>
        </div>

        <button
          onClick={() => {
            setActiveTab('all');
            window.scrollTo({ top: 0, behavior: 'smooth' });
          }}
          className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#0066FF] hover:bg-blue-600 text-white text-xs sm:text-sm font-semibold shadow-md shadow-blue-950/50 hover:shadow-blue-500/25 transition-all cursor-pointer flex-shrink-0"
        >
          <span>View all batches</span>
          <ArrowRight className="w-4 h-4" />
        </button>
      </div>
    </div>
  );
};
