import React from 'react';
import { History, Shield, CheckCircle, Clock } from 'lucide-react';
import { auditService } from '../../services/audit-service';

export const AdminActivitiesView: React.FC = () => {
  const logs = auditService.getLogs();

  return (
    <div className="bg-[#070D1F]/90 border border-blue-500/20 rounded-2xl p-6 backdrop-blur-md shadow-lg animate-in fade-in duration-200">
      <div className="mb-6">
        <h2 className="text-xl font-bold text-white tracking-tight">
          Audit Trail & Activity Log
        </h2>
        <p className="text-xs text-slate-400 mt-0.5">
          Traceable review decisions, profile approvals, and governance changes ({logs.length} logged actions)
        </p>
      </div>

      <div className="overflow-x-auto">
        <table className="w-full text-left border-collapse">
          <thead>
            <tr className="border-b border-slate-800 text-[11px] font-mono uppercase tracking-wider text-slate-400">
              <th className="py-3 px-3">Timestamp</th>
              <th className="py-3 px-3">Actor</th>
              <th className="py-3 px-3">Action</th>
              <th className="py-3 px-3">Entity Type</th>
              <th className="py-3 px-3">Details / Changes</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-800/60 text-xs">
            {logs.map((l) => (
              <tr key={l.id} className="hover:bg-slate-900/40 transition-colors">
                <td className="py-3 px-3 text-slate-400 font-mono text-[11px]">
                  {new Date(l.created_at).toLocaleString()}
                </td>
                <td className="py-3 px-3 font-semibold text-white">
                  {l.actor_name}
                </td>
                <td className="py-3 px-3">
                  <span className={`inline-flex items-center px-2 py-0.5 rounded text-[10px] font-mono font-bold ${
                    l.action.includes('APPROVED')
                      ? 'bg-emerald-500/15 text-emerald-300 border border-emerald-500/30'
                      : l.action.includes('REJECTED')
                      ? 'bg-red-500/15 text-red-300 border border-red-500/30'
                      : 'bg-blue-500/15 text-blue-300 border border-blue-500/30'
                  }`}>
                    {l.action}
                  </span>
                </td>
                <td className="py-3 px-3 text-slate-300 font-mono text-[11px]">
                  {l.entity_type}
                </td>
                <td className="py-3 px-3 text-slate-400 max-w-xs truncate">
                  {l.new_data ? JSON.stringify(l.new_data) : 'N/A'}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
};
