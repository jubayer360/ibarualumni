import React, { useEffect, useMemo, useState } from 'react';
import { auditService } from '../../services/audit-service';
import { Shield, Search, User, CheckCircle2, Trash2, Edit3, Send, XCircle } from 'lucide-react';

export const AuditLogsViewer: React.FC = () => {
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedActionFilter, setSelectedActionFilter] = useState<'all' | 'submitted' | 'edited' | 'approved' | 'rejected' | 'signups' | 'deleted' | 'claims'>('all');
  const [logs, setLogs] = useState(() => auditService.getLogs());

  useEffect(() => {
    const unsub = auditService.subscribe(() => setLogs(auditService.getLogs()));
    void auditService.refresh();
    return unsub;
  }, []);

  const filteredLogs = useMemo(() => {
    return logs.filter(log => {
      // 1. Action filter
      if (selectedActionFilter === 'submitted' && !log.action.includes('SUBMISSION_CREATED') && !log.action.includes('SUBMIT')) return false;
      if (selectedActionFilter === 'edited' && !log.action.includes('EDIT') && !log.action.includes('CHANGES_REQUESTED')) return false;
      if (selectedActionFilter === 'approved' && !log.action.includes('APPROV')) return false;
      if (selectedActionFilter === 'rejected' && !log.action.toUpperCase().includes('REJECT') && !JSON.stringify(log.new_data || {}).toLowerCase().includes('"rejected"')) return false;
      if (selectedActionFilter === 'signups' && !log.action.toUpperCase().includes('SIGN') && log.entity_type !== 'auth.users') return false;
      if (selectedActionFilter === 'deleted' && log.action !== 'DELETE' && !log.action.includes('DELETED')) return false;
      if (selectedActionFilter === 'claims' && !log.action.includes('CLAIM')) return false;

      // 2. Search query (actor name, entity id, action, or details)
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        const actorMatch = log.actor_name?.toLowerCase().includes(q);
        const actionMatch = log.action.toLowerCase().includes(q);
        const entityMatch = log.entity_id?.toLowerCase().includes(q);
        const dataMatch = JSON.stringify(log.new_data || {}).toLowerCase().includes(q);
        return actorMatch || actionMatch || entityMatch || dataMatch;
      }

      return true;
    });
  }, [logs, selectedActionFilter, searchQuery]);

  return (
    <div className="space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-base font-bold text-white tracking-tight flex items-center gap-2">
            <Shield className="w-4 h-4 text-blue-400" />
            <span>Traceable Administrative Audit Trail</span>
          </h2>
          <p className="text-xs text-slate-400 mt-0.5">
            Identify who submitted, edited, approved, or deleted each record across the alumni system.
          </p>
        </div>

        <div className="relative w-full sm:w-64">
          <Search className="w-3.5 h-3.5 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            placeholder="Search by actor, ID, details..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full bg-[#070D1F] border border-slate-800 focus:border-blue-500 rounded-xl pl-9 pr-3 py-1.5 text-xs text-white placeholder-slate-500 focus:outline-none"
          />
        </div>
      </div>

      {/* Action Category Filters */}
      <div className="flex flex-wrap items-center gap-2">
        <button
          onClick={() => setSelectedActionFilter('all')}
          className={`px-3 py-1 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
            selectedActionFilter === 'all'
              ? 'bg-blue-600 text-white shadow-sm'
              : 'bg-slate-900 border border-slate-800 text-slate-400 hover:text-white'
          }`}
        >
          All Actions ({logs.length})
        </button>
        <button
          onClick={() => setSelectedActionFilter('submitted')}
          className={`px-3 py-1 rounded-lg text-xs font-semibold transition-colors cursor-pointer flex items-center gap-1.5 ${
            selectedActionFilter === 'submitted'
              ? 'bg-blue-600 text-white shadow-sm'
              : 'bg-slate-900 border border-slate-800 text-blue-400 hover:text-white'
          }`}
        >
          <Send className="w-3 h-3" />
          <span>Submissions</span>
        </button>
        <button
          onClick={() => setSelectedActionFilter('edited')}
          className={`px-3 py-1 rounded-lg text-xs font-semibold transition-colors cursor-pointer flex items-center gap-1.5 ${
            selectedActionFilter === 'edited'
              ? 'bg-amber-600 text-white shadow-sm'
              : 'bg-slate-900 border border-slate-800 text-amber-400 hover:text-white'
          }`}
        >
          <Edit3 className="w-3 h-3" />
          <span>Edits</span>
        </button>
        <button
          onClick={() => setSelectedActionFilter('approved')}
          className={`px-3 py-1 rounded-lg text-xs font-semibold transition-colors cursor-pointer flex items-center gap-1.5 ${
            selectedActionFilter === 'approved'
              ? 'bg-emerald-600 text-white shadow-sm'
              : 'bg-slate-900 border border-slate-800 text-emerald-400 hover:text-white'
          }`}
        >
          <CheckCircle2 className="w-3 h-3" />
          <span>Approvals</span>
        </button>
        <button
          onClick={() => setSelectedActionFilter('rejected')}
          className={`px-3 py-1 rounded-lg text-xs font-semibold transition-colors cursor-pointer flex items-center gap-1.5 ${
            selectedActionFilter === 'rejected'
              ? 'bg-red-600 text-white shadow-sm'
              : 'bg-slate-900 border border-slate-800 text-red-400 hover:text-white'
          }`}
        >
          <XCircle className="w-3 h-3" />
          <span>Rejections</span>
        </button>
        <button
          onClick={() => setSelectedActionFilter('signups')}
          className={`px-3 py-1 rounded-lg text-xs font-semibold transition-colors cursor-pointer flex items-center gap-1.5 ${
            selectedActionFilter === 'signups'
              ? 'bg-violet-600 text-white shadow-sm'
              : 'bg-slate-900 border border-slate-800 text-violet-400 hover:text-white'
          }`}
        >
          <User className="w-3 h-3" />
          <span>Signups</span>
        </button>
        <button
          onClick={() => setSelectedActionFilter('deleted')}
          className={`px-3 py-1 rounded-lg text-xs font-semibold transition-colors cursor-pointer flex items-center gap-1.5 ${
            selectedActionFilter === 'deleted'
              ? 'bg-rose-600 text-white shadow-sm'
              : 'bg-slate-900 border border-slate-800 text-rose-400 hover:text-white'
          }`}
        >
          <Trash2 className="w-3 h-3" />
          <span>Deletions</span>
        </button>
        <button
          onClick={() => setSelectedActionFilter('claims')}
          className={`px-3 py-1 rounded-lg text-xs font-semibold transition-colors cursor-pointer flex items-center gap-1.5 ${
            selectedActionFilter === 'claims'
              ? 'bg-purple-600 text-white shadow-sm'
              : 'bg-slate-900 border border-slate-800 text-purple-400 hover:text-white'
          }`}
        >
          <User className="w-3 h-3" />
          <span>Claims & Resets</span>
        </button>
      </div>

      <div className="rounded-2xl border border-slate-800 overflow-hidden shadow-lg bg-[#070D1F]/90">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-900 text-slate-400 font-mono text-[11px] border-b border-slate-800">
              <tr>
                <th className="py-2.5 px-3">Timestamp</th>
                <th className="py-2.5 px-3">Actor / Submitter</th>
                <th className="py-2.5 px-3">Action Type</th>
                <th className="py-2.5 px-3">Entity Type</th>
                <th className="py-2.5 px-3">Entity ID</th>
                <th className="py-2.5 px-3">Details / Snapshot</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/60 font-mono text-[11px] text-slate-300">
              {filteredLogs.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-8 text-center text-slate-500 font-sans">
                    No audit records match the selected filter criteria.
                  </td>
                </tr>
              ) : (
                filteredLogs.map((log) => {
                  const isApproved = log.action.includes('APPROVED');
                  const isDeleted = log.action.includes('DELETED');
                  const isEdited = log.action.includes('EDIT') || log.action.includes('CHANGES_REQUESTED');
                  const isClaim = log.action.includes('CLAIM');

                  return (
                    <tr key={log.id} className="hover:bg-slate-900/50">
                      <td className="py-2.5 px-3 text-slate-400 whitespace-nowrap">
                        {new Date(log.created_at).toLocaleString()}
                      </td>
                      <td className="py-2.5 px-3 text-slate-200 font-sans font-medium whitespace-nowrap flex items-center gap-1.5">
                        <User className="w-3 h-3 text-slate-500 flex-shrink-0" />
                        <span>{log.actor_name}</span>
                      </td>
                      <td className="py-2.5 px-3">
                        <span className={`px-2 py-0.5 rounded text-[10px] font-bold border ${
                          isApproved
                            ? 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30'
                            : isDeleted
                            ? 'bg-rose-500/15 text-rose-300 border-rose-500/30'
                            : isEdited
                            ? 'bg-amber-500/15 text-amber-300 border-amber-500/30'
                            : isClaim
                            ? 'bg-purple-500/15 text-purple-300 border-purple-500/30'
                            : 'bg-blue-500/15 text-blue-300 border-blue-500/30'
                        }`}>
                          {log.action}
                        </span>
                      </td>
                      <td className="py-2.5 px-3 text-slate-400">{log.entity_type}</td>
                      <td className="py-2.5 px-3 text-slate-400 font-mono text-[10px] truncate max-w-[130px]">
                        {log.entity_id}
                      </td>
                      <td className="py-2.5 px-3 text-slate-400 font-mono text-[10px] max-w-xs truncate" title={JSON.stringify(log.new_data || log.old_data || {})}>
                        {log.new_data ? JSON.stringify(log.new_data) : log.old_data ? JSON.stringify(log.old_data) : '—'}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
