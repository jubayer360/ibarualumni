import React, { useMemo, useState } from 'react';
import { Batch } from '../../types/database.types';

interface BatchSearchFieldProps {
  batches: Batch[];
  value: string;
  onChange: (code: string) => void;
  required?: boolean;
}

export const BatchSearchField: React.FC<BatchSearchFieldProps> = ({
  batches,
  value,
  onChange,
  required = true,
}) => {
  const selected = batches.find((batch) => batch.code === value);
  const [query, setQuery] = useState(selected ? `${selected.name} (${selected.code})` : '');
  const [open, setOpen] = useState(false);

  const matches = useMemo(() => {
    const needle = query.trim().toLowerCase();
    const list = needle
      ? batches.filter((batch) =>
          `${batch.name} ${batch.code}`.toLowerCase().includes(needle)
        )
      : batches;
    return list.slice(0, 12);
  }, [batches, query]);

  return (
    <div className="relative">
      <input className="sr-only" tabIndex={-1} required={required} value={value} onChange={() => undefined} aria-hidden="true" />
      <input
        type="text"
        value={query}
        placeholder="Search batches, for example BBA 06"
        onFocus={() => setOpen(true)}
        onChange={(event) => {
          setQuery(event.target.value);
          onChange('');
          setOpen(true);
        }}
        className="w-full bg-slate-900 border border-slate-800 rounded-lg px-3 py-2 text-xs text-white focus:outline-none focus:border-blue-500/50"
        role="combobox"
        aria-expanded={open}
        aria-autocomplete="list"
      />
      {open && (
        <ul className="absolute z-20 mt-1 max-h-52 w-full overflow-auto rounded-lg border border-slate-700 bg-[#0B1224] shadow-xl">
          {matches.length === 0 ? (
            <li className="px-3 py-2 text-[11px] text-slate-400">No matching batch</li>
          ) : (
            matches.map((batch) => (
              <li key={batch.id}>
                <button
                  type="button"
                  className="w-full px-3 py-2 text-left text-xs text-slate-200 hover:bg-blue-600/20 cursor-pointer"
                  onMouseDown={(event) => event.preventDefault()}
                  onClick={() => {
                    onChange(batch.code);
                    setQuery(`${batch.name} (${batch.code})`);
                    setOpen(false);
                  }}
                >
                  <span className="font-semibold text-white">{batch.name}</span>
                  <span className="ml-2 font-mono text-slate-400">{batch.code}</span>
                </button>
              </li>
            ))
          )}
        </ul>
      )}
    </div>
  );
};
