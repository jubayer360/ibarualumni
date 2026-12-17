import React, { useEffect, useState } from 'react';
import { X } from 'lucide-react';
import { supabaseDataService } from '../../services/supabase-data-service';
import { Batch } from '../../types/database.types';
import { ModalPortal } from '../shared/ModalPortal';

interface RosterStudentEditorProps {
  registryId: string;
  studentId: string;
  officialName?: string | null;
  seedEmail?: string | null;
  batchId: string | null;
  onClose: () => void;
  onSaved: () => void;
}

export const RosterStudentEditor: React.FC<RosterStudentEditorProps> = ({
  registryId,
  studentId,
  officialName,
  seedEmail,
  batchId,
  onClose,
  onSaved,
}) => {
  const [batches, setBatches] = useState<Batch[]>([]);
  const [draftId, setDraftId] = useState(studentId.replace(/\D/g, ''));
  const [draftName, setDraftName] = useState(officialName || '');
  const [draftEmail, setDraftEmail] = useState(seedEmail || '');
  const [draftBatchId, setDraftBatchId] = useState(batchId || '');
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    void supabaseDataService.fetchBatches({ includeInactive: true }).then((next) => {
      setBatches(next);
      setDraftBatchId((current) => current || next[0]?.id || '');
    });
  }, []);

  const handleSave = async (event: React.FormEvent) => {
    event.preventDefault();
    setError('');
    if (!/^\d{7,12}$/.test(draftId)) {
      setError('Student ID must be 7 to 12 digits.');
      return;
    }
    if (!draftBatchId) {
      setError('Choose a batch.');
      return;
    }
    const email = draftEmail.trim().toLowerCase();
    if (email && !/^[^\s@]+@[^\s@]+\.[a-z]{2,}$/.test(email)) {
      setError('Enter a valid email address, or leave it empty.');
      return;
    }
    setSaving(true);
    const result = await supabaseDataService.updateRegistryStudent(registryId, draftId, draftBatchId, draftName, email);
    setSaving(false);
    if (!result.ok) {
      setError(result.error || 'Could not save the student ID.');
      return;
    }
    onSaved();
  };

  return (
    <ModalPortal>
    <div onMouseDown={(e) => { if (e.target === e.currentTarget) { onClose(); } }} className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm font-[Arial,Helvetica,sans-serif] animate-overlay-fade">
      <div className="w-full max-w-md max-h-[90dvh] overflow-y-auto rounded-2xl border border-slate-800 bg-[#141416]/70 shadow-xl animate-pop-in">
        <div className="flex items-center justify-between gap-3 border-b border-slate-800 px-5 py-4">
          <div>
            <h3 className="text-sm font-bold text-white">Edit student record</h3>
            <p className="text-[11px] text-slate-400 mt-0.5">Update student ID, name, email or batch.</p>
          </div>
          <button type="button" onClick={onClose} className="text-slate-400 hover:text-white cursor-pointer">
            <X className="w-4 h-4" />
          </button>
        </div>
        <form onSubmit={handleSave} className="p-5 space-y-4">
          <label className="block text-[11px] text-slate-300 space-y-1">
            <span>Student ID</span>
            <input
              inputMode="numeric"
              autoComplete="off"
              value={draftId}
              onChange={(event) => setDraftId(event.target.value.replace(/\D/g, '').slice(0, 12))}
              className="w-full bg-slate-900 border border-slate-800 rounded-lg px-3 py-2 text-xs text-white font-[Arial,Helvetica,sans-serif]"
            />
          </label>
          <label className="block text-[11px] text-slate-300 space-y-1">
            <span>Name (optional)</span>
            <input
              type="text"
              autoComplete="off"
              placeholder="e.g. Karim"
              value={draftName}
              onChange={(event) => setDraftName(event.target.value)}
              className="w-full bg-slate-900 border border-slate-800 rounded-lg px-3 py-2 text-xs text-white font-[Arial,Helvetica,sans-serif]"
            />
          </label>
          <label className="block text-[11px] text-slate-300 space-y-1">
            <span>Email (for sign-up codes)</span>
            <input
              type="email"
              inputMode="email"
              autoComplete="off"
              placeholder="student@gmail.com"
              value={draftEmail}
              onChange={(event) => setDraftEmail(event.target.value)}
              className="w-full bg-slate-900 border border-slate-800 rounded-lg px-3 py-2 text-xs text-white font-[Arial,Helvetica,sans-serif]"
            />
            <span className="block text-[10px] text-slate-500 leading-relaxed">
              From BBA 07 onward the sign-up code goes to this address. Adding one unlocks a frozen ID. Leave empty to remove it.
            </span>
          </label>
          <label className="block text-[11px] text-slate-300 space-y-1">
            <span>Batch</span>
            <select
              value={draftBatchId}
              onChange={(event) => setDraftBatchId(event.target.value)}
              className="w-full bg-slate-900 border border-slate-800 rounded-lg px-3 py-2 text-xs text-white cursor-pointer font-[Arial,Helvetica,sans-serif]"
            >
              {batches.length === 0 && <option value="">No batches yet</option>}
              {batches.map((batch) => (
                <option key={batch.id} value={batch.id}>{batch.name}</option>
              ))}
            </select>
          </label>
          {error && <p className="text-xs text-rose-300">{error}</p>}
          <div className="flex items-center justify-end gap-2 pt-1">
            <button
              type="button"
              onClick={onClose}
              className="px-3 py-2 rounded-lg text-xs text-slate-400 hover:text-white cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="px-3 py-2 rounded-lg bg-brand-600 text-white text-xs font-semibold cursor-pointer disabled:opacity-50"
            >
              {saving ? 'Saving...' : 'Save'}
            </button>
          </div>
        </form>
      </div>
    </div>
    </ModalPortal>
  );
};
