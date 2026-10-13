import React from 'react';
import { ArrowRight, CheckCircle2, AlertCircle } from 'lucide-react';
import { ProfileUpdateRecord } from '../../services/profile-update-service';

interface PendingUpdatesTableProps {
  updates: ProfileUpdateRecord[];
  selectedUpdateId?: string;
  onSelectUpdate: (update: ProfileUpdateRecord) => void;
  onViewAll?: () => void;
}

export const PendingUpdatesTable: React.FC<PendingUpdatesTableProps> = ({
  updates,
  selectedUpdateId,
  onSelectUpdate,
  onViewAll
}) => {
  return (
    <div className="bg-[#070D1F]/90 border border-blue-500/20 rounded-2xl p-5 sm:p-6 mb-7 backdrop-blur-md shadow-[0_8px_32px_-10px_rgba(0,0,0,0.6)]">
      {/* Header */}
      <div className="flex items-center justify-between gap-4 mb-5">
        <div>
          <h2 className="text-lg sm:text-xl font-bold text-white tracking-tight">
            Pending Updates
          </h2>
          <p className="text-xs text-slate-400 mt-0.5">
            Recent profile updates awaiting review.
          </p>
        </div>

        {onViewAll && (
          <button
            onClick={onViewAll}
            className="text-xs font-semibold text-blue-400 hover:text-blue-300 flex items-center gap-1 transition-colors cursor-pointer group"
          >
            <span>View all</span>
            <ArrowRight className="w-3.5 h-3.5 group-hover:translate-x-0.5 transition-transform" />
          </button>
        )}
      </div>

      {/* Table Container */}
      <div className="overflow-x-auto">
        <table className="w-full text-left border-collapse">
          <thead>
            <tr className="border-b border-slate-800 text-[11px] font-mono uppercase tracking-wider text-slate-400">
              <th className="py-3 px-3">Person</th>
              <th className="py-3 px-3">Batch</th>
              <th className="py-3 px-3">Update</th>
              <th className="py-3 px-3">Submitted</th>
              <th className="py-3 px-3">Status</th>
              <th className="py-3 px-3 text-right">Action</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-800/60 text-xs">
            {updates.length === 0 ? (
              <tr>
                <td colSpan={6} className="py-8 text-center text-slate-400 text-xs">
                  No pending profile updates at this time.
                </td>
              </tr>
            ) : (
              updates.map((item) => {
                const isSelected = selectedUpdateId === item.id;

                return (
                  <tr
                    key={item.id}
                    className={`transition-colors ${
                      isSelected 
                        ? 'bg-blue-600/10' 
                        : 'hover:bg-slate-900/40'
                    }`}
                  >
                    {/* Person */}
                    <td className="py-3 px-3">
                      <div className="flex items-center gap-3">
                        {item.person_avatar ? (
                          <img
                            src={item.person_avatar}
                            alt={item.person_name}
                            className="w-8 h-8 rounded-full object-cover border border-slate-700 flex-shrink-0"
                          />
                        ) : (
                          <span className="w-8 h-8 rounded-full bg-slate-800 border border-slate-700 text-slate-200 text-xs font-bold flex items-center justify-center flex-shrink-0">
                            {item.person_name.charAt(0) || '?'}
                          </span>
                        )}
                        <span className="font-semibold text-white">
                          {item.person_name}
                        </span>
                      </div>
                    </td>

                    {/* Batch */}
                    <td className="py-3 px-3 text-slate-300 font-mono">
                      {item.person_batch}
                    </td>

                    {/* Update Type */}
                    <td className="py-3 px-3 text-slate-300 font-medium">
                      {item.update_type}
                    </td>

                    {/* Submitted Date */}
                    <td className="py-3 px-3 text-slate-400 font-mono text-[11px]">
                      {item.display_date}
                    </td>

                    {/* Status Pill */}
                    <td className="py-3 px-3">
                      <span className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-semibold ${
                        item.status === 'pending'
                          ? 'bg-amber-500/15 text-amber-300 border border-amber-500/30'
                          : item.status === 'approved'
                          ? 'bg-emerald-500/15 text-emerald-300 border border-emerald-500/30'
                          : 'bg-red-500/15 text-red-300 border border-red-500/30'
                      }`}>
                        <span className={`w-1.5 h-1.5 rounded-full ${
                          item.status === 'pending'
                            ? 'bg-amber-400'
                            : item.status === 'approved'
                            ? 'bg-emerald-400'
                            : 'bg-red-400'
                        }`} />
                        <span className="capitalize">{item.status}</span>
                      </span>
                    </td>

                    {/* Action Button */}
                    <td className="py-3 px-3 text-right">
                      <button
                        onClick={() => onSelectUpdate(item)}
                        className={`px-3 py-1.5 rounded-xl font-semibold text-xs transition-all cursor-pointer ${
                          isSelected
                            ? 'bg-white text-slate-900 shadow-sm'
                            : 'bg-[#0066FF] hover:bg-[#0055DD] text-white shadow-xs'
                        }`}
                      >
                        Review
                      </button>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
};
