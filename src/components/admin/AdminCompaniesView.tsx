import React, { useState, useEffect, useRef } from 'react';
import { CompanyRequestsPanel } from './CompanyRequestsPanel';
import { 
  Search, 
  Building2, 
  Plus, 
  Edit3, 
  Trash2, 
  X, 
  Check, 
  ExternalLink, 
  MapPin, 
  AlertCircle,
  Upload,
  Image as ImageIcon,
  Link as LinkIcon,
  CheckCircle2} from 'lucide-react';
import { sortByLabel } from '../../lib/sort-alpha';
import { compressLogo } from '../../lib/compress-image';
import { organizationService } from '../../services/organization-service';
import { profileService } from '../../services/profile-service';
import { Organization} from '../../types/database.types';
import { CompanyLogo } from '../shared/CompanyLogo';
import { ModalPortal } from '../shared/ModalPortal';
import { SavedDialog } from '../shared/SavedDialog';

export const AdminCompaniesView: React.FC<{
  /** When set, the Add Company form opens with this name filled in. */
  initialAddName?: string;
  onInitialAddHandled?: () => void;
}> = ({ initialAddName, onInitialAddHandled }) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedIndustry, setSelectedIndustry] = useState<string>('all');
  const [, setTick] = useState(0);

  // Modal States
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [editingOrg, setEditingOrg] = useState<Organization | null>(null);
  const [deleteConfirmId, setDeleteConfirmId] = useState<string | null>(null);
  const [quickLogoOrg, setQuickLogoOrg] = useState<Organization | null>(null);

  // Form State
  const [formName, setFormName] = useState('');
  const [formSlug, setFormSlug] = useState('');
  const [formIndustryId, setFormIndustryId] = useState('');
  const [formCountry, setFormCountry] = useState('Bangladesh');
  const [formWebsite, setFormWebsite] = useState('');
  const [formDescription, setFormDescription] = useState('');
  const [formIsActive, setFormIsActive] = useState(true);
  const [formLogoUrl, setFormLogoUrl] = useState('');
  const [formLogoTab, setFormLogoTab] = useState<'upload' | 'url'>('upload');
  const [formError, setFormError] = useState('');
  const [actionError, setActionError] = useState('');
  const [isSaving, setIsSaving] = useState(false);
  const [uploadSuccessMessage, setUploadSuccessMessage] = useState('');
  const [savedNote, setSavedNote] = useState<{ title: string; message: string } | null>(null);

  // Quick Logo Modal State
  const [quickLogoInput, setQuickLogoInput] = useState('');
  const [quickLogoTab, setQuickLogoTab] = useState<'upload' | 'url'>('upload');
  const [quickLogoError, setQuickLogoError] = useState('');

  // Auto-slug generation flag
  const [isSlugManuallyEdited, setIsSlugManuallyEdited] = useState(false);
  const [requestsTick, setRequestsTick] = useState(0);

  // Hidden file inputs
  const fileInputRef = useRef<HTMLInputElement>(null);
  const quickFileInputRef = useRef<HTMLInputElement>(null);

  // Subscribe to organizationService reactive updates
  useEffect(() => {
    return organizationService.subscribe(() => setTick(t => t + 1));
  }, []);

  const orgs = organizationService.getAllOrganizations();
  const industries = organizationService.getAllIndustries();

  // Handle open add modal
  const handleOpenAddModal = () => {
    setFormName('');
    setFormSlug('');
    setFormIndustryId('');
    setFormCountry('Bangladesh');
    setFormWebsite('');
    setFormDescription('');
    setFormLogoUrl('');
    setFormIsActive(true);
    setFormError('');
    setUploadSuccessMessage('');
    setIsSlugManuallyEdited(false);
    setIsAddModalOpen(true);
  };

  // Handle open edit modal
  const handleOpenEditModal = (org: Organization) => {
    setEditingOrg(org);
    setFormName(org.name);
    setFormSlug(org.slug);
    setFormIndustryId(org.industry_id || '');
    setFormCountry(org.country || '');
    setFormWebsite(org.website || org.website_url || '');
    setFormDescription(org.description || '');
    setFormLogoUrl(org.logo_url || '');
    setFormIsActive(org.is_active ?? true);
    setFormError('');
    setUploadSuccessMessage('');
    setIsSlugManuallyEdited(true);
  };

  // Handle open quick logo modal
  const handleOpenQuickLogoModal = (org: Organization) => {
    setQuickLogoOrg(org);
    setQuickLogoInput(org.logo_url || '');
    setQuickLogoError('');
  };

  const handleAddRequestedCompany = (name: string) => {
    handleOpenAddModal();
    setFormName(name);
    setFormSlug(name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, ''));
  };

  useEffect(() => {
    if (!initialAddName) return;
    handleAddRequestedCompany(initialAddName);
    onInitialAddHandled?.();
  }, [initialAddName]);

  const handleNameChange = (val: string) => {
    setFormName(val);
    if (!isSlugManuallyEdited) {
      const generated = val
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-+|-+$/g, '');
      setFormSlug(generated);
    }
  };

  // File Upload Handlers (shrinks the image and returns it as a data URL)
  const processImageFile = (file: File, callback: (base64: string) => void, errorCallback: (err: string) => void) => {
    compressLogo(file)
      .then(callback)
      .catch((err) => errorCallback(err instanceof Error ? err.message : 'Failed to read image file. Please try again.'));
  };

  const handleLogoFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    processImageFile(
      file,
      (base64) => {
        setFormLogoUrl(base64);
        setFormError('');
        setUploadSuccessMessage('Logo image loaded successfully!');
        setTimeout(() => setUploadSuccessMessage(''), 3000);
      },
      (err) => setFormError(err)
    );
  };

  const handleQuickLogoFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    processImageFile(
      file,
      (base64) => {
        setQuickLogoInput(base64);
        setQuickLogoError('');
      },
      (err) => setQuickLogoError(err)
    );
  };

  const handleSaveCompany = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError('');

    if (!formName.trim()) {
      setFormError('Company name is required.');
      return;
    }
    if (!formIndustryId) {
      setFormError('Industry is required.');
      return;
    }

    // Same rule Supabase applies, so "Bkash" and "bkash" count as one slug.
    const slug = (formSlug.trim() || formName)
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '');

    // Check against Supabase, not this browser's cache, so a deleted company never blocks its slug.
    setIsSaving(true);
    await organizationService.refreshFromSupabase();
    setIsSaving(false);
    const existing = organizationService.getAllOrganizations().find((org) => org.slug === slug);
    if (existing && (!editingOrg || existing.id !== editingOrg.id)) {
      setFormError(`A company with slug "${slug}" already exists.`);
      return;
    }

    setIsSaving(true);
    let savedId = editingOrg?.id || '';
    const createdNew = !editingOrg;
    try {
      if (editingOrg) {
        organizationService.updateOrganization(editingOrg.id, {
          name: formName.trim(),
          slug,
          industry_id: formIndustryId,
          headquarters_city: '',
          country: formCountry.trim(),
          website: formWebsite.trim() || undefined,
          website_url: formWebsite.trim() || undefined,
          description: formDescription.trim() || undefined,
          logo_url: formLogoUrl.trim() || undefined,
          logo_path: formLogoUrl.trim() || undefined,
          is_active: formIsActive
        });
      } else {
        savedId = organizationService.createOrganization({
          name: formName.trim(),
          normalized_name: formName.trim().toLowerCase(),
          slug,
          industry_id: formIndustryId,
          headquarters_city: '',
          country: formCountry.trim(),
          website: formWebsite.trim() || undefined,
          website_url: formWebsite.trim() || undefined,
          description: formDescription.trim() || undefined,
          logo_url: formLogoUrl.trim() || undefined,
          logo_path: formLogoUrl.trim() || undefined,
          is_active: formIsActive,
          is_verified: true
        }).id;
      }

      await organizationService.whenSettled(savedId);
      setEditingOrg(null);
      setIsAddModalOpen(false);
      setRequestsTick((tick) => tick + 1);
      setSavedNote({
        title: createdNew ? 'Company added' : 'Changes saved',
        message: `${formName.trim()} is up to date.`,
      });
    } catch (err: any) {
      if (createdNew && savedId) organizationService.discardLocal(savedId);
      setFormError(err?.message || 'Could not upload the company to Supabase.');
    } finally {
      setIsSaving(false);
    }
  };

  const handleSaveQuickLogo = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!quickLogoOrg) return;

    setIsSaving(true);
    setQuickLogoError('');
    organizationService.updateOrganization(quickLogoOrg.id, {
      logo_url: quickLogoInput.trim() || undefined,
      logo_path: quickLogoInput.trim() || undefined
    });
    try {
      await organizationService.whenSettled(quickLogoOrg.id);
      setQuickLogoOrg(null);
      setSavedNote({ title: 'Logo updated', message: `${quickLogoOrg.name} now shows the new logo.` });
    } catch (err: any) {
      setQuickLogoError(err?.message || 'Could not upload the logo to Supabase.');
    } finally {
      setIsSaving(false);
    }
  };

  const handleDeleteCompany = async (id: string) => {
    setActionError('');
    const name = organizationService.getOrganizationById(id)?.name || 'The company';
    organizationService.deleteOrganization(id);
    try {
      await organizationService.whenSettled(id);
      setDeleteConfirmId(null);
      setSavedNote({ title: 'Company deleted', message: `${name} was removed from the directory.` });
    } catch (err: any) {
      setActionError(err?.message || 'Could not delete the company from Supabase.');
      setDeleteConfirmId(null);
    }
  };

  const filtered = orgs.filter(o => {
    const matchesSearch = 
      o.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      o.slug.toLowerCase().includes(searchQuery.toLowerCase()) ||
      (o.country && o.country.toLowerCase().includes(searchQuery.toLowerCase()));
    
    const matchesIndustry = selectedIndustry === 'all' || o.industry_id === selectedIndustry;
    return matchesSearch && matchesIndustry;
  });

  return (
    <div className="bg-[#0F0F11]/90 border border-brand-500/20 rounded-2xl p-6 backdrop-blur-md shadow-lg animate-in fade-in duration-200">
      {/* Header bar with Add Company CTA */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6">
        <div>
          <h2 className="text-xl font-bold text-white tracking-tight flex items-center gap-2">
            <span>Organizations & Employers</span>
            <span className="text-xs px-2 py-0.5 rounded-full bg-brand-500/10 text-brand-400 border border-brand-500/20 font-mono">
              Live Dynamic Directory
            </span>
          </h2>
          <p className="text-xs text-slate-400 mt-0.5">
            Canonical enterprise entities and employer partners ({orgs.length} total). New companies upload to Supabase immediately.
          </p>
          {actionError && (
            <p className="text-xs text-red-300 mt-2">{actionError}</p>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-3">
          {/* Industry Filter */}
          <select
            value={selectedIndustry}
            onChange={(e) => setSelectedIndustry(e.target.value)}
            className="bg-[#141416]/70 border border-slate-800 text-xs text-slate-300 rounded-xl px-3 py-2 focus:outline-none focus:border-brand-500 cursor-pointer"
          >
            <option value="all">All Industries ({orgs.length})</option>
            {sortByLabel(industries, (ind) => ind.name).map(ind => (
              <option key={ind.id} value={ind.id}>
                {ind.name}
              </option>
            ))}
          </select>

          {/* Search Input */}
          <div className="relative w-full sm:w-60">
            <Search className="w-4 h-4 text-slate-500 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              placeholder="Search organizations..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full bg-[#141416]/70 border border-slate-800 focus:border-brand-500 rounded-xl pl-10 pr-4 py-2 text-xs text-white placeholder-slate-500 focus:outline-none transition-colors"
            />
          </div>

          {/* ADD COMPANY BUTTON */}
          <button
            onClick={handleOpenAddModal}
            className="flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-semibold bg-[#157F4A] hover:bg-[#11663C] text-white shadow-lg shadow-brand-600/30 transition-all hover:scale-105 active:scale-95 cursor-pointer whitespace-nowrap"
          >
            <Plus className="w-4 h-4 stroke-[2.5]" />
            <span>Add Company</span>
          </button>
        </div>
      </div>

      <div className="mb-6 empty:hidden">
        <CompanyRequestsPanel onAddCompany={handleAddRequestedCompany} refreshKey={requestsTick} />
      </div>

      {/* Organizations Table */}
      <div className="overflow-x-auto">
        <table className="w-full text-left border-collapse">
          <thead>
            <tr className="border-b border-slate-800 text-[11px] font-mono uppercase tracking-wider text-slate-400">
              <th className="py-3 px-3">Company & Logo</th>
              <th className="py-3 px-3">Industry</th>
              <th className="py-3 px-3">Country</th>
              <th className="py-3 px-3">Alumni Count</th>
              <th className="py-3 px-3">Slug</th>
              <th className="py-3 px-3 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-800/60 text-xs">
            {filtered.length === 0 ? (
              <tr>
                <td colSpan={6} className="py-10 text-center text-slate-500">
                  <Building2 className="w-8 h-8 text-slate-600 mx-auto mb-2" />
                  <p className="text-sm font-medium text-slate-300">No organizations found</p>
                  <p className="text-xs text-slate-500 mt-1">Try another search term or click "Add Company" to register a new one.</p>
                </td>
              </tr>
            ) : (
              filtered.map((o) => {
                const count = profileService.getAlumniByOrganization(o.id).length;
                const industry = industries.find(i => i.id === o.industry_id);

                return (
                  <tr key={o.id} className="hover:bg-slate-900/40 transition-colors group">
                    <td className="py-3 px-3">
                      <div className="flex items-center gap-3">
                        {/* Company Logo with hover Quick Upload option */}
                        <div 
                          onClick={() => handleOpenQuickLogoModal(o)}
                          title="Click to Upload or Change Company Logo"
                          className="w-9 h-9 rounded-xl bg-white p-1 flex items-center justify-center flex-shrink-0 shadow-xs border border-slate-200/30 relative cursor-pointer group/logo hover:ring-2 hover:ring-brand-500 transition-all"
                        >
                          <CompanyLogo companyName={o.name} logoUrl={o.logo_url} size="sm" />
                          <div className="absolute inset-0 bg-black/60 rounded-xl flex items-center justify-center opacity-0 group-hover/logo:opacity-100 transition-opacity">
                            <Upload className="w-3.5 h-3.5 text-white" />
                          </div>
                        </div>

                        <div>
                          <div className="flex items-center gap-1.5">
                            <span className="font-semibold text-white block">{o.name}</span>
                            {o.logo_url && (
                              <span className="text-[9px] px-1.5 py-0.2 rounded bg-emerald-500/10 text-emerald-400 border border-emerald-500/20 font-medium">
                                Custom Logo
                              </span>
                            )}
                          </div>
                          {o.website && (
                            <a
                              href={o.website.startsWith('http') ? o.website : `https://${o.website}`}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="text-[10px] text-brand-400 hover:underline flex items-center gap-0.5 mt-0.5"
                            >
                              <span>Website</span>
                              <ExternalLink className="w-2.5 h-2.5" />
                            </a>
                          )}
                        </div>
                      </div>
                    </td>
                    <td className="py-3 px-3 text-slate-400">
                      <span className="inline-block px-2.5 py-1 rounded-lg bg-slate-800/80 text-[11px] text-slate-300 font-medium">
                        {industry?.name || 'Unassigned'}
                      </span>
                    </td>
                    <td className="py-3 px-3 text-slate-400">
                      <div className="flex items-center gap-1 text-[11px]">
                        <MapPin className="w-3 h-3 text-slate-500 flex-shrink-0" />
                        <span>{o.country || '—'}</span>
                      </div>
                    </td>
                    <td className="py-3 px-3">
                      <span className="font-mono text-xs font-semibold text-brand-400">
                        {count} alumni
                      </span>
                    </td>
                    <td className="py-3 px-3 font-mono text-[11px] text-slate-500">
                      {o.slug}
                    </td>
                    <td className="py-3 px-3 text-right">
                      <div className="flex items-center justify-end gap-1.5">
                        {/* Quick Upload Logo Button */}
                        <button
                          onClick={() => handleOpenQuickLogoModal(o)}
                          title="Upload Company Logo"
                          className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-slate-400 hover:text-brand-400 hover:bg-brand-500/10 transition-colors cursor-pointer text-xs font-medium"
                        >
                          <Upload className="w-3.5 h-3.5" />
                          <span className="hidden md:inline">Logo</span>
                        </button>

                        {/* Edit Button */}
                        <button
                          onClick={() => handleOpenEditModal(o)}
                          title="Edit Company Details"
                          className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition-colors cursor-pointer"
                        >
                          <Edit3 className="w-4 h-4" />
                        </button>

                        {/* Delete Button */}
                        <button
                          onClick={() => setDeleteConfirmId(o.id)}
                          title="Delete Company"
                          className="p-1.5 rounded-lg text-slate-400 hover:text-red-400 hover:bg-red-500/10 transition-colors cursor-pointer"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>

      {/* ADD / EDIT COMPANY MODAL WITH LOGO UPLOAD */}
      {(isAddModalOpen || editingOrg) && (
        <ModalPortal>
        <div onMouseDown={(e) => { if (e.target === e.currentTarget) { setIsAddModalOpen(false); setEditingOrg(null); } }} className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-xs animate-overlay-fade">
          <div className="bg-[#0F0F11]/75 border border-brand-500/30 rounded-2xl w-full max-w-lg p-6 shadow-2xl animate-pop-in max-h-[90dvh] overflow-y-auto">
            <div className="flex items-center justify-between pb-4 border-b border-slate-800">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 flex items-center justify-center icon-tile icon-tile--brand">
                  <Building2 className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-base font-bold text-white">
                    {editingOrg ? 'Edit Organization' : 'Add New Organization'}
                  </h3>
                  <p className="text-[11px] text-slate-400">
                    Add canonical company profile and employer branding
                  </p>
                </div>
              </div>
              <button
                onClick={() => {
                  setIsAddModalOpen(false);
                  setEditingOrg(null);
                }}
                className="p-1 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition-colors cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {formError && (
              <div className="mt-4 p-3 rounded-xl bg-red-500/10 border border-red-500/30 text-red-400 text-xs flex items-center gap-2">
                <AlertCircle className="w-4 h-4 flex-shrink-0" />
                <span>{formError}</span>
              </div>
            )}

            {uploadSuccessMessage && (
              <div className="mt-4 p-3 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-emerald-400 text-xs flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 flex-shrink-0" />
                <span>{uploadSuccessMessage}</span>
              </div>
            )}

            <form onSubmit={handleSaveCompany} className="mt-4 space-y-4">
              {/* COMPANY LOGO UPLOAD SECTION */}
              <div className="p-3.5 rounded-xl bg-[#141416]/70 border border-brand-500/20">
                <div className="flex items-center justify-between mb-2">
                  <label className="text-xs font-semibold text-slate-200 flex items-center gap-1.5">
                    <ImageIcon className="w-3.5 h-3.5 text-brand-400" />
                    <span>Company Logo</span>
                  </label>
                  <div className="flex items-center gap-1 bg-slate-900/80 p-0.5 rounded-lg border border-slate-800 text-[10px]">
                    <button
                      type="button"
                      onClick={() => setFormLogoTab('upload')}
                      className={`px-2 py-0.5 rounded-md font-medium transition-colors cursor-pointer ${
                        formLogoTab === 'upload' ? 'bg-brand-600 text-white' : 'text-slate-400 hover:text-slate-200'
                      }`}
                    >
                      Upload File
                    </button>
                    <button
                      type="button"
                      onClick={() => setFormLogoTab('url')}
                      className={`px-2 py-0.5 rounded-md font-medium transition-colors cursor-pointer ${
                        formLogoTab === 'url' ? 'bg-brand-600 text-white' : 'text-slate-400 hover:text-slate-200'
                      }`}
                    >
                      Image URL
                    </button>
                  </div>
                </div>

                <div className="flex items-center gap-4">
                  {/* Current/Preview Logo Box */}
                  <div className="w-16 h-16 rounded-xl bg-white p-1.5 flex flex-col items-center justify-center flex-shrink-0 shadow-sm border border-slate-300/40 relative">
                    <CompanyLogo companyName={formName || 'Company'} logoUrl={formLogoUrl} size="md" />
                    {formLogoUrl && (
                      <button
                        type="button"
                        onClick={() => setFormLogoUrl('')}
                        title="Remove Logo"
                        className="absolute -top-1.5 -right-1.5 w-5 h-5 rounded-full bg-red-600 text-white flex items-center justify-center shadow-md hover:bg-red-700 cursor-pointer"
                      >
                        <X className="w-3 h-3" />
                      </button>
                    )}
                  </div>

                  {/* Input controls based on selected tab */}
                  <div className="flex-1 min-w-0">
                    {formLogoTab === 'upload' ? (
                      <div>
                        <input
                          type="file"
                          ref={fileInputRef}
                          accept="image/*"
                          onChange={handleLogoFileChange}
                          className="hidden"
                        />
                        <button
                          type="button"
                          onClick={() => fileInputRef.current?.click()}
                          className="flex items-center justify-center gap-2 w-full px-3 py-2 rounded-xl border border-dashed border-brand-500/40 hover:border-brand-500 bg-brand-500/5 hover:bg-brand-500/10 text-xs font-medium text-brand-300 transition-colors cursor-pointer"
                        >
                          <Upload className="w-3.5 h-3.5" />
                          <span>{formLogoUrl ? 'Change Uploaded Logo' : 'Upload Logo from Device'}</span>
                        </button>
                        <p className="text-[10px] text-slate-500 mt-1">
                          PNG, JPG, SVG, WebP supported (recommended 256x256 square)
                        </p>
                      </div>
                    ) : (
                      <div>
                        <div className="relative">
                          <LinkIcon className="w-3.5 h-3.5 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                          <input
                            type="url"
                            placeholder="https://example.com/logo.png"
                            value={formLogoUrl}
                            onChange={(e) => setFormLogoUrl(e.target.value)}
                            className="w-full bg-[#0F0F11]/75 border border-slate-800 focus:border-brand-500 rounded-xl pl-9 pr-3 py-1.5 text-xs text-white placeholder-slate-500 focus:outline-none"
                          />
                        </div>
                        <p className="text-[10px] text-slate-500 mt-1">
                          Paste a direct web link to company logo
                        </p>
                      </div>
                    )}
                  </div>
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1">
                  Company Name <span className="text-red-400">*</span>
                </label>
                <input
                  type="text"
                  required
                  placeholder="e.g. British American Tobacco, Unilever"
                  value={formName}
                  onChange={(e) => handleNameChange(e.target.value)}
                  className="w-full bg-[#141416]/70 border border-slate-800 focus:border-brand-500 rounded-xl px-3.5 py-2 text-xs text-white placeholder-slate-500 focus:outline-none"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1">
                    Canonical URL Slug <span className="text-red-400">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. grameenphone"
                    value={formSlug}
                    onChange={(e) => {
                      setIsSlugManuallyEdited(true);
                      setFormSlug(e.target.value.toLowerCase().replace(/[^a-z0-9]+/g, '-'));
                    }}
                    className="w-full bg-[#141416]/70 border border-slate-800 focus:border-brand-500 rounded-xl px-3.5 py-2 text-xs text-white placeholder-slate-500 focus:outline-none font-mono"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1">
                    Industry <span className="text-red-400">*</span>
                  </label>
                  <select
                    required
                    value={formIndustryId}
                    onChange={(e) => setFormIndustryId(e.target.value)}
                    className="w-full bg-[#141416]/70 border border-slate-800 focus:border-brand-500 rounded-xl px-3.5 py-2 text-xs text-white focus:outline-none cursor-pointer"
                  >
                    <option value="" disabled>Select Industry</option>
                    {sortByLabel(industries, (ind) => ind.name).map(ind => (
                      <option key={ind.id} value={ind.id}>
                        {ind.name}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1">
                  Country
                </label>
                <input
                  type="text"
                  placeholder="e.g. Bangladesh"
                  value={formCountry}
                  onChange={(e) => setFormCountry(e.target.value)}
                  className="w-full bg-[#141416]/70 border border-slate-800 focus:border-brand-500 rounded-xl px-3.5 py-2 text-xs text-white placeholder-slate-500 focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1">
                  Website URL
                </label>
                <input
                  type="url"
                  placeholder="https://example.com"
                  value={formWebsite}
                  onChange={(e) => setFormWebsite(e.target.value)}
                  className="w-full bg-[#141416]/70 border border-slate-800 focus:border-brand-500 rounded-xl px-3.5 py-2 text-xs text-white placeholder-slate-500 focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1">
                  Description
                </label>
                <textarea
                  rows={2}
                  placeholder="Brief organizational summary and career overview..."
                  value={formDescription}
                  onChange={(e) => setFormDescription(e.target.value)}
                  className="w-full bg-[#141416]/70 border border-slate-800 focus:border-brand-500 rounded-xl px-3.5 py-2 text-xs text-white placeholder-slate-500 focus:outline-none resize-none"
                />
              </div>

              <div className="flex items-center justify-between pt-2">
                <label className="flex items-center gap-2 text-xs text-slate-300 cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={formIsActive}
                    onChange={(e) => setFormIsActive(e.target.checked)}
                    className="w-4 h-4 rounded bg-[#141416]/70 border-slate-700 text-brand-600 focus:ring-0 focus:ring-offset-0 cursor-pointer"
                  />
                  <span>Active & Verified in Directory</span>
                </label>
              </div>

              {/* Action Buttons */}
              <div className="flex items-center justify-end gap-3 pt-4 border-t border-slate-800">
                <button
                  type="button"
                  onClick={() => {
                    setIsAddModalOpen(false);
                    setEditingOrg(null);
                  }}
                  className="px-4 py-2 rounded-xl text-xs font-medium text-slate-400 hover:text-white hover:bg-slate-800 transition-colors cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSaving}
                  className="flex items-center gap-1.5 px-5 py-2 rounded-xl text-xs font-semibold bg-[#157F4A] hover:bg-[#11663C] text-white shadow-lg shadow-brand-600/30 transition-all cursor-pointer disabled:opacity-50"
                >
                  <Check className="w-3.5 h-3.5 stroke-[2.5]" />
                  <span>{isSaving ? 'Uploading to Supabase...' : editingOrg ? 'Save Changes' : 'Create Company'}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
        </ModalPortal>
      )}

      {/* QUICK UPLOAD LOGO MODAL */}
      {quickLogoOrg && (
        <ModalPortal>
        <div onMouseDown={(e) => { if (e.target === e.currentTarget) { setQuickLogoOrg(null); } }} className="fixed inset-0 z-50 flex items-center justify-center p-4 overflow-y-auto bg-black/70 backdrop-blur-xs animate-overlay-fade">
          <div className="my-auto bg-[#0F0F11]/75 border border-brand-500/30 rounded-2xl w-full max-w-md p-6 shadow-2xl animate-pop-in">
            <div className="flex items-center justify-between pb-4 border-b border-slate-800">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 flex items-center justify-center icon-tile icon-tile--brand">
                  <Upload className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-base font-bold text-white">
                    Upload Company Logo
                  </h3>
                  <p className="text-[11px] text-slate-400 truncate max-w-[240px]">
                    {quickLogoOrg.name}
                  </p>
                </div>
              </div>
              <button
                onClick={() => setQuickLogoOrg(null)}
                className="p-1 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition-colors cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {quickLogoError && (
              <div className="mt-4 p-3 rounded-xl bg-red-500/10 border border-red-500/30 text-red-400 text-xs flex items-center gap-2">
                <AlertCircle className="w-4 h-4 flex-shrink-0" />
                <span>{quickLogoError}</span>
              </div>
            )}

            <form onSubmit={handleSaveQuickLogo} className="mt-5 space-y-4">
              {/* Preview Box */}
              <div className="flex flex-col items-center justify-center p-5 rounded-2xl bg-[#141416]/70 border border-brand-500/20 text-center">
                <div className="w-20 h-20 rounded-2xl bg-white p-2 flex items-center justify-center shadow-lg border border-slate-300 mb-3 relative">
                  <CompanyLogo companyName={quickLogoOrg.name} logoUrl={quickLogoInput} size="lg" />
                  {quickLogoInput && (
                    <button
                      type="button"
                      onClick={() => setQuickLogoInput('')}
                      className="absolute -top-2 -right-2 w-6 h-6 rounded-full bg-red-600 text-white flex items-center justify-center shadow hover:bg-red-700 cursor-pointer text-xs"
                      title="Clear Logo"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
                <h4 className="text-sm font-semibold text-white">
                  {quickLogoOrg.name}
                </h4>
                <p className="text-[11px] text-slate-400 mt-0.5">
                  {quickLogoInput ? 'New logo preview ready to apply' : 'Default initial/brandmark will be replaced upon upload'}
                </p>
              </div>

              {/* Tabs: Upload File vs Image URL */}
              <div className="flex items-center gap-1 bg-slate-900/90 p-1 rounded-xl border border-slate-800 text-xs">
                <button
                  type="button"
                  onClick={() => setQuickLogoTab('upload')}
                  className={`flex-1 py-1.5 rounded-lg font-medium transition-colors cursor-pointer ${
                    quickLogoTab === 'upload' ? 'bg-brand-600 text-white' : 'text-slate-400 hover:text-slate-200'
                  }`}
                >
                  Upload File
                </button>
                <button
                  type="button"
                  onClick={() => setQuickLogoTab('url')}
                  className={`flex-1 py-1.5 rounded-lg font-medium transition-colors cursor-pointer ${
                    quickLogoTab === 'url' ? 'bg-brand-600 text-white' : 'text-slate-400 hover:text-slate-200'
                  }`}
                >
                  Direct Image Link
                </button>
              </div>

              {quickLogoTab === 'upload' ? (
                <div>
                  <input
                    type="file"
                    ref={quickFileInputRef}
                    accept="image/*"
                    onChange={handleQuickLogoFileChange}
                    className="hidden"
                  />
                  <div
                    onClick={() => quickFileInputRef.current?.click()}
                    className="border-2 border-dashed border-brand-500/40 hover:border-brand-500 bg-brand-500/5 hover:bg-brand-500/10 rounded-2xl p-6 text-center cursor-pointer transition-all group"
                  >
                    <Upload className="w-8 h-8 text-brand-400 mx-auto mb-2 group-hover:scale-110 transition-transform" />
                    <p className="text-xs font-semibold text-slate-200">
                      Click to choose an image file
                    </p>
                    <p className="text-[11px] text-slate-400 mt-1">
                      PNG, JPG, SVG, WebP (up to 4MB)
                    </p>
                  </div>
                </div>
              ) : (
                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                    Logo Image URL
                  </label>
                  <div className="relative">
                    <LinkIcon className="w-4 h-4 text-slate-500 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      type="url"
                      placeholder="https://example.com/logo.png"
                      value={quickLogoInput}
                      onChange={(e) => setQuickLogoInput(e.target.value)}
                      className="w-full bg-[#141416]/70 border border-slate-800 focus:border-brand-500 rounded-xl pl-10 pr-4 py-2 text-xs text-white placeholder-slate-500 focus:outline-none"
                    />
                  </div>
                </div>
              )}

              {/* Action Buttons */}
              <div className="flex items-center justify-end gap-3 pt-4 border-t border-slate-800">
                <button
                  type="button"
                  onClick={() => setQuickLogoOrg(null)}
                  className="px-4 py-2 rounded-xl text-xs font-medium text-slate-400 hover:text-white hover:bg-slate-800 transition-colors cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="flex items-center gap-1.5 px-5 py-2 rounded-xl text-xs font-semibold bg-[#157F4A] hover:bg-[#11663C] text-white shadow-lg shadow-brand-600/30 transition-all cursor-pointer"
                >
                  <Check className="w-3.5 h-3.5 stroke-[2.5]" />
                  <span>Apply Logo</span>
                </button>
              </div>
            </form>
          </div>
        </div>
        </ModalPortal>
      )}

      {/* DELETE CONFIRMATION DIALOG */}
      {deleteConfirmId && (
        <ModalPortal>
        <div onMouseDown={(e) => { if (e.target === e.currentTarget) { setDeleteConfirmId(null); } }} className="fixed inset-0 z-50 flex items-center justify-center p-4 overflow-y-auto bg-black/70 backdrop-blur-xs animate-overlay-fade">
          <div className="my-auto bg-[#0F0F11]/75 border border-red-500/30 rounded-2xl w-full max-w-sm p-6 shadow-2xl animate-pop-in text-center">
            <div className="w-12 h-12 flex items-center justify-center mx-auto mb-4 icon-tile icon-tile--red">
              <Trash2 className="w-6 h-6" />
            </div>
            <h3 className="text-base font-bold text-white mb-1">
              Delete Organization?
            </h3>
            <p className="text-xs text-slate-400 mb-6">
              This action will remove the organization entity from the directory. Are you sure you wish to proceed?
            </p>
            <div className="flex items-center justify-center gap-3">
              <button
                onClick={() => setDeleteConfirmId(null)}
                className="px-4 py-2 rounded-xl text-xs font-medium text-slate-400 hover:text-white hover:bg-slate-800 transition-colors cursor-pointer"
              >
                Cancel
              </button>
              <button
                onClick={() => handleDeleteCompany(deleteConfirmId)}
                className="px-5 py-2 rounded-xl text-xs font-semibold bg-red-600 hover:bg-red-500 text-white shadow-lg shadow-red-600/30 transition-all cursor-pointer"
              >
                Delete Company
              </button>
            </div>
          </div>
        </div>
        </ModalPortal>
      )}

      {savedNote && (
        <SavedDialog title={savedNote.title} message={savedNote.message} onClose={() => setSavedNote(null)} />
      )}
    </div>
  );
};
