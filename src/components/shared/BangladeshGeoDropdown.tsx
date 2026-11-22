import React, { useState } from 'react';
import { ChevronDown } from 'lucide-react';
import { sortByLabel } from '../../lib/sort-alpha';
import { BANGLADESH_GEO_DATA, GeoItem } from '../../data/bangladesh-geo';

export interface BangladeshGeoSelection {
  division: string;
  district: string;
  upazila: string;
  union_name: string;
}

interface BangladeshGeoDropdownProps {
  initialDivision?: string;
  initialDistrict?: string;
  initialUpazila?: string;
  initialUnion?: string;
  onChange: (geo: BangladeshGeoSelection) => void;
  required?: boolean;
  className?: string;
}

export const BangladeshGeoDropdown: React.FC<BangladeshGeoDropdownProps> = ({
  initialDivision = '',
  initialDistrict = '',
  initialUpazila = '',
  onChange,
  required = false,
  className = ''
}) => {
  const initialDivItem = BANGLADESH_GEO_DATA.divisions_en.find(
    d => d.title.toLowerCase() === (initialDivision || '').toLowerCase()
  );

  const [selectedDivisionVal, setSelectedDivisionVal] = useState<string>(
    initialDivItem ? String(initialDivItem.value) : ''
  );
  const [selectedDivisionTitle, setSelectedDivisionTitle] = useState<string>(
    initialDivItem ? initialDivItem.title : initialDivision || ''
  );

  const availableDistricts: GeoItem[] = sortByLabel(
    selectedDivisionVal ? BANGLADESH_GEO_DATA.districts_en[selectedDivisionVal] || [] : [],
    (item) => item.title
  );

  const initialDistItem = availableDistricts.find(
    d => d.title.toLowerCase() === (initialDistrict || '').toLowerCase()
  );

  const [selectedDistrictVal, setSelectedDistrictVal] = useState<string>(
    initialDistItem ? String(initialDistItem.value) : ''
  );
  const [selectedDistrictTitle, setSelectedDistrictTitle] = useState<string>(
    initialDistItem ? initialDistItem.title : initialDistrict || ''
  );

  const availableUpazilas: GeoItem[] = sortByLabel(
    selectedDistrictVal ? BANGLADESH_GEO_DATA.upazilas_en[selectedDistrictVal] || [] : [],
    (item) => item.title
  );

  const initialUpazilaItem = availableUpazilas.find(
    u => u.title.toLowerCase() === (initialUpazila || '').toLowerCase()
  );

  const [selectedUpazilaVal, setSelectedUpazilaVal] = useState<string>(
    initialUpazilaItem ? String(initialUpazilaItem.value) : ''
  );
  const [selectedUpazilaTitle, setSelectedUpazilaTitle] = useState<string>(
    initialUpazilaItem ? initialUpazilaItem.title : initialUpazila || ''
  );

  const triggerChange = (div: string, dist: string, upz: string) => {
    onChange({
      division: div,
      district: dist,
      upazila: upz,
      union_name: ''
    });
  };

  const handleDivisionChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
    const val = e.target.value;
    const item = BANGLADESH_GEO_DATA.divisions_en.find(d => String(d.value) === val);
    const divTitle = item ? item.title : '';

    setSelectedDivisionVal(val);
    setSelectedDivisionTitle(divTitle);
    setSelectedDistrictVal('');
    setSelectedDistrictTitle('');
    setSelectedUpazilaVal('');
    setSelectedUpazilaTitle('');
    triggerChange(divTitle, '', '');
  };

  const handleDistrictChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
    const val = e.target.value;
    const item = availableDistricts.find(d => String(d.value) === val);
    const distTitle = item ? item.title : '';

    setSelectedDistrictVal(val);
    setSelectedDistrictTitle(distTitle);
    setSelectedUpazilaVal('');
    setSelectedUpazilaTitle('');
    triggerChange(selectedDivisionTitle, distTitle, '');
  };

  const handleUpazilaChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
    const val = e.target.value;
    const item = availableUpazilas.find(u => String(u.value) === val);
    const upzTitle = item ? item.title : '';

    setSelectedUpazilaVal(val);
    setSelectedUpazilaTitle(upzTitle);
    triggerChange(selectedDivisionTitle, selectedDistrictTitle, upzTitle);
  };

  return (
    <div className={`space-y-3 ${className}`}>
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <div>
          <label className="block text-[11px] font-medium text-slate-400 mb-1">
            Division {required && '*'}
          </label>
          <div className="relative">
            <select
              value={selectedDivisionVal}
              onChange={handleDivisionChange}
              required={required}
              className="w-full appearance-none bg-slate-900 border border-slate-800 rounded-lg px-3 py-2 pr-8 text-xs text-white focus:outline-none focus:border-brand-500/60"
            >
              <option value="">Select division</option>
              {sortByLabel(BANGLADESH_GEO_DATA.divisions_en, (div) => div.title).map(div => (
                <option key={div.value} value={div.value}>
                  {div.title}
                </option>
              ))}
            </select>
            <ChevronDown className="w-3.5 h-3.5 text-slate-500 absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          </div>
        </div>

        <div>
          <label className="block text-[11px] font-medium text-slate-400 mb-1">
            District {required && '*'}
          </label>
          <div className="relative">
            <select
              value={selectedDistrictVal}
              onChange={handleDistrictChange}
              disabled={!selectedDivisionVal}
              required={required && Boolean(selectedDivisionVal)}
              className="w-full appearance-none bg-slate-900 border border-slate-800 rounded-lg px-3 py-2 pr-8 text-xs text-white focus:outline-none focus:border-brand-500/60 disabled:opacity-40 disabled:cursor-not-allowed"
            >
              <option value="">
                {selectedDivisionVal ? 'Select district' : 'Choose division first'}
              </option>
              {availableDistricts.map(dist => (
                <option key={dist.value} value={dist.value}>
                  {dist.title}
                </option>
              ))}
            </select>
            <ChevronDown className="w-3.5 h-3.5 text-slate-500 absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          </div>
        </div>

        <div>
          <label className="block text-[11px] font-medium text-slate-400 mb-1">
            Subdistrict {required && '*'}
          </label>
          <div className="relative">
            <select
              value={selectedUpazilaVal}
              onChange={handleUpazilaChange}
              disabled={!selectedDistrictVal}
              required={required && Boolean(selectedDistrictVal)}
              className="w-full appearance-none bg-slate-900 border border-slate-800 rounded-lg px-3 py-2 pr-8 text-xs text-white focus:outline-none focus:border-brand-500/60 disabled:opacity-40 disabled:cursor-not-allowed"
            >
              <option value="">
                {selectedDistrictVal ? 'Select subdistrict' : 'Choose district first'}
              </option>
              {availableUpazilas.map(upz => (
                <option key={upz.value} value={upz.value}>
                  {upz.title}
                </option>
              ))}
            </select>
            <ChevronDown className="w-3.5 h-3.5 text-slate-500 absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          </div>
        </div>
      </div>
    </div>
  );
};
