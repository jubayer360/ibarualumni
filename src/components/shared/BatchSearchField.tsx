import React, { useEffect, useMemo, useState } from 'react';

export interface BatchSearchOption {
  value: string;
  label: string;
  searchText?: string;
}

interface BatchSearchFieldProps {
  options: BatchSearchOption[];
  value: string;
  onChange: (value: string) => void;
  required?: boolean;
  placeholder?: string;
  className?: string;
}

export const BatchSearchField: React.FC<BatchSearchFieldProps> = ({
  options,
  value,
  onChange,
  required = true,
  placeholder = 'Search batches, for example BBA 06',
  className = 'w-full bg-slate-900 border border-slate-800 rounded-lg px-3 py-2 text-xs text-white focus:outline-none focus:border-brand-500/50',
}) => {
  const selected = options.find((option) => option.value === value);
  const [query, setQuery] = useState(selected?.label || '');
  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (selected) setQuery(selected.label);
  }, [selected?.value, selected?.label]);

  const matches = useMemo(() => {
    const needle = query.trim().toLowerCase();
    if (!needle) return [];
    return options
      .filter((option) => `${option.label} ${option.searchText || ''}`.toLowerCase().includes(needle))
      .slice(0, 8);
  }, [options, query]);

  return (
    <div className="relative">
      <input className="sr-only" tabIndex={-1} required={required} value={value} onChange={() => undefined} aria-hidden="true" />
      <input
        type="text"
        value={query}
        placeholder={placeholder}
        onFocus={() => setOpen(true)}
        onBlur={() => window.setTimeout(() => setOpen(false), 150)}
        onChange={(event) => {
          setQuery(event.target.value);
          if (selected && event.target.value !== selected.label) onChange('');
          setOpen(true);
        }}
        className={className}
        role="combobox"
        aria-expanded={open}
        aria-autocomplete="list"
        autoComplete="off"
      />
      {open && (
        <ul className="absolute z-30 mt-1 max-h-52 w-full overflow-auto rounded-lg border border-slate-700 bg-[#141416]/70 py-1 shadow-xl">
          {!query.trim() ? (
            <li className="px-3 py-2 text-[11px] text-slate-400">Type to search batches, for example BBA 06 or MBA.</li>
          ) : matches.length === 0 ? (
            <li className="px-3 py-2 text-[11px] text-slate-400">No matching batch.</li>
          ) : (
            matches.map((option) => (
              <li key={option.value}>
                <button
                  type="button"
                  className="w-full px-3 py-2 text-left text-xs text-slate-200 hover:bg-brand-600/20 cursor-pointer"
                  onMouseDown={(event) => event.preventDefault()}
                  onClick={() => {
                    onChange(option.value);
                    setQuery(option.label);
                    setOpen(false);
                  }}
                >
                  {option.label}
                </button>
              </li>
            ))
          )}
        </ul>
      )}
    </div>
  );
};
