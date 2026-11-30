import React, { useEffect, useMemo, useState } from 'react';
import { Mail, Pencil, Search, Trash2 } from 'lucide-react';
import { adminProfileService, AdminProfileRow } from '../../services/admin-profile-service';
import { publicBatchName } from '../../lib/batch-label';
import { AdminProfileEditor } from './AdminProfileEditor';
import { CompanyRequestsPanel } from './CompanyRequestsPanel';
import { useConfirm } from '../shared/ConfirmDialog';
import { ModalPortal } from '../shared/ModalPortal';
import { SavedDialog } from '../shared/SavedDialog';
import { profileService } from '../../services/profile-service';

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
  const [busyId, setBusyId] = useState<string | null>(null);
  const [sendingId, setSendingId] = useState<string | null>(null);
  const [savedName, setSavedName] = useState<string | null>(null);
  const [confirm, confirmDialog] = useConfirm();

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
      [person.full_name, person.student_id, publicBatchName(person.batch_name), person.phone, statusLabel(person)]
        .join(' ')
        .toLowerCase()
        .includes(query)
    );
  }, [people, searchQuery]);

  const handleDeleteSignup = async (person: AdminProfileRow) => {
    const displayName = person.full_name || person.student_id || 'this profile';
    const confirmed = await confirm({
      title: `Delete sign-up data for "${displayName}"?`,
      message: 'This removes all details submitted during sign up and takes the profile off the directory. Their student ID stays on the roster and can sign up again.',
      confirmLabel: 'Delete sign-up',
    });
    if (!confirmed) return;
    setError('');
    setMessage('');
    setBusyId(person.id);
    try {
      const result = await adminProfileService.deleteProfileSignup(person.id);
      if (!result.ok) {
        setError(result.error || 'Could not delete sign-up status.');
        return;
      }
      setMessage(`Deleted sign-up data for ${displayName}. Student ID remains on the roster.`);
      void profileService.syncFromSupabase({ force: true });
      load();
    } catch (err: unknown) {
      setError((err as Error)?.message || 'Failed to delete sign-up data.');
    } finally {
      setBusyId(null);
    }
  };

  const handleResendEmail = async (person: AdminProfileRow) => {
    const displayName = person.full_name || person.student_id || 'this profile';
    const confirmed = await confirm({
      title: `Send the welcome email to "${displayName}" again?`,
      message: 'It goes to the email address saved on their profile. Use this when they did not receive it, or after correcting their address.',
      confirmLabel: 'Send email',
      danger: false,
    });
    if (!confirmed) return;
    setError('');
    setMessage('');
    setSendingId(person.id);
    const note = await adminProfileService.resendApprovalEmail(person.id);
    if (note.startsWith('Welcome email sent')) setMessage(`${displayName}: ${note}`);
    else setError(`${displayName}: ${note}`);
    setSendingId(null);
  };

  return (
    <div className="bg-[#0F0F11]/90 border border-brand-500/20 rounded-2xl p-6 backdrop-blur-md shadow-lg font-[Arial,Helvetica,sans-serif]">
      <CompanyRequestsPanel onOpenProfile={setEditingId} />
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6">
        <div>
          <h2 className="text-xl font-bold text-white tracking-tight">Alumni Governance & People</h2>
          <p className="text-xs text-slate-400 mt-0.5">
            Signed up alumni accounts and profiles. Deleting here removes sign-up data while keeping the student ID on the roster. ({people.length} {people.length === 1 ? 'member' : 'members'})
          </p>
        </div>
        <div className="relative w-full sm:w-72">
          <Search className="w-4 h-4 text-slate-500 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            placeholder="Search by name, student ID, or batch"
            value={searchQuery}
            onChange={(event) => setSearchQuery(event.target.value)}
            className="w-full bg-[#141416]/70 border border-slate-800 focus:border-brand-500 rounded-xl pl-10 pr-4 py-2 text-xs text-white placeholder-slate-500 focus:outline-none font-[Arial,Helvetica,sans-serif]"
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
              <th className="hidden sm:table-cell py-3 px-3">Student ID</th>
              <th className="hidden sm:table-cell py-3 px-3">Batch</th>
              <th className="hidden sm:table-cell py-3 px-3">Status</th>
              <th className="py-3 px-3 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-800/60 text-xs">
            {!loading && filtered.length === 0 && (
              <tr>
                <td colSpan={5} className="py-8 px-3 text-center text-slate-500">
                  {searchQuery.trim() ? 'No people match that search.' : 'No signed-up alumni yet.'}
                </td>
              </tr>
            )}
            {filtered.map((person) => (
              <tr key={person.id} className="hover:bg-slate-900/40">
                <td className="py-3 px-3 font-semibold text-white">
                  {person.full_name || '—'}
                  <div className="sm:hidden mt-1 text-[11px] leading-4 font-normal text-slate-400">
                    <span className="font-mono text-slate-300">{person.student_id || '—'}</span>
                    {' · '}{publicBatchName(person.batch_name) || '—'}
                    {' · '}{statusLabel(person)}
                  </div>
                </td>
                <td className="hidden sm:table-cell py-3 px-3 text-slate-300 font-mono">{person.student_id || '—'}</td>
                <td className="hidden sm:table-cell py-3 px-3 text-slate-300">{publicBatchName(person.batch_name) || '—'}</td>
                <td className="hidden sm:table-cell py-3 px-3 text-slate-400">{statusLabel(person)}</td>
                <td className="py-3 px-3 text-right">
                  <div className="flex flex-col items-stretch gap-1.5 sm:inline-flex sm:flex-row sm:items-center sm:justify-end [&>button]:justify-center">
                    <button
                      type="button"
                      onClick={() => setEditingId(person.id)}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-brand-600/20 text-brand-200 border border-brand-500/30 cursor-pointer hover:bg-brand-600/30 transition-colors"
                    >
                      <Pencil className="w-3 h-3" />
                      Edit
                    </button>
                    {person.signed_up && person.publication_status === 'published' && (
                      <button
                        type="button"
                        disabled={sendingId === person.id}
                        onClick={() => void handleResendEmail(person)}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-emerald-600/15 text-emerald-200 border border-emerald-500/30 cursor-pointer disabled:opacity-50 hover:bg-emerald-600/25 transition-colors whitespace-nowrap"
                        title="Send the welcome email again"
                      >
                        <Mail className="w-3 h-3" />
                        {sendingId === person.id ? 'Sending...' : 'Resend email'}
                      </button>
                    )}
                    <button
                      type="button"
                      disabled={busyId === person.id}
                      onClick={() => void handleDeleteSignup(person)}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-red-600/15 text-red-300 border border-red-500/30 cursor-pointer disabled:opacity-50 hover:bg-red-600/25 transition-colors"
                      title="Delete sign-up data (preserves student ID on roster)"
                    >
                      <Trash2 className="w-3 h-3" />
                      Delete
                    </button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {editingId && (
        <ModalPortal>
          <div onMouseDown={(e) => { if (e.target === e.currentTarget) { setEditingId(null); } }} className="fixed inset-0 z-50 flex items-stretch sm:items-center justify-center bg-black/85 backdrop-blur-md sm:p-4 animate-overlay-fade font-[Arial,Helvetica,sans-serif]">
            <div className="w-full sm:max-w-3xl max-h-[100dvh] sm:max-h-[90dvh] overflow-y-auto bg-[#0F0F11]/75 sm:border border-brand-500/30 sm:rounded-3xl shadow-2xl px-3 sm:px-5 pb-4 animate-pop-in">
              <AdminProfileEditor
                profileId={editingId}
                canResendEmail={people.some((person) => person.id === editingId && person.publication_status === 'published')}
                onClose={() => setEditingId(null)}
                onSaved={() => {
                  const person = people.find((row) => row.id === editingId);
                  setSavedName(person?.full_name || person?.student_id || 'This profile');
                  setEditingId(null);
                  load();
                }}
              />
            </div>
          </div>
        </ModalPortal>
      )}
      {savedName && (
        <SavedDialog title="Changes saved" message={`${savedName} is up to date.`} onClose={() => setSavedName(null)} />
      )}
      {confirmDialog}
    </div>
  );
};
