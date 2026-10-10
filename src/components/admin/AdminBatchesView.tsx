import React, { useEffect, useRef, useState } from 'react';
import { GraduationCap, Pencil, Plus, Trash2, Upload, X } from 'lucide-react';
import { supabaseDataService } from '../../services/supabase-data-service';
import { adminAuthService } from '../../services/admin-auth-service';
import { CANONICAL_BBA_PROGRAM_ID } from '../../lib/uuid';
import { Batch } from '../../types/database.types';

interface RosterStudent {
  id: string;
  student_id: string;
  official_name: string | null;
  seed_email: string | null;
  claim_status: string;
}

function batchNumberFromCode(code: string): number | null {
  const match = code.trim().toUpperCase().match(/^BB(\d+)$/) || code.trim().match(/^(\d+)$/);
  if (!match) return null;
  const number = Number(match[1]);
  return Number.isInteger(number) && number > 0 ? number : null;
}

function parseStudentCsv(text: string): Array<Record<string, string>> {
  const lines = text.split(/\r?\n/).map((line) => line.trim()).filter(Boolean);
  if (lines.length === 0) return [];
  const delimiter = lines[0].includes('\t') ? '\t' : ',';
  const first = lines[0].toLowerCase();
  const hasHeader = first.includes('student');
  const headers = hasHeader
    ? lines[0].split(delimiter).map((cell) => cell.trim().toLowerCase().replace(/\s+/g, '_'))
    : ['student_id', 'official_name', 'email', 'phone', 'batch_code'];
  return lines.slice(hasHeader ? 1 : 0).map((line) => {
    const cells = line.split(delimiter).map((cell) => cell.trim().replace(/^"|"$/g, ''));
    const row: Record<string, string> = {};
    headers.forEach((header, index) => {
      row[header] = cells[index] || '';
    });
    if (!row.name && row.official_name) row.name = row.official_name;
    return row;
  }).filter((row) => row.student_id);
}

export const AdminBatchesView: React.FC = () => {
  const isSuperAdmin = adminAuthService.getCurrentUser()?.role === 'super_admin';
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
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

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
    resetForm();
    await loadBatches();
  };

  const handleDeleteStudent = async (batchId: string, student: RosterStudent) => {
    if (!window.confirm(`Delete student ${student.student_id} from this batch?`)) return;
    setError(null);
    const result = await supabaseDataService.deleteRegistryStudent(student.id);
    if (!result.ok) {
      setError(result.error || 'Could not delete the student.');
      return;
    }
    setMessage(`${student.student_id} deleted.`);
    await loadStudents(batchId);
  };

  const handleCsv = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    const batchId = uploadBatchRef.current;
    event.target.value = '';
    if (!file || !batchId) return;
    setError(null);
    setSaving(true);
    try {
      const text = await file.text();
      const rows = parseStudentCsv(text);
      if (rows.length === 0) {
        setError('That CSV has no student rows.');
        return;
      }
      const result = await supabaseDataService.importStudentCsv(file.name, batchId, rows);
      if (!result.ok) {
        const detail = Array.isArray(result.errors) && result.errors.length
          ? ` ${result.errors.length} row${result.errors.length === 1 ? '' : 's'} need a correction.`
          : '';
        setError((result.error || 'Could not import the CSV.') + detail);
        return;
      }
      setMessage(`Uploaded ${file.name}. ${result.inserted ?? result.valid ?? 0} students added.`);
      setOpenBatchId(batchId);
      await loadStudents(batchId);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="bg-[#070D1F]/90 border border-blue-500/20 rounded-2xl p-6 backdrop-blur-md shadow-lg animate-in fade-in duration-200 space-y-6">
      <div>
        <h2 className="text-xl font-bold text-white tracking-tight">Batches</h2>
        <p className="text-xs text-slate-400 mt-0.5">
          Edit a cohort, remove an attached student, or upload a CSV straight into that batch. Columns: student_id, official_name, email, phone.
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
            <button type="submit" disabled={saving} className="inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg bg-blue-600 text-white text-xs font-semibold cursor-pointer disabled:opacity-50">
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
            <div key={batch.id} className="bg-[#091124] border border-slate-800 rounded-xl p-4 flex flex-col gap-3">
              <div className="flex items-center justify-between gap-2">
                <span className="text-base font-bold text-white">{batch.name}</span>
                <span className="px-2 py-0.5 rounded-full text-[10px] font-mono text-slate-300 border border-slate-700">{batch.code}</span>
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
                    className="text-blue-300 font-semibold cursor-pointer"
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
                        Upload CSV
                      </button>
                    </>
                  )}
                </div>
              </div>

              {open && (
                <div className="border-t border-slate-800 pt-3 space-y-2">
                  {roster.length === 0 && <p className="text-xs text-slate-500">No students are attached to this batch yet.</p>}
                  {roster.map((student) => (
                    <div key={student.id} className="flex items-center justify-between gap-2 text-xs">
                      <div className="min-w-0">
                        <p className="text-white font-mono">{student.student_id}</p>
                        <p className="text-slate-400 truncate">{student.official_name || 'No name'}{student.seed_email ? ` · ${student.seed_email}` : ''}</p>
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
    </div>
  );
};
