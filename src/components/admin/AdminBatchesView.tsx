import React from 'react';
import { GraduationCap, Users } from 'lucide-react';
import { batchService } from '../../services/batch-service';
import { profileService } from '../../services/profile-service';

export const AdminBatchesView: React.FC = () => {
  const batches = batchService.getAllBatches();

  return (
    <div className="bg-[#070D1F]/90 border border-blue-500/20 rounded-2xl p-6 backdrop-blur-md shadow-lg animate-in fade-in duration-200">
      <div className="mb-6">
        <h2 className="text-xl font-bold text-white tracking-tight">
          Batch & Cohort Governance
        </h2>
        <p className="text-xs text-slate-400 mt-0.5">
          Undergraduate cohorts from foundational to current batches (11 total cohorts)
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {batches.map((b) => {
          const members = profileService.getFullRecordsByBatch(b.id);

          return (
            <div
              key={b.id}
              className="bg-[#091124] border border-slate-800 rounded-xl p-4 flex flex-col justify-between"
            >
              <div>
                <div className="flex items-center justify-between mb-2">
                  <span className="text-base font-bold text-white">{b.name}</span>
                  <span className={`px-2 py-0.5 rounded-full text-[10px] font-semibold uppercase ${
                    b.status === 'graduated'
                      ? 'bg-blue-500/15 text-blue-300 border border-blue-500/30'
                      : 'bg-purple-500/15 text-purple-300 border border-purple-500/30'
                  }`}>
                    {b.status}
                  </span>
                </div>
                <p className="text-xs text-slate-400 line-clamp-2 mb-3">
                  {b.description}
                </p>
              </div>

              <div className="pt-3 border-t border-slate-800/80 flex items-center justify-between text-xs">
                <span className="text-slate-400 font-mono">
                  {b.graduation_year ? `Class of ${b.graduation_year}` : `Intake ${b.admission_year}`}
                </span>
                <span className="text-blue-400 font-semibold font-mono">
                  {members.length} members
                </span>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};
