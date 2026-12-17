import React, { useEffect, useRef, useState } from 'react';
import { GraduationCap, Pencil, Plus, Trash2, Upload, X } from 'lucide-react';
import { supabaseDataService } from '../../services/supabase-data-service';
import { adminAuthService } from '../../services/admin-auth-service';
import { CANONICAL_BBA_PROGRAM_ID } from '../../lib/uuid';
import { parseStudentIdList } from '../../lib/student-id';
import { ExistingRosterEntry, StudentIdImportReport, buildStudentIdImportReport } from '../../services/staging-service';
import { Batch } from '../../types/database.types';
import { useConfirm } from '../shared/ConfirmDialog';
import { SavedDialog } from '../shared/SavedDialog';
import { ImportReportDialog } from './ImportReportDialog';

interface RosterStudent {
  id: string;
  student_id: string;
  official_name: string | null;
  seed_email: string | null;
  claim_status: string;
  public_uid: string | null;
}

function batchNumberFromCode(code: string): number | null {
  const match = code.trim().toUpperCase().match(/^BB(\d+)$/) || code.trim().match(/^(\d+)$/);
  if (!match) return null;
  const number = Number(match[1]);
  return Number.isInteger(number) && number > 0 ? number : null;
}

function claimLabel(status: string): string {
  if (status === 'claimed') return 'Signed up';
  if (status === 'disabled') return 'Disabled';
  return 'Not signed up';
}

export const AdminBatchesView: React.FC = () => {
  // Student ID changes need batch access, which the server checks too.
  const isSuperAdmin = adminAuthService.can('batches');
  const fileRef = useRef<HTMLInputElement>(null);
  const uploadBatchRef = useRef<string | null>(null);
  const [batches, setBatches] = useState<Batch[]>([]);
  const [students, setStudents] = useState<Record<string, RosterStudent[]>>({});
  const [openBatchId, setOpenBatchId] = useState<string | null>(null);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [name, setName] = useState('');
  const [code, setCode] = useState('');
  const [admissionYear, setAdmissionYear] = useState('');
  const [graduationYear, setGraduationYear] = useState('');
  const [studentIdDraft, setStudentIdDraft] = useState('');
  const [emailDraft, setEmailDraft] = useState('');
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [confirm, confirmDialog] = useConfirm();
  const [saving, setSaving] = useState(false);
  const [savedNote, setSavedNote] = useState<{ title: string; message: string } | null>(null);
  const [importReport, setImportReport] = useState<StudentIdImportReport | null>(null);

  const loadBatches = async () => {
    const next = await supabaseDataService.fetchBatches({ includeInactive: true });
    setBatches(next);
  };

  const loadStudents = async (batchId: string) => {
    const result = await supabaseDataService.fetchBatchStudents(batchId);
    if (!result.ok) {
      setError(result.error || 'Could not load students.');
      return;
    }
    setStudents((current) => ({ ...current, [batchId]: result.students }));
  };

  useEffect(() => {
    void loadBatches();
  }, []);

  const resetForm = () => {
    setEditingId(null);
    setName('');
    setCode('');
    setAdmissionYear('');
    setGraduationYear('');
  };

  const startEdit = (batch: Batch) => {
    setEditingId(batch.id);
    setName(batch.name);
    setCode(batch.code);
    setAdmissionYear(batch.admission_year ? String(batch.admission_year) : '');
    setGraduationYear(batch.graduation_year ? String(batch.graduation_year) : '');
    setError(null);
    setMessage(null);
  };

  const handleSave = async (event: React.FormEvent) => {
    event.preventDefault();
    setError(null);
    const batchNumber = batchNumberFromCode(code);
    if (!name.trim() || !batchNumber) {
      setError('Enter a display name and a code such as BB12.');
      return;
    }
    const existing = batches.find((batch) => batch.id === editingId);
    setSaving(true);
    const result = await supabaseDataService.saveBatch({
      id: editingId,
      programId: existing?.program_id || CANONICAL_BBA_PROGRAM_ID,
      batchNumber: existing?.batch_number || batchNumber,
      name: name.trim(),
      admissionYear: admissionYear ? Number(admissionYear) : null,
      graduationYear: graduationYear ? Number(graduationYear) : null,
      isActive: existing?.is_active ?? true,
    });
    setSaving(false);
    if (!result.ok) {
      setError(result.error || 'Could not save the batch.');
      return;
    }
    setMessage(editingId ? `${name.trim()} updated.` : `${name.trim()} added.`);
    setSavedNote({ title: editingId ? 'Changes saved' : 'Batch added', message: `${name.trim()} is up to date.` });
    resetForm();
    await loadBatches();
  };

  const handleDeleteStudent = async (batchId: string, student: RosterStudent) => {
    const confirmed = await confirm({
      title: `Delete student ${student.student_id}?`,
      message: 'This removes the student ID from this batch roster.',
      confirmLabel: 'Delete student',
    });
    if (!confirmed) return;
    setError(null);
    const result = await supabaseDataService.deleteRegistryStudent(student.id);
    if (!result.ok) {
      setError(result.error || 'Could not delete the student.');
      return;
    }
    setMessage(`${student.student_id} deleted.`);
    await loadStudents(batchId);
  };

  const addStudentIds = async (batchId: string, fileName: string, ids: string[], email?: string) => {
    const result = await supabaseDataService.importStudentCsv(
      fileName,
      batchId,
      ids.map((studentId) => ({ student_id: studentId, email: email || null })),
    );
    if (!result.ok) {
      const detail = Array.isArray(result.errors) && result.errors.length
        ? ` ${result.errors.length} ID${result.errors.length === 1 ? '' : 's'} need a correction.`
        : '';
      setError((result.error || 'Could not add those student IDs.') + detail);
      return false;
    }
    const added = result.inserted ?? 0;
    const emailed = result.emails_added ?? 0;
    setMessage(
      added > 0
        ? (added === 1 ? '1 student ID added.' : `${added} student IDs added.`)
        : emailed > 0
          ? 'Email saved for that student ID.'
          : 'Nothing changed. That student ID is already on the roster.',
    );
    setOpenBatchId(batchId);
    await loadStudents(batchId);
    return true;
  };

  const handleAddStudent = async (event: React.FormEvent, batchId: string) => {
    event.preventDefault();
    const studentId = studentIdDraft.replace(/\D/g, '');
    const email = emailDraft.trim().toLowerCase();
    setError(null);
    setMessage(null);
    if (!/^\d{7,12}$/.test(studentId)) {
      setError('Student ID must be 7 to 12 digits.');
      return;
    }
    if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      setError('Enter a valid email address.');
      return;
    }
    setSaving(true);
    try {
      const added = await addStudentIds(batchId, `student-id-${studentId}.csv`, [studentId], email);
      if (added) {
        setStudentIdDraft('');
        setEmailDraft('');
      }
    } finally {
      setSaving(false);
    }
  };

  const handleCsv = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    const batchId = uploadBatchRef.current;
    event.target.value = '';
    if (!file || !batchId) return;
    setError(null);
    setMessage(null);
    setSaving(true);
    try {
      const parsed = parseStudentIdList(await file.text());
      const batchName = batches.find((batch) => batch.id === batchId)?.name;
      if (parsed.ids.length === 0) {
        if (parsed.errors.length === 0) {
          setError('That file has no student IDs. Put one ID on each line.');
          return;
        }
        setImportReport(buildStudentIdImportReport(parsed, { ok: false, valid: 0 }, { batchName }));
        return;
      }
      const result = await supabaseDataService.importStudentCsv(
        file.name,
        batchId,
        parsed.rows.map((row) => ({ student_id: row.student_id, name: row.official_name || null, email: row.email || null })),
      );
      // Rejected IDs were already on the roster before this upload, so the
      // current roster still shows which batch each one belongs to.
      let roster: Map<string, ExistingRosterEntry> | undefined;
      if (Array.isArray(result.duplicates) && result.duplicates.length > 0) {
        const all = await supabaseDataService.fetchAllRegistryStudents();
        if (all.ok) roster = new Map(all.students.map((row) => [row.student_id, row]));
      }
      setImportReport(buildStudentIdImportReport(parsed, result, { batchName, roster }));
      if (result.ok) {
        setOpenBatchId(batchId);
        await loadStudents(batchId);
      }
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="bg-[#0F0F11]/90 border border-brand-500/20 rounded-2xl p-6 backdrop-blur-md shadow-lg animate-in fade-in duration-200 space-y-6">
      <div>
        <h2 className="text-xl font-bold text-white tracking-tight">Batches</h2>
        <p className="text-xs text-slate-400 mt-0.5">
          Edit a cohort, then add student IDs to that batch. One ID at a time, or a file with one student per line: ID, name, email. From BBA 07 onward, sign-up sends a code to that email, so add one for every student. Uploading an ID that is already on the roster adds its email, as long as nobody has signed up with it.
        </p>
      </div>

      <input ref={fileRef} type="file" accept=".csv,text/csv" className="hidden" onChange={handleCsv} />

      {isSuperAdmin && (
        <form onSubmit={handleSave} className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 items-end">
          <label className="text-[11px] text-slate-300 space-y-1">
            <span>Display name</span>
            <input required value={name} onChange={(event) => setName(event.target.value)} placeholder="BBA 12" className="w-full bg-slate-900 border border-slate-800 rounded-lg px-3 py-2 text-xs text-white" />
          </label>
          <label className="text-[11px] text-slate-300 space-y-1">
            <span>Code</span>
            <input required value={code} onChange={(event) => setCode(event.target.value)} placeholder="BB12" disabled={Boolean(editingId)} className="w-full bg-slate-900 border border-slate-800 rounded-lg px-3 py-2 text-xs text-white font-mono disabled:opacity-60" />
          </label>
          <label className="text-[11px] text-slate-300 space-y-1">
            <span>Admission year</span>
            <input value={admissionYear} onChange={(event) => setAdmissionYear(event.target.value)} placeholder="2027" className="w-full bg-slate-900 border border-slate-800 rounded-lg px-3 py-2 text-xs text-white font-mono" />
          </label>
          <label className="text-[11px] text-slate-300 space-y-1">
            <span>Graduation year</span>
            <input value={graduationYear} onChange={(event) => setGraduationYear(event.target.value)} placeholder="Optional" className="w-full bg-slate-900 border border-slate-800 rounded-lg px-3 py-2 text-xs text-white font-mono" />
          </label>
          <div className="flex items-center gap-2">
            <button type="submit" disabled={saving} className="inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg bg-brand-600 text-white text-xs font-semibold cursor-pointer disabled:opacity-50">
              {editingId ? <Pencil className="w-3.5 h-3.5" /> : <Plus className="w-3.5 h-3.5" />}
              {saving ? 'Saving...' : editingId ? 'Save batch' : 'Add batch'}
            </button>
            {editingId && (
              <button type="button" onClick={resetForm} className="inline-flex items-center gap-1 px-2 py-2 text-xs text-slate-400 hover:text-white cursor-pointer">
                <X className="w-3.5 h-3.5" />
                Cancel
              </button>
            )}
          </div>
        </form>
      )}

      {message && <p className="text-xs text-emerald-300">{message}</p>}
      {error && <p className="text-xs text-red-300">{error}</p>}

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {batches.map((batch) => {
          const roster = students[batch.id] || [];
          const open = openBatchId === batch.id;
          const yearLabel = batch.graduation_year
            ? `Class of ${batch.graduation_year}`
            : batch.admission_year
              ? `Intake ${batch.admission_year}`
              : 'Cohort';

          return (
            <div key={batch.id} className="bg-[#141416]/70 border border-slate-800 rounded-xl p-4 flex flex-col gap-3">
              <div className="flex items-center justify-between gap-2">
                <span className="text-base font-bold text-white">{batch.name}</span>
              </div>
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                <span className="text-slate-400 font-mono inline-flex items-center gap-1.5">
                  <GraduationCap className="w-3.5 h-3.5" />
                  {yearLabel}
                </span>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      const next = open ? null : batch.id;
                      setOpenBatchId(next);
                      if (next) void loadStudents(batch.id);
                    }}
                    className="text-brand-300 font-semibold cursor-pointer"
                  >
                    {open ? 'Hide students' : `Students${roster.length ? ` (${roster.length})` : ''}`}
                  </button>
                  {isSuperAdmin && (
                    <>
                      <button type="button" onClick={() => startEdit(batch)} className="inline-flex items-center gap-1 text-slate-300 hover:text-white cursor-pointer">
                        <Pencil className="w-3.5 h-3.5" />
                        Edit
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          uploadBatchRef.current = batch.id;
                          fileRef.current?.click();
                        }}
                        className="inline-flex items-center gap-1 text-slate-300 hover:text-white cursor-pointer"
                      >
                        <Upload className="w-3.5 h-3.5" />
                        Upload IDs
                      </button>
                    </>
                  )}
                </div>
              </div>

              {open && (
                <div className="border-t border-slate-800 pt-3 space-y-2">
                  {isSuperAdmin && (
                    <form onSubmit={(event) => handleAddStudent(event, batch.id)} className="flex items-center gap-2">
                      <input
                        inputMode="numeric"
                        autoComplete="off"
                        value={openBatchId === batch.id ? studentIdDraft : ''}
                        onChange={(event) => setStudentIdDraft(event.target.value.replace(/\D/g, '').slice(0, 12))}
                        placeholder="Student ID"
                        className="min-w-0 flex-1 bg-slate-900 border border-slate-800 rounded-lg px-3 py-2 text-xs text-white font-mono"
                      />
                      <input
                        type="email"
                        inputMode="email"
                        autoComplete="off"
                        value={openBatchId === batch.id ? emailDraft : ''}
                        onChange={(event) => setEmailDraft(event.target.value.replace(/\s/g, ''))}
                        placeholder="Student email"
                        className="min-w-0 flex-1 bg-slate-900 border border-slate-800 rounded-lg px-3 py-2 text-xs text-white"
                      />
                      <button
                        type="submit"
                        disabled={saving}
                        className="shrink-0 inline-flex items-center gap-1 px-3 py-2 rounded-lg bg-brand-600 text-white text-xs font-semibold cursor-pointer disabled:opacity-50"
                      >
                        <Plus className="w-3.5 h-3.5" />
                        Add ID
                      </button>
                    </form>
                  )}
                  {roster.length === 0 && <p className="text-xs text-slate-500">No student IDs are attached to this batch yet.</p>}
                  {roster.map((student) => (
                    <div key={student.id} className="flex items-center justify-between gap-2 text-xs">
                      <div className="min-w-0">
                        <p className="text-white font-mono">{student.student_id}</p>
                        <p className={`truncate ${student.seed_email ? 'text-slate-500' : 'text-amber-300/70'}`}>{student.seed_email || 'No email yet'}</p>
                        <p className="text-slate-400">
                          {claimLabel(student.claim_status)}
                          {student.public_uid && (
                            <>
                              {' · '}
                              <a href={`/profile/${student.public_uid}`} target="_blank" rel="noopener noreferrer" className="font-mono text-brand-300 hover:underline">
                                /profile/{student.public_uid}
                              </a>
                            </>
                          )}
                        </p>
                      </div>
                      {isSuperAdmin && (
                        <button
                          type="button"
                          onClick={() => handleDeleteStudent(batch.id, student)}
                          className="shrink-0 inline-flex items-center gap-1 text-red-300 hover:text-red-200 cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                          Delete
                        </button>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>
          );
        })}
      </div>
      {importReport && <ImportReportDialog report={importReport} onClose={() => setImportReport(null)} />}
      {savedNote && (
        <SavedDialog title={savedNote.title} message={savedNote.message} onClose={() => setSavedNote(null)} />
      )}
      {confirmDialog}
    </div>
  );
};
