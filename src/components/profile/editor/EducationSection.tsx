import React, { useState } from 'react';
import { GraduationCap, Plus, Trash2, Edit2, Calendar } from 'lucide-react';
import { EducationHistory } from '../../../types/database.types';

interface EducationSectionProps {
  education: EducationHistory[];
  batchName?: string;
  batchCode?: string;
  onChange: (records: EducationHistory[]) => void;
}

export const EducationSection: React.FC<EducationSectionProps> = ({
  education,
  batchName: _batchName = '',
  batchCode: _batchCode = '',
  onChange
}) => {
  const [isAdding, setIsAdding] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);

  const [formData, setFormData] = useState({
    institution: '',
    degree: '',
    field_of_study: '',
    start_year: '',
    end_year: ''
  });

  const handleStartAdd = () => {
    setEditingId(null);
    setFormData({
      institution: '',
      degree: '',
      field_of_study: '',
      start_year: '',
      end_year: ''
    });
    setIsAdding(true);
  };

  const handleStartEdit = (edu: EducationHistory) => {
    setEditingId(edu.id);
    setFormData({
      institution: edu.institution,
      degree: edu.degree,
      field_of_study: edu.field_of_study || '',
      start_year: edu.start_year ? String(edu.start_year) : '',
      end_year: edu.end_year ? String(edu.end_year) : ''
    });
    setIsAdding(true);
  };

  const handleSaveForm = (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.institution.trim() || !formData.degree.trim()) return;

    if (editingId) {
      const updated = education.map(item => {
        if (item.id === editingId) {
          return {
            ...item,
            institution: formData.institution.trim(),
            degree: formData.degree.trim(),
            field_of_study: formData.field_of_study.trim() || undefined,
            start_year: Number(formData.start_year),
            end_year: formData.end_year ? Number(formData.end_year) : null
          };
        }
        return item;
      });
      onChange(updated);
    } else {
      const newEdu: EducationHistory = {
        id: `edu-${Date.now()}`,
        profile_id: 'current-profile',
        institution: formData.institution.trim(),
        degree: formData.degree.trim(),
        field_of_study: formData.field_of_study.trim() || undefined,
        start_year: Number(formData.start_year),
        end_year: formData.end_year ? Number(formData.end_year) : null,
        created_at: new Date().toISOString()
      };
      onChange([...education, newEdu]);
    }

    setIsAdding(false);
    setEditingId(null);
  };

  const handleDelete = (id: string) => {
    onChange(education.filter(e => e.id !== id));
  };

  return (
    <div className="space-y-6 animate-in fade-in duration-200">
      <div className="flex items-center justify-between">
        <div>
          <h3 className="text-base font-bold text-white flex items-center gap-2">
            <GraduationCap className="w-4 h-4 text-purple-400" />
            <span>Academic Credentials</span>
          </h3>
          <p className="text-xs text-slate-400 mt-1">
            Degrees and diplomas from IBA RU and subsequent graduate institutions.
          </p>
        </div>
        {!isAdding && (
          <button
            type="button"
            onClick={handleStartAdd}
            className="px-3.5 py-1.5 rounded-xl bg-purple-600 hover:bg-purple-500 text-white text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer shadow-md shadow-purple-600/30"
          >
            <Plus className="w-4 h-4" />
            <span>Add Education</span>
          </button>
        )}
      </div>

      {isAdding && (
        <form onSubmit={handleSaveForm} className="bg-slate-900/80 border border-purple-500/40 rounded-xl p-4.5 space-y-4">
          <div className="flex items-center justify-between pb-2 border-b border-slate-800">
            <h4 className="text-xs font-bold text-white">
              {editingId ? 'Edit Academic Record' : 'Add Degree / Institution'}
            </h4>
            <button
              type="button"
              onClick={() => setIsAdding(false)}
              className="text-xs text-slate-400 hover:text-white"
            >
              Cancel
            </button>
          </div>

          <div className="space-y-3">
            <div>
              <label className="block text-xs font-semibold text-slate-300 mb-1">
                Institution Name *
              </label>
              <input
                type="text"
                required
                value={formData.institution}
                onChange={(e) => setFormData({ ...formData, institution: e.target.value })}
                placeholder="e.g. IBA, University of Rajshahi"
                className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-sm text-white focus:outline-none focus:border-purple-500"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1">
                  Degree / Program *
                </label>
                <input
                  type="text"
                  required
                  value={formData.degree}
                  onChange={(e) => setFormData({ ...formData, degree: e.target.value })}
                  placeholder="e.g. BBA or MBA"
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-sm text-white focus:outline-none focus:border-purple-500"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1">
                  Field of Study / Major
                </label>
                <input
                  type="text"
                  value={formData.field_of_study}
                  onChange={(e) => setFormData({ ...formData, field_of_study: e.target.value })}
                  placeholder="e.g. Marketing & Management"
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-sm text-white focus:outline-none focus:border-purple-500"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1">
                  Start Year
                </label>
                <input
                  type="text"
                  inputMode="numeric"
                  pattern="[0-9]*"
                  placeholder="e.g. 2020"
                  value={formData.start_year}
                  onChange={(e) => setFormData({ ...formData, start_year: e.target.value.replace(/\D/g, '').slice(0, 4) })}
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-sm text-white focus:outline-none focus:border-purple-500"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1">
                  End Year / Graduation
                </label>
                <input
                  type="text"
                  inputMode="numeric"
                  pattern="[0-9]*"
                  placeholder="e.g. 2024"
                  value={formData.end_year}
                  onChange={(e) => setFormData({ ...formData, end_year: e.target.value.replace(/\D/g, '').slice(0, 4) })}
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-sm text-white focus:outline-none focus:border-purple-500"
                />
              </div>
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setIsAdding(false)}
              className="px-3.5 py-1.5 rounded-xl border border-slate-800 text-slate-400 hover:text-white text-xs font-medium"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-4 py-1.5 rounded-xl bg-purple-600 hover:bg-purple-500 text-white text-xs font-semibold shadow-md shadow-purple-600/30"
            >
              {editingId ? 'Update Record' : 'Add Degree'}
            </button>
          </div>
        </form>
      )}

      {/* List */}
      {education.length > 0 ? (
        <div className="space-y-3">
          {education.map(edu => (
            <div
              key={edu.id}
              className="bg-slate-900/60 border border-slate-800 rounded-xl p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
            >
              <div>
                <h4 className="text-sm font-bold text-white">
                  {edu.institution}
                </h4>
                <p className="text-xs text-purple-300 font-medium">
                  {edu.degree} {edu.field_of_study ? `— ${edu.field_of_study}` : ''}
                </p>
                <p className="text-[11px] font-mono text-slate-400 mt-1">
                  {edu.end_year ? `Class of ${edu.end_year}` : `${edu.start_year} – Present`}
                </p>
              </div>

              <div className="flex items-center gap-1.5 self-end sm:self-auto flex-shrink-0">
                <button
                  type="button"
                  onClick={() => handleStartEdit(edu)}
                  className="p-1.5 rounded-lg bg-slate-800 text-slate-300 hover:text-white"
                  title="Edit record"
                >
                  <Edit2 className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => handleDelete(edu.id)}
                  className="p-1.5 rounded-lg bg-slate-800 text-slate-400 hover:text-rose-400"
                  title="Delete record"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          ))}
        </div>
      ) : (
        <div className="bg-slate-900/40 border border-dashed border-slate-800 rounded-xl p-6 text-center text-slate-400 text-xs">
          No education records added yet. Add your degree from IBA RU.
        </div>
      )}
    </div>
  );
};
