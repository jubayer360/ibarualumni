import React, { useEffect, useMemo, useState } from 'react';
import { Pencil, Search, Trash2 } from 'lucide-react';
import { adminProfileService, AdminProfileRow } from '../../services/admin-profile-service';
import { supabaseDataService } from '../../services/supabase-data-service';
import { AdminProfileEditor } from './AdminProfileEditor';
import { CompanyRequestsPanel } from './CompanyRequestsPanel';
import { RosterStudentEditor } from './RosterStudentEditor';

function statusLabel(person: AdminProfileRow): string {
  if (!person.signed_up) return 'Not signed up';
  return person.publication_status.replace(/_/g, ' ');
}

export const AdminPeopleView: React.FC = () => {
  const [searchQuery, setSearchQuery] = useState('');
  const [people, setPeople] = useState<AdminProfileRow[]>([]);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const [loading, setLoading] = useState(true);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editingRoster, setEditingRoster] = useState<AdminProfileRow | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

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
      [person.full_name, person.student_id, person.batch_name, person.phone, statusLabel(person)]
        .join(' ')
        .toLowerCase()
        .includes(query)
    );
  }, [people, searchQuery]);

  const handleDeleteRoster = async (person: AdminProfileRow) => {
    if (!person.student_id) return;
    if (!window.confirm(`Delete student ID ${person.student_id} from the roster?`)) return;
    setError('');
    setMessage('');
    setBusyId(person.id);
    const result = await supabaseDataService.deleteRegistryStudent(person.id);
    setBusyId(null);
    if (!result.ok) {
      setError(result.error || 'Could not delete the student ID.');
      return;
    }
    setMessage(`${person.student_id} deleted.`);
    load();
  };

  return (
    <div className="bg-[#070D1F]/90 border border-blue-500/20 rounded-2xl p-6 backdrop-blur-md shadow-lg font-[Arial,Helvetica,sans-serif]">
      <CompanyRequestsPanel onOpenProfile={setEditingId} />
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6">
        <div>
          <h2 className="text-xl font-bold text-white tracking-tight">Alumni Governance & People</h2>
          <p className="text-xs text-slate-400 mt-0.5">
            Roster student IDs appear here even before sign-up. Other details stay blank until they register ({people.length} records).
          </p>
        </div>
        <div className="relative w-full sm:w-72">
          <Search className="w-4 h-4 text-slate-500 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            placeholder="Search by name, student ID, or batch"
            value={searchQuery}
            onChange={(event) => setSearchQuery(event.target.value)}
            className="w-full bg-[#0A1224] border border-slate-800 focus:border-blue-500 rounded-xl pl-10 pr-4 py-2 text-xs text-white placeholder-slate-500 focus:outline-none font-[Arial,Helvetica,sans-serif]"
          />
        </div>
      </div>

      {error && <p className="text-xs text-rose-300 mb-3">{error}</p>}
      {message && <p className="text-xs text-emerald-300 mb-3">{message}</p>}
      {loading && <p className="text-xs text-slate-400">Loading profiles...</p>}

      <div className="overflow-x-auto">
        <table className="w-full text-left border-collapse font-[Arial,Helvetica,sans-serif]">
          <thead>
            <tr className="border-b border-slate-800 text-[11px] uppercase tracking-wider text-slate-400">
              <th className="py-3 px-3">Name</th>
              <th className="py-3 px-3">Student ID</th>
              <th className="py-3 px-3">Batch</th>
              <th className="py-3 px-3">Status</th>
              <th className="py-3 px-3 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-800/60 text-xs">
            {!loading && filtered.length === 0 && (
              <tr>
                <td colSpan={5} className="py-8 px-3 text-center text-slate-500">
                  {searchQuery.trim() ? 'No people match that search.' : 'No people or student IDs yet.'}
                </td>
              </tr>
            )}
            {filtered.map((person) => (
              <tr key={person.id} className="hover:bg-slate-900/40">
                <td className={`py-3 px-3 ${person.full_name ? 'font-semibold text-white' : 'text-slate-500'}`}>
                  {person.full_name || '—'}
                </td>
                <td className="py-3 px-3 text-slate-300">{person.student_id || '—'}</td>
                <td className="py-3 px-3 text-slate-300">{person.batch_name || '—'}</td>
                <td className="py-3 px-3 text-slate-400">{statusLabel(person)}</td>
                <td className="py-3 px-3 text-right">
                  <div className="inline-flex items-center justify-end gap-1.5">
                    {person.signed_up ? (
                      <button
                        type="button"
                        onClick={() => setEditingId(person.id)}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-blue-600/20 text-blue-200 border border-blue-500/30 cursor-pointer"
                      >
                        <Pencil className="w-3 h-3" />
                        Edit
                      </button>
                    ) : (
                      <>
                        <button
                          type="button"
                          onClick={() => setEditingRoster(person)}
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-blue-600/20 text-blue-200 border border-blue-500/30 cursor-pointer"
                        >
                          <Pencil className="w-3 h-3" />
                          Edit
                        </button>
                        <button
                          type="button"
                          disabled={busyId === person.id}
                          onClick={() => void handleDeleteRoster(person)}
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-red-600/15 text-red-300 border border-red-500/30 cursor-pointer disabled:opacity-50"
                        >
                          <Trash2 className="w-3 h-3" />
                          Delete
                        </button>
                      </>
                    )}
                  </div>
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

      {editingRoster && (
        <RosterStudentEditor
          registryId={editingRoster.id}
          studentId={editingRoster.student_id || ''}
          batchId={editingRoster.batch_id}
          onClose={() => setEditingRoster(null)}
          onSaved={() => {
            setEditingRoster(null);
            setMessage('Student ID updated.');
            load();
          }}
        />
      )}
    </div>
  );
};
