import React, { useState, useEffect } from 'react';
import { MapPin, ChevronDown, Check } from 'lucide-react';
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
  initialUnion = '',
  onChange,
  required = false,
  className = ''
}) => {
  // Find initial Division item
  const initialDivItem = BANGLADESH_GEO_DATA.divisions_en.find(
    d => d.title.toLowerCase() === (initialDivision || '').toLowerCase()
  );

  const [selectedDivisionVal, setSelectedDivisionVal] = useState<string>(
    initialDivItem ? String(initialDivItem.value) : ''
  );
  const [selectedDivisionTitle, setSelectedDivisionTitle] = useState<string>(
    initialDivItem ? initialDivItem.title : initialDivision || ''
  );

  // Available Districts based on Division
  const availableDistricts: GeoItem[] = selectedDivisionVal
    ? BANGLADESH_GEO_DATA.districts_en[selectedDivisionVal] || []
    : [];

  const initialDistItem = availableDistricts.find(
    d => d.title.toLowerCase() === (initialDistrict || '').toLowerCase()
  );

  const [selectedDistrictVal, setSelectedDistrictVal] = useState<string>(
    initialDistItem ? String(initialDistItem.value) : ''
  );
  const [selectedDistrictTitle, setSelectedDistrictTitle] = useState<string>(
    initialDistItem ? initialDistItem.title : initialDistrict || ''
  );

  // Available Upazilas based on District
  const availableUpazilas: GeoItem[] = selectedDistrictVal
    ? BANGLADESH_GEO_DATA.upazilas_en[selectedDistrictVal] || []
    : [];

  const initialUpazilaItem = availableUpazilas.find(
    u => u.title.toLowerCase() === (initialUpazila || '').toLowerCase()
  );

  const [selectedUpazilaVal, setSelectedUpazilaVal] = useState<string>(
    initialUpazilaItem ? String(initialUpazilaItem.value) : ''
  );
  const [selectedUpazilaTitle, setSelectedUpazilaTitle] = useState<string>(
    initialUpazilaItem ? initialUpazilaItem.title : initialUpazila || ''
  );

  // Available Unions based on Upazila
  const availableUnions: GeoItem[] = selectedUpazilaVal
    ? BANGLADESH_GEO_DATA.unions_en[selectedUpazilaVal] || []
    : [];

  const [selectedUnionTitle, setSelectedUnionTitle] = useState<string>(
    initialUnion || ''
  );
  const [isCustomUnion, setIsCustomUnion] = useState<boolean>(
    Boolean(initialUnion && !availableUnions.some(u => u.title.toLowerCase() === initialUnion.toLowerCase()))
  );

  // Notify parent on changes
  const triggerChange = (div: string, dist: string, upz: string, un: string) => {
    onChange({
      division: div,
      district: dist,
      upazila: upz,
      union_name: un
    });
  };

  // Handle Division change
  const handleDivisionChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
    const val = e.target.value;
    const item = BANGLADESH_GEO_DATA.divisions_en.find(d => String(d.value) === val);
    const divTitle = item ? item.title : '';

    setSelectedDivisionVal(val);
    setSelectedDivisionTitle(divTitle);

    // Reset dependent fields
    setSelectedDistrictVal('');
    setSelectedDistrictTitle('');
    setSelectedUpazilaVal('');
    setSelectedUpazilaTitle('');
    setSelectedUnionTitle('');
    setIsCustomUnion(false);

    triggerChange(divTitle, '', '', '');
  };

  // Handle District change
  const handleDistrictChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
    const val = e.target.value;
    const item = availableDistricts.find(d => String(d.value) === val);
    const distTitle = item ? item.title : '';

    setSelectedDistrictVal(val);
    setSelectedDistrictTitle(distTitle);

    // Reset dependent fields
    setSelectedUpazilaVal('');
    setSelectedUpazilaTitle('');
    setSelectedUnionTitle('');
    setIsCustomUnion(false);

    triggerChange(selectedDivisionTitle, distTitle, '', '');
  };

  // Handle Upazila change
  const handleUpazilaChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
    const val = e.target.value;
    const item = availableUpazilas.find(u => String(u.value) === val);
    const upzTitle = item ? item.title : '';

    setSelectedUpazilaVal(val);
    setSelectedUpazilaTitle(upzTitle);

    // Reset union
    setSelectedUnionTitle('');
    setIsCustomUnion(false);

    triggerChange(selectedDivisionTitle, selectedDistrictTitle, upzTitle, '');
  };

  // Handle Union change
  const handleUnionSelect = (e: React.ChangeEvent<HTMLSelectElement>) => {
    const val = e.target.value;
    if (val === '__CUSTOM__') {
      setIsCustomUnion(true);
      setSelectedUnionTitle('');
      triggerChange(selectedDivisionTitle, selectedDistrictTitle, selectedUpazilaTitle, '');
    } else {
      setIsCustomUnion(false);
      setSelectedUnionTitle(val);
      triggerChange(selectedDivisionTitle, selectedDistrictTitle, selectedUpazilaTitle, val);
    }
  };

  const handleCustomUnionInput = (e: React.ChangeEvent<HTMLInputElement>) => {
    const val = e.target.value;
    setSelectedUnionTitle(val);
    triggerChange(selectedDivisionTitle, selectedDistrictTitle, selectedUpazilaTitle, val);
  };

  return (
    <div className={`space-y-3 ${className}`}>
      <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-300">
        <MapPin className="w-3.5 h-3.5 text-blue-400" />
        <span>Bangladesh Geographic Origin / Hometown</span>
        {required && <span className="text-rose-400">*</span>}
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
        {/* 1. Division Dropdown */}
        <div>
          <label className="block text-[11px] font-medium text-slate-400 mb-1">
            Division (বিভাগ) {required && '*'}
          </label>
          <div className="relative">
            <select
              value={selectedDivisionVal}
              onChange={handleDivisionChange}
              required={required}
              className="w-full appearance-none bg-slate-900 border border-slate-800 rounded-lg px-3 py-2 pr-8 text-xs text-white focus:outline-none focus:border-blue-500/60"
            >
              <option value="">Select Division</option>
              {BANGLADESH_GEO_DATA.divisions_en.map(div => (
                <option key={div.value} value={div.value}>
                  {div.title}
                </option>
              ))}
            </select>
            <ChevronDown className="w-3.5 h-3.5 text-slate-500 absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          </div>
        </div>

        {/* 2. Zila / District Dropdown (Conditional on Division) */}
        <div>
          <label className="block text-[11px] font-medium text-slate-400 mb-1">
            Zila / District (জেলা) {required && '*'}
          </label>
          <div className="relative">
            <select
              value={selectedDistrictVal}
              onChange={handleDistrictChange}
              disabled={!selectedDivisionVal}
              required={required && Boolean(selectedDivisionVal)}
              className="w-full appearance-none bg-slate-900 border border-slate-800 rounded-lg px-3 py-2 pr-8 text-xs text-white focus:outline-none focus:border-blue-500/60 disabled:opacity-40 disabled:cursor-not-allowed"
            >
              <option value="">
                {selectedDivisionVal ? 'Select Zila / District' : 'Choose Division first'}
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

        {/* 3. Upazila Dropdown (Conditional on District) */}
        <div>
          <label className="block text-[11px] font-medium text-slate-400 mb-1">
            Upazila / Thana (উপজেলা) {required && '*'}
          </label>
          <div className="relative">
            <select
              value={selectedUpazilaVal}
              onChange={handleUpazilaChange}
              disabled={!selectedDistrictVal}
              required={required && Boolean(selectedDistrictVal)}
              className="w-full appearance-none bg-slate-900 border border-slate-800 rounded-lg px-3 py-2 pr-8 text-xs text-white focus:outline-none focus:border-blue-500/60 disabled:opacity-40 disabled:cursor-not-allowed"
            >
              <option value="">
                {selectedDistrictVal ? 'Select Upazila' : 'Choose Zila first'}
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

        {/* 4. Union / Ward Dropdown (Conditional on Upazila) */}
        <div>
          <label className="block text-[11px] font-medium text-slate-400 mb-1">
            Union / Ward (ইউনিয়ন / ওয়ার্ড)
          </label>
          {isCustomUnion || availableUnions.length === 0 ? (
            <div className="relative">
              <input
                type="text"
                value={selectedUnionTitle}
                onChange={handleCustomUnionInput}
                disabled={!selectedUpazilaVal}
                placeholder={selectedUpazilaVal ? 'Enter Union or Ward name' : 'Choose Upazila first'}
                className="w-full bg-slate-900 border border-slate-800 rounded-lg px-3 py-2 text-xs text-white placeholder-slate-600 focus:outline-none focus:border-blue-500/60 disabled:opacity-40 disabled:cursor-not-allowed"
              />
              {availableUnions.length > 0 && (
                <button
                  type="button"
                  onClick={() => setIsCustomUnion(false)}
                  className="text-[10px] text-blue-400 hover:underline mt-1 block"
                >
                  ← Select from list
                </button>
              )}
            </div>
          ) : (
            <div className="relative">
              <select
                value={selectedUnionTitle}
                onChange={handleUnionSelect}
                disabled={!selectedUpazilaVal}
                className="w-full appearance-none bg-slate-900 border border-slate-800 rounded-lg px-3 py-2 pr-8 text-xs text-white focus:outline-none focus:border-blue-500/60 disabled:opacity-40 disabled:cursor-not-allowed"
              >
                <option value="">
                  {selectedUpazilaVal ? 'Select Union' : 'Choose Upazila first'}
                </option>
                {availableUnions.map(un => (
                  <option key={un.value} value={un.title}>
                    {un.title}
                  </option>
                ))}
                <option value="__CUSTOM__">+ Other / Custom Union or Ward</option>
              </select>
              <ChevronDown className="w-3.5 h-3.5 text-slate-500 absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            </div>
          )}
        </div>
      </div>

      {/* Selected Location Summary Breadcrumb */}
      {(selectedDivisionTitle || selectedDistrictTitle || selectedUpazilaTitle || selectedUnionTitle) && (
        <div className="flex items-center gap-1.5 text-[11px] font-mono text-blue-300 bg-blue-500/10 border border-blue-500/20 px-3 py-1.5 rounded-lg">
          <Check className="w-3.5 h-3.5 text-emerald-400 flex-shrink-0" />
          <span>Selected Location:</span>
          <span className="font-semibold text-white">
            {[selectedUnionTitle, selectedUpazilaTitle, selectedDistrictTitle, selectedDivisionTitle]
              .filter(Boolean)
              .join(', ')}
          </span>
        </div>
      )}
    </div>
  );
};
