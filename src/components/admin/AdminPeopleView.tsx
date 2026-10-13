import React, { useEffect, useMemo, useState } from 'react';
import { Search } from 'lucide-react';
import { adminProfileService, AdminProfileRow } from '../../services/admin-profile-service';
import { AdminProfileEditor } from './AdminProfileEditor';
import { CompanyRequestsPanel } from './CompanyRequestsPanel';

export const AdminPeopleView: React.FC = () => {
  const [searchQuery, setSearchQuery] = useState('');
  const [people, setPeople] = useState<AdminProfileRow[]>([]);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);
  const [editingId, setEditingId] = useState<string | null>(null);

  const load = () => {
    setLoading(true);
    adminProfileService.listProfiles()
      .then(setPeople)
      .catch((err: Error) => setError(err.message))
      .finally(() => setLoading(false));
  };

  useEffect(() => { load(); }, []);

  const filtered = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();
    if (!query) return people;
    return people.filter((person) =>
      [person.full_name, person.student_id, person.batch_name, person.phone]
        .join(' ')
        .toLowerCase()
        .includes(query)
    );
  }, [people, searchQuery]);

  return (
    <div className="bg-[#070D1F]/90 border border-blue-500/20 rounded-2xl p-6 backdrop-blur-md shadow-lg">
      <CompanyRequestsPanel onOpenProfile={setEditingId} />
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6">
        <div>
          <h2 className="text-xl font-bold text-white tracking-tight">Alumni Governance & People</h2>
          <p className="text-xs text-slate-400 mt-0.5">
            Edit any profile at any time, including people still waiting for approval ({people.length} records).
          </p>
        </div>
        <div className="relative w-full sm:w-72">
          <Search className="w-4 h-4 text-slate-500 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            placeholder="Search by name, student ID, or batch"
            value={searchQuery}
            onChange={(event) => setSearchQuery(event.target.value)}
            className="w-full bg-[#0A1224] border border-slate-800 focus:border-blue-500 rounded-xl pl-10 pr-4 py-2 text-xs text-white placeholder-slate-500 focus:outline-none"
          />
        </div>
      </div>

      {error && <p className="text-xs text-rose-300 mb-3">{error}</p>}
      {loading && <p className="text-xs text-slate-400">Loading profiles...</p>}

      <div className="overflow-x-auto">
        <table className="w-full text-left border-collapse">
          <thead>
            <tr className="border-b border-slate-800 text-[11px] font-mono uppercase tracking-wider text-slate-400">
              <th className="py-3 px-3">Name</th>
              <th className="py-3 px-3">Student ID</th>
              <th className="py-3 px-3">Batch</th>
              <th className="py-3 px-3">Status</th>
              <th className="py-3 px-3"></th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-800/60 text-xs">
            {filtered.map((person) => (
              <tr key={person.id} className="hover:bg-slate-900/40">
                <td className="py-3 px-3 font-semibold text-white">{person.full_name}</td>
                <td className="py-3 px-3 font-mono text-slate-300">{person.student_id || '—'}</td>
                <td className="py-3 px-3 text-slate-300">{person.batch_name || '—'}</td>
                <td className="py-3 px-3 text-slate-400">{person.publication_status}</td>
                <td className="py-3 px-3 text-right">
                  <button
                    type="button"
                    onClick={() => setEditingId(person.id)}
                    className="px-2.5 py-1 rounded-lg bg-blue-600/20 text-blue-200 border border-blue-500/30"
                  >
                    Edit
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {editingId && (
        <AdminProfileEditor
          profileId={editingId}
          onClose={() => setEditingId(null)}
          onSaved={() => {
            setEditingId(null);
            load();
          }}
        />
      )}
    </div>
  );
};
