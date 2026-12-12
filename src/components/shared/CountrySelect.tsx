import React from 'react';
import { ChevronDown } from 'lucide-react';
import { ALL_COUNTRIES, COMMON_COUNTRIES } from '../../lib/countries';

interface CountrySelectProps {
  value: string;
  onChange: (country: string) => void;
  className?: string;
}

/** Country picker, styled like the district dropdowns: common countries first, then every country A to Z. */
export const CountrySelect: React.FC<CountrySelectProps> = ({ value, onChange, className = '' }) => {
  const known = COMMON_COUNTRIES.includes(value) || ALL_COUNTRIES.includes(value);
  return (
    <div className={`relative ${className}`}>
      <select
        value={value}
        onChange={(event) => onChange(event.target.value)}
        className="w-full appearance-none bg-slate-900 border border-slate-800 rounded-lg px-3 py-2 pr-8 text-xs font-normal text-white focus:outline-none focus:border-brand-500/60"
      >
        {!known && value && <option value={value}>{value}</option>}
        <optgroup label="Most common">
          {COMMON_COUNTRIES.map((name) => (
            <option key={`common-${name}`} value={name}>{name}</option>
          ))}
        </optgroup>
        <optgroup label="All countries">
          {ALL_COUNTRIES.map((name) => (
            <option key={name} value={name}>{name}</option>
          ))}
        </optgroup>
      </select>
      <ChevronDown className="w-3.5 h-3.5 text-slate-500 absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
    </div>
  );
};
