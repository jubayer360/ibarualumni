import React, { useState, useRef } from 'react';
import { Briefcase, Building2, MapPin, Plus, Sparkles, Check, HelpCircle, X, Upload } from 'lucide-react';
import { AlumniProfile, Organization, Industry } from '../../../types/database.types';
import { sortByLabel } from '../../../lib/sort-alpha';
import { organizationService } from '../../../services/organization-service';
import { BangladeshGeoDropdown } from '../../shared/BangladeshGeoDropdown';
import { CompanyLogo } from '../../shared/CompanyLogo';

interface CurrentPositionSectionProps {
  profile: Partial<AlumniProfile>;
  jobFunction?: string;
  onChange: (updates: Partial<AlumniProfile>) => void;
  onJobFunctionChange: (fn: string) => void;
}

export const CurrentPositionSection: React.FC<CurrentPositionSectionProps> = ({
  profile,
  jobFunction = '',
  onChange,
  onJobFunctionChange
}) => {
  const [showRequestOrgModal, setShowRequestOrgModal] = useState(false);
  const [newOrgName, setNewOrgName] = useState('');
  const [newOrgIndustry, setNewOrgIndustry] = useState('');
  const [newOrgCountry, setNewOrgCountry] = useState('Bangladesh');
  const [newOrgWebsite, setNewOrgWebsite] = useState('');
  const [newOrgLogoUrl, setNewOrgLogoUrl] = useState('');
  const [newOrgLogoTab, setNewOrgLogoTab] = useState<'upload' | 'url'>('upload');
  const [orgCreatedNotice, setOrgCreatedNotice] = useState('');
  const newOrgFileInputRef = useRef<HTMLInputElement>(null);

  const organizations = organizationService.getAllOrganizations();
  const industries = organizationService.getAllIndustries();

  const handleOrgSelect = (e: React.ChangeEvent<HTMLSelectElement>) => {
    const val = e.target.value;
    if (val === '__REQUEST_NEW__') {
      setShowRequestOrgModal(true);
      return;
    }
    const foundOrg = organizations.find(o => o.id === val);
    if (foundOrg) {
      onChange({
        current_organization_id: foundOrg.id,
        current_organization_name: foundOrg.name
      });
    } else {
      onChange({
        current_organization_id: undefined,
        current_organization_name: undefined
      });
    }
  };

  const handleCreateNewOrg = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newOrgName.trim() || !newOrgIndustry) return;

    const newOrg = organizationService.createOrganization({
      name: newOrgName.trim(),
      normalized_name: newOrgName.trim().toLowerCase(),
      slug: newOrgName.trim().toLowerCase().replace(/[^a-z0-9]/g, '-'),
      industry_id: newOrgIndustry,
      country: newOrgCountry.trim() || 'Bangladesh',
      headquarters_city: '',
      website: newOrgWebsite.trim() || undefined,
      logo_url: newOrgLogoUrl.trim() || undefined,
      logo_path: newOrgLogoUrl.trim() || undefined,
      is_active: true,
      is_verified: false
    });

    onChange({
      current_organization_id: newOrg.id,
      current_organization_name: newOrg.name
    });

    setOrgCreatedNotice(`Organization "${newOrg.name}" requested and added to your profile!`);
    setShowRequestOrgModal(false);
    setNewOrgName('');
    setNewOrgWebsite('');
    setNewOrgLogoUrl('');
    setTimeout(() => setOrgCreatedNotice(''), 4000);
  };

  const JOB_FUNCTIONS = [
    'Brand Management',
    'Marketing & Growth',
    'Product Management',
    'Commercial Strategy',
    'Corporate Finance',
    'Investment Banking',
    'Supply Chain & Operations',
    'Software & Data Engineering',
    'Management Consulting',
    'Human Resources & Talent',
    'General Management & C-Suite'
  ];

  return (
    <div className="space-y-6 animate-in fade-in duration-200">
      <div>
        <h3 className="text-base font-bold text-white flex items-center gap-2">
          <Briefcase className="w-4 h-4 text-blue-400" />
          <span>Current Position</span>
        </h3>
        <p className="text-xs text-slate-400 mt-1">
          Your current primary organization and professional role highlighted across the IBA network.
        </p>
      </div>

      {orgCreatedNotice && (
        <div className="p-3 rounded-xl bg-emerald-500/15 border border-emerald-500/30 text-emerald-300 text-xs flex items-center gap-2">
          <Check className="w-4 h-4 text-emerald-400 flex-shrink-0" />
          <span>{orgCreatedNotice}</span>
        </div>
      )}

      {/* Organization Selection from Canonical Database */}
      <div className="bg-slate-900/60 border border-slate-800 rounded-xl p-4 space-y-3">
        <div>
          <label className="block text-xs font-semibold text-slate-300 mb-1.5 flex items-center justify-between">
            <span>Current Organization</span>
            <span className="text-[11px] text-blue-400">Canonical Database</span>
          </label>
          <select
            value={profile.current_organization_id || ''}
            onChange={handleOrgSelect}
            className="w-full bg-slate-950/80 border border-slate-800 rounded-xl px-3.5 py-2.5 text-sm text-white focus:outline-none focus:border-blue-500/60 cursor-pointer"
          >
            <option value="">Select organization from IBA registry...</option>
            {sortByLabel(organizations, (org) => org.name).map(org => (
              <option key={org.id} value={org.id}>
                {org.country?.trim() ? `${org.name} (${org.country.trim()})` : org.name}
              </option>
            ))}
            <option value="__REQUEST_NEW__">+ Can't find your organization? Request New...</option>
          </select>
        </div>

        <div className="flex items-center justify-between text-xs text-slate-400 pt-1 border-t border-slate-800/60">
          <span>Can't find your organization in the list?</span>
          <button
            type="button"
            onClick={() => setShowRequestOrgModal(true)}
            className="text-blue-400 hover:text-blue-300 font-medium hover:underline inline-flex items-center gap-1 cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Request New Organization</span>
          </button>
        </div>
      </div>

      {/* Job Title */}
      <div>
        <label className="block text-xs font-semibold text-slate-300 mb-1.5">
          Job Title / Designation
        </label>
        <input
          type="text"
          value={profile.current_job_title || ''}
          onChange={(e) => onChange({ current_job_title: e.target.value })}
          placeholder="e.g. Marketing Manager or Senior Vice President"
          className="w-full bg-slate-950/80 border border-slate-800 rounded-xl px-3.5 py-2.5 text-sm text-white placeholder-slate-600 focus:outline-none focus:border-blue-500/60"
        />
        <p className="text-[11px] text-slate-500 mt-1">
          Your current title in your organization.
        </p>
      </div>

      {/* Job Function & Industry */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div>
          <label className="block text-xs font-semibold text-slate-300 mb-1.5">
            Functional Discipline
          </label>
          <select
            value={jobFunction}
            onChange={(e) => onJobFunctionChange(e.target.value)}
            className="w-full bg-slate-950/80 border border-slate-800 rounded-xl px-3.5 py-2.5 text-sm text-white focus:outline-none focus:border-blue-500/60 cursor-pointer"
          >
            <option value="">Select discipline...</option>
            {sortByLabel(JOB_FUNCTIONS, (fn) => fn).map(fn => (
              <option key={fn} value={fn}>{fn}</option>
            ))}
          </select>
        </div>

        <div>
          <label className="block text-xs font-semibold text-slate-300 mb-1.5">
            Industry Classification
          </label>
          <select
            defaultValue=""
            className="w-full bg-slate-950/80 border border-slate-800 rounded-xl px-3.5 py-2.5 text-sm text-white focus:outline-none focus:border-blue-500/60 cursor-pointer"
          >
            <option value="">Select Industry</option>
            {sortByLabel(industries, (ind) => ind.name).map(ind => (
              <option key={ind.id} value={ind.id}>{ind.name}</option>
            ))}
          </select>
        </div>
      </div>

      {/* Location (City + Country) */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div>
          <label className="block text-xs font-semibold text-slate-300 mb-1.5">
            City / Metropolitan Area
          </label>
          <input
            type="text"
            value={profile.location_city || ''}
            onChange={(e) => onChange({ location_city: e.target.value })}
            placeholder="e.g. Dhaka, Rajshahi or Singapore"
            className="w-full bg-slate-950/80 border border-slate-800 rounded-xl px-3.5 py-2.5 text-sm text-white placeholder-slate-600 focus:outline-none focus:border-blue-500/60"
          />
        </div>

        <div>
          <label className="block text-xs font-semibold text-slate-300 mb-1.5">
            Country
          </label>
          <input
            type="text"
            value={profile.location_country || ''}
            onChange={(e) => onChange({ location_country: e.target.value })}
            placeholder="e.g. Bangladesh or Singapore"
            className="w-full bg-slate-950/80 border border-slate-800 rounded-xl px-3.5 py-2.5 text-sm text-white placeholder-slate-600 focus:outline-none focus:border-blue-500/60"
          />
        </div>
      </div>

      {(!profile.location_country || profile.location_country === 'Bangladesh') && (
        <div>
          <span className="block text-xs font-semibold text-slate-300 mb-1.5">Home district</span>
          <BangladeshGeoDropdown
            initialDivision={profile.division}
            initialDistrict={profile.district}
            initialUpazila={profile.upazila}
            onChange={(geo) => onChange({
              division: geo.division,
              district: geo.district,
              upazila: geo.upazila,
              union_name: '',
              location_city: geo.district || profile.location_city
            })}
          />
        </div>
      )}

      {/* Request New Organization Modal */}
      {showRequestOrgModal && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-[#070D1F] border border-blue-500/30 rounded-2xl p-6 max-w-md w-full shadow-2xl relative animate-in fade-in zoom-in-95 duration-150">
            <button
              onClick={() => setShowRequestOrgModal(false)}
              className="absolute top-4 right-4 text-slate-400 hover:text-white"
            >
              <X className="w-5 h-5" />
            </button>

            <div className="flex items-center gap-2 mb-4">
              <div className="w-8 h-8 rounded-lg bg-blue-500/10 border border-blue-500/30 flex items-center justify-center text-blue-400">
                <Building2 className="w-4 h-4" />
              </div>
              <h3 className="text-base font-bold text-white">
                Request New Organization
              </h3>
            </div>

            <p className="text-xs text-slate-400 mb-4">
              Submit your organization to the directory. It will be immediately assigned to your profile and reviewed by IBA administrators for canonical verification.
            </p>

            <form onSubmit={handleCreateNewOrg} className="space-y-3.5">
              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1">
                  Organization Name *
                </label>
                <input
                  type="text"
                  required
                  value={newOrgName}
                  onChange={(e) => setNewOrgName(e.target.value)}
                  placeholder="e.g. Banglalink Digital Communications"
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3.5 py-2 text-sm text-white focus:outline-none focus:border-blue-500"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1">
                  Industry Classification *
                </label>
                <select
                  required
                  value={newOrgIndustry}
                  onChange={(e) => setNewOrgIndustry(e.target.value)}
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3.5 py-2 text-sm text-white focus:outline-none focus:border-blue-500"
                >
                  <option value="" disabled>Select Industry</option>
                  {sortByLabel(industries, (ind) => ind.name).map(ind => (
                    <option key={ind.id} value={ind.id}>{ind.name}</option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1">
                    Country
                  </label>
                  <input
                    type="text"
                    value={newOrgCountry}
                    onChange={(e) => setNewOrgCountry(e.target.value)}
                    placeholder="Bangladesh"
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3.5 py-2 text-sm text-white focus:outline-none focus:border-blue-500"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1">
                    Website URL
                  </label>
                  <input
                    type="url"
                    value={newOrgWebsite}
                    onChange={(e) => setNewOrgWebsite(e.target.value)}
                    placeholder="https://..."
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3.5 py-2 text-sm text-white focus:outline-none focus:border-blue-500"
                  />
                </div>
              </div>

              {/* Upload Company Logo */}
              <div className="p-3.5 rounded-xl bg-slate-950 border border-slate-800 space-y-2.5">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-slate-300">Company Logo (Optional)</span>
                  <div className="flex items-center gap-1 bg-slate-900 p-0.5 rounded-lg border border-slate-800">
                    <button
                      type="button"
                      onClick={() => setNewOrgLogoTab('upload')}
                      className={`px-2 py-0.5 rounded text-[10px] font-semibold ${
                        newOrgLogoTab === 'upload' ? 'bg-blue-600 text-white' : 'text-slate-400'
                      }`}
                    >
                      Upload File
                    </button>
                    <button
                      type="button"
                      onClick={() => setNewOrgLogoTab('url')}
                      className={`px-2 py-0.5 rounded text-[10px] font-semibold ${
                        newOrgLogoTab === 'url' ? 'bg-blue-600 text-white' : 'text-slate-400'
                      }`}
                    >
                      Image URL
                    </button>
                  </div>
                </div>

                <div className="flex items-center gap-3">
                  <div className="w-12 h-12 rounded-xl bg-white p-1 flex items-center justify-center flex-shrink-0 shadow-sm border border-slate-300">
                    <CompanyLogo companyName={newOrgName || 'Company'} logoUrl={newOrgLogoUrl} size="sm" />
                  </div>

                  <div className="flex-1 min-w-0">
                    {newOrgLogoTab === 'upload' ? (
                      <div>
                        <input
                          type="file"
                          ref={newOrgFileInputRef}
                          accept="image/*"
                          onChange={(e) => {
                            const file = e.target.files?.[0];
                            if (file) {
                              const reader = new FileReader();
                              reader.onload = (ev) => setNewOrgLogoUrl(ev.target?.result as string);
                              reader.readAsDataURL(file);
                            }
                          }}
                          className="hidden"
                        />
                        <button
                          type="button"
                          onClick={() => newOrgFileInputRef.current?.click()}
                          className="w-full flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl border border-dashed border-blue-500/40 hover:border-blue-500 bg-blue-500/10 text-xs font-medium text-blue-300 cursor-pointer"
                        >
                          <Upload className="w-3.5 h-3.5" />
                          <span>{newOrgLogoUrl ? 'Change Uploaded Logo' : 'Upload Logo from Device'}</span>
                        </button>
                      </div>
                    ) : (
                      <input
                        type="url"
                        value={newOrgLogoUrl}
                        onChange={(e) => setNewOrgLogoUrl(e.target.value)}
                        placeholder="https://example.com/logo.png"
                        className="w-full bg-[#070D1F] border border-slate-800 rounded-xl px-3 py-1.5 text-xs text-white placeholder-slate-500"
                      />
                    )}
                  </div>
                </div>
              </div>

              <div className="flex items-center justify-end gap-2 pt-3">
                <button
                  type="button"
                  onClick={() => setShowRequestOrgModal(false)}
                  className="px-4 py-2 rounded-xl border border-slate-800 text-xs font-medium text-slate-400 hover:text-white"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-xs font-semibold shadow-md shadow-blue-600/30"
                >
                  Add & Select Organization
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
