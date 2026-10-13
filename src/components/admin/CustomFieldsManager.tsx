import React, { useState } from 'react';
import { customFieldService } from '../../services/custom-field-service';
import { auditService } from '../../services/audit-service';
import { Plus, Settings2, Sliders, Check } from 'lucide-react';
import { CustomFieldType } from '../../types/database.types';

export const CustomFieldsManager: React.FC = () => {
  const [fields, setFields] = useState(() => customFieldService.getAllFields());
  const [name, setName] = useState('');
  const [fieldKey, setFieldKey] = useState('');
  const [fieldType, setFieldType] = useState<CustomFieldType>('select');
  const [isFilterable, setIsFilterable] = useState(true);
  const [feedback, setFeedback] = useState<string | null>(null);

  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;

    const key = fieldKey.trim() || name.toLowerCase().replace(/[^a-z0-9]/g, '_');
    const created = customFieldService.addField({
      name: name.trim(),
      field_key: key,
      field_type: fieldType,
      description: 'Configurable institutional attribute',
      is_required: false,
      is_public_default: true,
      is_filterable: isFilterable,
      is_active: true,
      sort_order: fields.length + 1
    });

    auditService.logAction('CREATE_CUSTOM_FIELD', 'custom_fields', created.id, { key });
    setFeedback(`Created dynamic custom field: "${created.name}"`);
    setName('');
    setFieldKey('');
    setFields(customFieldService.getAllFields());
  };

  return (
    <div className="space-y-6">
      {feedback && (
        <div className="p-3 rounded-lg bg-emerald-950/40 border border-emerald-500/30 text-emerald-300 text-xs flex items-center justify-between">
          <span>{feedback}</span>
          <button onClick={() => setFeedback(null)} className="text-slate-400 hover:text-white">
            Dismiss
          </button>
        </div>
      )}

      <div>
        <h2 className="text-base font-bold text-white tracking-tight">
          Configurable Custom Fields
        </h2>
        <p className="text-xs text-slate-400">
          Extend alumni profiles with dynamic institutional attributes (e.g. Blood Group, Hall, Specialization) without database schema migrations.
        </p>
      </div>

      {/* Field Creation Form */}
      <div className="p-5 rounded-2xl bg-slate-900/80 border border-slate-800">
        <h3 className="text-xs uppercase font-mono tracking-wider text-blue-400 mb-3">
          Add New Profile Attribute
        </h3>
        <form onSubmit={handleCreate} className="grid grid-cols-1 sm:grid-cols-4 gap-3">
          <div>
            <label className="block text-xs text-slate-400 mb-1">Field Label</label>
            <input
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. T-Shirt Size"
              className="w-full bg-slate-950 border border-slate-800 rounded-lg px-3 py-2 text-xs text-white focus:outline-none focus:border-blue-500/50"
            />
          </div>

          <div>
            <label className="block text-xs text-slate-400 mb-1">Internal Key</label>
            <input
              type="text"
              value={fieldKey}
              onChange={(e) => setFieldKey(e.target.value)}
              placeholder="e.g. t_shirt_size"
              className="w-full bg-slate-950 border border-slate-800 rounded-lg px-3 py-2 text-xs text-white font-mono focus:outline-none focus:border-blue-500/50"
            />
          </div>

          <div>
            <label className="block text-xs text-slate-400 mb-1">Data Type</label>
            <select
              value={fieldType}
              onChange={(e) => setFieldType(e.target.value as CustomFieldType)}
              className="w-full bg-slate-950 border border-slate-800 rounded-lg px-3 py-2 text-xs text-white focus:outline-none focus:border-blue-500/50"
            >
              <option value="date">Date</option>
              <option value="select">Dropdown Select</option>
              <option value="multi_select">Multi-Select</option>
              <option value="number">Numeric</option>
              <option value="text">Text</option>
              <option value="boolean">Yes / No (Boolean)</option>
            </select>
          </div>

          <div className="flex items-end">
            <button
              type="submit"
              className="w-full py-2 rounded-lg bg-blue-600 hover:bg-blue-500 text-white font-semibold text-xs transition-colors"
            >
              Add Field
            </button>
          </div>
        </form>
      </div>

      {/* Existing Configured Fields */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        {fields.map((f) => {
          const options = customFieldService.getOptionsForField(f.id);
          return (
            <div key={f.id} className="p-4 rounded-xl bg-slate-900/60 border border-slate-800">
              <div className="flex items-start justify-between mb-2">
                <div>
                  <h4 className="font-semibold text-slate-200 text-sm">{f.name}</h4>
                  <span className="font-mono text-[10px] text-slate-500">{f.field_key}</span>
                </div>
                <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-purple-500/15 text-purple-300 border border-purple-500/30">
                  {f.field_type}
                </span>
              </div>

              {options.length > 0 && (
                <div className="text-[11px] text-slate-400 mb-2">
                  Options: {options.map(o => o.label).slice(0, 3).join(', ')}
                  {options.length > 3 ? ` (+${options.length - 3} more)` : ''}
                </div>
              )}

              <div className="text-[10px] text-emerald-400 font-mono">
                {f.is_filterable ? '✓ Dynamic Directory Filter' : 'Standard Field'}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};
