import React from 'react';
import { auditService } from '../../services/audit-service';
import { Shield, Clock, Hash } from 'lucide-react';

export const AuditLogsViewer: React.FC = () => {
  const logs = auditService.getLogs();

  return (
    <div className="space-y-4">
      <div>
        <h2 className="text-base font-bold text-white tracking-tight">
          System & Administrative Audit Logs
        </h2>
        <p className="text-xs text-slate-400">
          Immutable audit record of duplicate resolutions, organization merges, and profile approvals.
        </p>
      </div>

      <div className="rounded-xl border border-slate-800 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-900 text-slate-400 font-mono text-[11px] border-b border-slate-800">
              <tr>
                <th className="py-2.5 px-3">Timestamp</th>
                <th className="py-2.5 px-3">Actor</th>
                <th className="py-2.5 px-3">Action</th>
                <th className="py-2.5 px-3">Entity Type</th>
                <th className="py-2.5 px-3">Entity ID</th>
                <th className="py-2.5 px-3">Details / Snapshot</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/60 font-mono text-[11px] text-slate-300">
              {logs.map((log) => (
                <tr key={log.id} className="hover:bg-slate-900/50">
                  <td className="py-2.5 px-3 text-slate-400 whitespace-nowrap">
                    {new Date(log.created_at).toLocaleString()}
                  </td>
                  <td className="py-2.5 px-3 text-slate-200 font-sans font-medium whitespace-nowrap">
                    {log.actor_name}
                  </td>
                  <td className="py-2.5 px-3">
                    <span className="px-1.5 py-0.5 rounded bg-blue-500/10 text-blue-400 border border-blue-500/20 font-bold">
                      {log.action}
                    </span>
                  </td>
                  <td className="py-2.5 px-3 text-slate-400">{log.entity_type}</td>
                  <td className="py-2.5 px-3 text-slate-500 truncate max-w-[120px]">{log.entity_id}</td>
                  <td className="py-2.5 px-3 text-slate-400 font-mono text-[10px]">
                    {log.new_data ? JSON.stringify(log.new_data) : '—'}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
