import React from 'react';
import { GraduationCap, Users, ArrowRight, UserCheck } from 'lucide-react';
import { BatchProfilePage } from './BatchProfilePage';
import { batchService } from '../../services/batch-service';
import { profileService } from '../../services/profile-service';
import { useLiveRecords } from '../../hooks/useLiveRecords';
import { batchProgramLabel } from '../../lib/batch-label';
import type { Batch } from '../../types/database.types';

interface BatchDirectoryViewProps {
  selectedCode?: string;
  onSelectBatch: (code: string) => void;
  onSelectProfile: (slug: string) => void;
  onSelectCompany: (slug: string) => void;
  onNavigateToClaim: () => void;
}

export const BatchDirectoryView: React.FC<BatchDirectoryViewProps> = ({
  selectedCode,
  onSelectBatch,
  onSelectProfile,
  onSelectCompany
}) => {
  useLiveRecords();
  const batches = batchService.getAllBatches();
  // Same count as the homepage: signed-up profiles plus roster names added by admins.
  const peopleCount = profileService.getDirectoryProfiles().length;
  const signedUpCount = profileService.getAllProfiles().length;
  // Group cohorts by academic program (BBA, MBA, …) so new programs show up without code changes.
  const programGroups = batches.reduce<Array<{ label: string; batches: Batch[] }>>((groups, batch) => {
    const label = batchProgramLabel(batch);
    const group = groups.find((entry) => entry.label === label);
    if (group) group.batches.push(batch);
    else groups.push({ label, batches: [batch] });
    return groups;
  }, []);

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

  return (
    <div className="w-full max-w-[1520px] mx-auto px-4 sm:px-6 lg:px-8 py-5 sm:py-7 animate-in fade-in duration-200">
      <div className="mb-6">
        <span className="text-[11px] font-mono font-bold tracking-[0.25em] text-[#3B82F6] uppercase mb-1.5 block">
          BATCHES
        </span>
        <h1 className="text-4xl sm:text-5xl font-black text-white tracking-tight mb-2">
          Batches
        </h1>
        <p className="text-base sm:text-lg text-slate-200 font-medium mb-1">
          Every cohort. One IBA network.
        </p>
        <p className="text-xs sm:text-sm text-slate-400 font-normal max-w-3xl leading-relaxed">
          Batches are cohorts in the alumni directory. A person’s studies or work are recorded on their profile, not as a label on the batch.
        </p>
      </div>

      <div className="bg-[#0F0F11]/80 border border-brand-500/20 rounded-2xl p-4 sm:p-5 mb-6 backdrop-blur-md">
        <div className="grid grid-cols-2 divide-x divide-slate-800/80">
          <div className="flex items-center gap-3.5 px-2 sm:px-4">
            <div className="w-11 h-11 rounded-full bg-brand-600/20 border border-brand-500/30 flex items-center justify-center text-[#3B82F6]">
              <GraduationCap className="w-5 h-5" />
            </div>
            <div>
              <div className="text-2xl sm:text-3xl font-extrabold text-white font-mono">{batches.length}</div>
              <div className="text-xs text-slate-400">Batches</div>
            </div>
          </div>
          <div className="flex items-center gap-3.5 px-2 sm:px-4">
            <div className="w-11 h-11 rounded-full bg-amber-600/20 border border-amber-500/30 flex items-center justify-center text-amber-400">
              <UserCheck className="w-5 h-5" />
            </div>
            <div>
              <div className="text-2xl sm:text-3xl font-extrabold text-white font-mono">{peopleCount}</div>
              <div className="text-xs text-slate-400">People listed</div>
              <div className="text-[11px] text-slate-500 mt-0.5">
                {signedUpCount} signed up · {peopleCount - signedUpCount} not signed up yet
              </div>
            </div>
          </div>
        </div>
      </div>

      {programGroups.map((group) => (
      <div key={group.label} className="bg-[#0A0A0B]/70 border border-brand-500/15 rounded-2xl p-5 sm:p-6 mb-6">
        <div className="flex items-center justify-between gap-4 mb-4">
          <div>
            <h2 className="text-base sm:text-lg font-bold text-white">{group.label} batches</h2>
            <p className="text-xs text-slate-400">Open a cohort to see the people listed in it.</p>
          </div>
          <span className="text-xs font-mono text-slate-400">{group.batches.length} batches</span>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3">
          {group.batches.map((batch) => {
            const listed = profileService.getDirectoryProfilesByBatch(batch.id);
            const count = listed.length;
            const signedUp = listed.filter((profile) => profile.is_verified !== false).length;
            const yearLabel = batch.graduation_year
              ? `Class of ${batch.graduation_year}`
              : batch.admission_year
                ? `Intake ${batch.admission_year}`
                : '';
            return (
              <button
                key={batch.id}
                type="button"
                onClick={() => onSelectBatch(batch.code)}
                className="bg-[#0F0F11]/90 border border-brand-500/20 rounded-xl p-4 text-left hover:border-brand-500/50 cursor-pointer"
              >
                <div className="flex items-center justify-between gap-2 mb-2">
                  <h3 className="font-bold text-slate-100">{batch.name}</h3>
                  {yearLabel && (
                    <span className="px-2 py-0.5 rounded-full text-[10px] font-mono text-slate-300 border border-slate-700">{yearLabel}</span>
                  )}
                </div>
                <div className="flex items-center gap-2 text-slate-300">
                  <Users className="w-3.5 h-3.5 text-brand-300" />
                  <span className="text-sm font-mono">{count}</span>
                  <span className="text-[11px] text-slate-400">{count === 1 ? 'person' : 'people'}</span>
                  {signedUp > 0 && (
                    <span className="text-[11px] text-slate-500">· {signedUp} signed up</span>
                  )}
                </div>
                {batch.description && (
                  <p className="text-[11px] text-slate-400 mt-3 line-clamp-2">{batch.description}</p>
                )}
              </button>
            );
          })}
        </div>
      </div>
      ))}

      <div className="bg-[#0F0F11]/90 border border-brand-500/20 rounded-2xl p-5 sm:p-6 flex flex-col sm:flex-row items-center justify-between gap-4">
        <div>
          <h3 className="text-base sm:text-lg font-bold text-white">Explore alumni by batch</h3>
          <p className="text-xs sm:text-sm text-slate-400 mt-0.5">
            Discover where people from each cohort are working.
          </p>
        </div>
        <button
          type="button"
          onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
          className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#157F4A] hover:bg-brand-600 text-white text-xs sm:text-sm font-semibold cursor-pointer"
        >
          <span>Back to batches</span>
          <ArrowRight className="w-4 h-4" />
        </button>
      </div>
    </div>
  );
};
