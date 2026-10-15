import React, { useState, useEffect, useMemo, useRef } from 'react';
import { 
  X, 
  Building2, 
  Briefcase, 
  User, 
  Mail, 
  Phone, 
  MapPin, 
  CheckCircle2, 
  AlertTriangle, 
  Trash2, 
  Save, 
  Sparkles, 
  ExternalLink, 
  Upload, 
  Check, 
  Plus, 
  FileText,
  ShieldCheck,
  Link as LinkIcon
} from 'lucide-react';
import { ProfileSubmission } from '../../types/database.types';
import { submissionService } from '../../services/submission-service';
import { sortByLabel } from '../../lib/sort-alpha';
import { organizationService } from '../../services/organization-service';
import { batchService } from '../../services/batch-service';
import { normalizePhoneNumber } from '../../lib/phone-utils';
import { CompanyLogo } from '../shared/CompanyLogo';
import { adminProfileService } from '../../services/admin-profile-service';

interface SubmissionDetailsModalProps {
  submission: ProfileSubmission | null;
  isOpen: boolean;
  onClose: () => void;
  onActionComplete: (message: string) => void;
}

export const SubmissionDetailsModal: React.FC<SubmissionDetailsModalProps> = ({
  submission,
  isOpen,
  onClose,
  onActionComplete
}) => {
  if (!isOpen || !submission) return null;

  // Form Fields
  const [name, setName] = useState(submission.submitter_name);
  const [email, setEmail] = useState(submission.submitter_email);
  const [phone, setPhone] = useState(submission.submitter_phone || '');
  const [studentId, setStudentId] = useState(submission.student_id || '');
  const [batchCode, setBatchCode] = useState(submission.batch_code);
  const [headline, setHeadline] = useState(submission.submission_data.headline || '');
  const [role, setRole] = useState(submission.submission_data.current_role || '');
  const [companyName, setCompanyName] = useState(submission.submission_data.current_company || '');
  const [companyId, setCompanyId] = useState(submission.submission_data.current_company_id || '');
  const [city, setCity] = useState(submission.submission_data.city || 'Dhaka');
  const [bio, setBio] = useState(submission.submission_data.bio || '');
  const [reviewerNotes, setReviewerNotes] = useState(submission.reviewer_notes || '');

  // Delete Confirmation State
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);
  const [deleteReason, setDeleteReason] = useState('Spam or duplicate submission rejected by reviewer');
  const [actionError, setActionError] = useState('');

  // Inline Create Company State
  const [showCreateCompany, setShowCreateCompany] = useState(false);
  const [newCompanyName, setNewCompanyName] = useState('');
  const [newCompanyIndustry, setNewCompanyIndustry] = useState('');
  const [newCompanyCountry, setNewCompanyCountry] = useState('Bangladesh');
  const [newCompanyWebsite, setNewCompanyWebsite] = useState('');
  const [newCompanyLogoUrl, setNewCompanyLogoUrl] = useState('');
  const [logoInputTab, setLogoInputTab] = useState<'upload' | 'url'>('upload');
  const logoFileInputRef = useRef<HTMLInputElement>(null);

  // Autocomplete suggestions
  const allOrganizations = organizationService.getAllOrganizations();
  const allIndustries = organizationService.getAllIndustries();
  const allBatches = batchService.getAllBatches();

  // Canonical Roles from existing alumni dataset
  const CANONICAL_ROLES = [
    'Brand Manager',
    'Commercial Associate',
    'Assistant Manager',
    'Senior Manager',
    'Area Business Manager',
    'Product Specialist',
    'Management Trainee',
    'Financial Analyst',
    'Research Associate',
    'Operations Executive',
    'HR Business Partner',
    'Supply Chain Lead',
    'Software Engineer',
    'Marketing Specialist'
  ];

  // Sync state when submission prop changes
  useEffect(() => {
    setName(submission.submitter_name);
    setEmail(submission.submitter_email);
    setPhone(submission.submitter_phone || '');
    setStudentId(submission.student_id || '');
    setBatchCode(submission.batch_code);
    setHeadline(submission.submission_data.headline || '');
    setRole(submission.submission_data.current_role || '');
    setCompanyName(submission.submission_data.current_company || '');
    setCompanyId(submission.submission_data.current_company_id || '');
    setCity(submission.submission_data.city || 'Dhaka');
    setBio(submission.submission_data.bio || '');
    setReviewerNotes(submission.reviewer_notes || '');
    setShowDeleteConfirm(false);
    setShowCreateCompany(false);
  }, [submission]);

  // Phone Validation Feedback
  const phoneValidation = useMemo(() => {
    if (!phone.trim()) return null;
    return normalizePhoneNumber(phone);
  }, [phone]);

  // Check if company reference is resolved
  const resolvedOrg = useMemo(() => {
    if (companyId) {
      const match = allOrganizations.find(o => o.id === companyId);
      if (match) return match;
    }
    if (companyName.trim()) {
      return organizationService.findCanonicalOrganization(companyName.trim());
    }
    return null;
  }, [companyId, companyName, allOrganizations]);

  const isCompanyUnresolved = useMemo(() => {
    // If user specified a company name, but it does NOT match any canonical organization UUID
    return Boolean(companyName.trim() && !resolvedOrg);
  }, [companyName, resolvedOrg]);

  // Handle selecting an existing canonical company from autocomplete
  const handleSelectCanonicalCompany = (org: typeof allOrganizations[0]) => {
    setCompanyName(org.name);
    setCompanyId(org.id);
  };

  // Handle Logo Upload file change
  const handleLogoFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (!file.type.startsWith('image/')) {
      return;
    }

    const reader = new FileReader();
    reader.onload = (event) => {
      const base64Url = event.target?.result as string;
      setNewCompanyLogoUrl(base64Url);
    };
    reader.readAsDataURL(file);
  };

  // Handle Inline Company Creation during review
  const handleCreateCompanyDuringReview = (e: React.FormEvent) => {
    e.preventDefault();
    const cName = (newCompanyName || companyName).trim();
    if (!cName || !newCompanyIndustry) return;

    const newOrg = organizationService.createOrganization({
      name: cName,
      normalized_name: cName.toLowerCase(),
      slug: cName.toLowerCase().replace(/[^a-z0-9]/g, '-'),
      industry_id: newCompanyIndustry,
      country: newCompanyCountry.trim() || 'Bangladesh',
      headquarters_city: '',
      website: newCompanyWebsite.trim() || undefined,
      logo_url: newCompanyLogoUrl.trim() || undefined,
      logo_path: newCompanyLogoUrl.trim() || undefined,
      is_active: true,
      is_verified: true
    });

    // Update the pending submission by UUID
    submissionService.linkCompanyToSubmission(
      submission.id,
      newOrg.id,
      newOrg.name,
      'Admin Reviewer'
    );

    setCompanyName(newOrg.name);
    setCompanyId(newOrg.id);
    setShowCreateCompany(false);
    setNewCompanyName('');
    setNewCompanyWebsite('');
    setNewCompanyLogoUrl('');
  };

  // Handle Atomic Save & Approve
  const handleSaveAndApprove = async () => {
    setActionError('');
    try {
      if (submission.profile_id) {
        const targetBatch = allBatches.find(b => b.code === batchCode || b.id === batchCode || b.name === batchCode);
        const resolvedBatchId = targetBatch?.id || (submission as any).batch_id || allBatches[0]?.id;

        await adminProfileService.save(submission.profile_id, {
          fullName: name,
          phone,
          batchId: resolvedBatchId,
          graduationYear: null,
          email,
          headline,
          bio,
          district: city || undefined,
          employment: [
            {
              key: 'role-1',
              organization_name: companyName,
              job_title: role,
              employment_type: 'full_time',
              start_year: String(new Date().getFullYear()),
              end_year: '',
              is_current: true,
            }
          ],
          achievements: [],
        });
      }

      await adminProfileService.decideSubmission(
        submission.id,
        'approved',
        reviewerNotes || 'Approved and published to directory.'
      );

      onActionComplete('Submission approved and published to the directory.');
      onClose();
    } catch (err: any) {
      console.warn('Approval failed:', err);
      setActionError(err?.message || 'The database rejected this approval. Nothing was published.');
    }
  };

  // Handle Save Edits Only
  const handleSaveEditsOnly = async () => {
    setActionError('');
    try {
      if (submission.profile_id) {
        const targetBatch = allBatches.find(b => b.code === batchCode || b.id === batchCode || b.name === batchCode);
        const resolvedBatchId = targetBatch?.id || (submission as any).batch_id || allBatches[0]?.id;

        await adminProfileService.save(submission.profile_id, {
          fullName: name,
          phone,
          batchId: resolvedBatchId,
          graduationYear: null,
          email,
          headline,
          bio,
          district: city || undefined,
          employment: [
            {
              key: 'role-1',
              organization_name: companyName,
              job_title: role,
              employment_type: 'full_time',
              start_year: String(new Date().getFullYear()),
              end_year: '',
              is_current: true,
            }
          ],
          achievements: [],
        });
      }

      onActionComplete('Pending submission changes saved.');
      onClose();
    } catch (err: any) {
      console.warn('Saving edits failed:', err);
      setActionError(err?.message || 'The database rejected these changes.');
    }
  };

  // Handle Admin Delete Pending Submission
  const handleDeletePending = async () => {
    setActionError('');
    try {
      await adminProfileService.deleteSubmission(submission.id, deleteReason);
      onActionComplete('Submission deleted successfully.');
      onClose();
    } catch (err: any) {
      console.warn('Deleting submission failed:', err);
      setActionError(err?.message || 'The database rejected this deletion.');
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-black/85 backdrop-blur-md animate-in fade-in duration-200 overflow-y-auto">
      <div className="w-full max-w-4xl bg-[#070D1F] border border-blue-500/30 rounded-3xl p-6 sm:p-8 shadow-2xl relative my-auto max-h-[92vh] overflow-y-auto">
        {/* Top Header */}
        <div className="flex items-start justify-between gap-4 pb-4 border-b border-slate-800/80 mb-6">
          <div>
            <div className="flex items-center gap-2.5 mb-1">
              <span className="px-2.5 py-0.5 rounded-full text-[10px] font-mono font-bold uppercase bg-blue-500/20 text-blue-300 border border-blue-500/30">
                Submission ID: {submission.id}
              </span>
              <span className={`px-2 py-0.5 rounded text-[10px] font-mono font-semibold uppercase ${
                submission.status === 'pending'
                  ? 'bg-amber-500/15 text-amber-300 border border-amber-500/30'
                  : 'bg-emerald-500/15 text-emerald-300 border border-emerald-500/30'
              }`}>
                {submission.status}
              </span>
            </div>
            <h2 className="text-xl sm:text-2xl font-bold text-white tracking-tight">
              Review & Edit Submission
            </h2>
            <p className="text-xs text-slate-400 mt-0.5">
              Review the submitted details, make any edits, and approve to publish.
            </p>
          </div>

          <button
            onClick={onClose}
            className="w-8 h-8 rounded-xl bg-slate-900 border border-slate-800 text-slate-400 hover:text-white flex items-center justify-center transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Unresolved Reference Warning Banner */}
        {isCompanyUnresolved && (
          <div className="mb-6 p-4 rounded-2xl bg-amber-950/30 border border-amber-500/40 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
            <div className="flex items-start gap-3 text-amber-300">
              <AlertTriangle className="w-5 h-5 text-amber-400 flex-shrink-0 mt-0.5" />
              <div>
                <span className="font-bold text-white block text-sm">
                  Unresolved Reference: "{companyName}"
                </span>
                <p className="text-amber-200/90 mt-0.5">
                  This company has no canonical UUID record in the database. Pending submissions cannot be approved until this reference is resolved to an existing company or created.
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={() => {
                setNewCompanyName(companyName);
                setShowCreateCompany(true);
              }}
              className="px-4 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-xs flex items-center gap-1.5 shadow-md transition-all cursor-pointer flex-shrink-0"
            >
              <Plus className="w-4 h-4" />
              <span>Create Company & Link by UUID</span>
            </button>
          </div>
        )}

        {/* Resolved Reference Success Banner */}
        {resolvedOrg && (
          <div className="mb-6 p-3.5 rounded-2xl bg-emerald-950/30 border border-emerald-500/30 flex items-center justify-between gap-3 text-xs">
            <div className="flex items-center gap-3 text-emerald-300">
              <CheckCircle2 className="w-4 h-4 text-emerald-400 flex-shrink-0" />
              <div className="flex items-center gap-2">
                <div className="w-5 h-5 rounded bg-white p-0.5 flex items-center justify-center">
                  <CompanyLogo companyName={resolvedOrg.name} logoUrl={resolvedOrg.logo_url} size="sm" />
                </div>
                <span className="font-medium text-white">
                  Resolved Canonical Reference: <strong className="text-emerald-300">{resolvedOrg.name}</strong>
                </span>
                <span className="text-[10px] font-mono text-slate-400">
                  (UUID: {resolvedOrg.id})
                </span>
              </div>
            </div>

            <span className="px-2 py-0.5 rounded bg-emerald-500/20 text-emerald-300 font-mono text-[10px] font-bold">
              READY FOR APPROVAL
            </span>
          </div>
        )}

        {/* Inline Modal: Create Company During Review */}
        {showCreateCompany && (
          <div className="mb-6 p-5 rounded-2xl bg-[#0A1224] border border-blue-500/40 space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2 text-white font-bold text-sm">
                <Building2 className="w-4 h-4 text-blue-400" />
                <span>Create New Canonical Company & Upload Logo</span>
              </div>
              <button
                type="button"
                onClick={() => setShowCreateCompany(false)}
                className="text-slate-400 hover:text-white text-xs"
              >
                Cancel
              </button>
            </div>

            <form onSubmit={handleCreateCompanyDuringReview} className="space-y-4 text-xs">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-slate-300 font-semibold mb-1">Company Name *</label>
                  <input
                    type="text"
                    required
                    value={newCompanyName}
                    onChange={(e) => setNewCompanyName(e.target.value)}
                    placeholder="e.g. Centre for Policy Dialogue"
                    className="w-full bg-[#070D1F] border border-slate-800 rounded-xl px-3 py-2 text-white focus:outline-none focus:border-blue-500"
                  />
                </div>

                <div>
                  <label className="block text-slate-300 font-semibold mb-1">Industry *</label>
                  <select
                    required
                    value={newCompanyIndustry}
                    onChange={(e) => setNewCompanyIndustry(e.target.value)}
                    className="w-full bg-[#070D1F] border border-slate-800 rounded-xl px-3 py-2 text-white focus:outline-none focus:border-blue-500"
                  >
                    <option value="" disabled>Select Industry</option>
                    {sortByLabel(allIndustries, (ind) => ind.name).map(ind => (
                      <option key={ind.id} value={ind.id}>{ind.name}</option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-slate-300 font-semibold mb-1">Country</label>
                  <input
                    type="text"
                    value={newCompanyCountry}
                    onChange={(e) => setNewCompanyCountry(e.target.value)}
                    placeholder="e.g. Bangladesh"
                    className="w-full bg-[#070D1F] border border-slate-800 rounded-xl px-3 py-2 text-white focus:outline-none focus:border-blue-500"
                  />
                </div>

                <div>
                  <label className="block text-slate-300 font-semibold mb-1">Website URL (Optional)</label>
                  <input
                    type="url"
                    value={newCompanyWebsite}
                    onChange={(e) => setNewCompanyWebsite(e.target.value)}
                    placeholder="https://cpd.org.bd"
                    className="w-full bg-[#070D1F] border border-slate-800 rounded-xl px-3 py-2 text-white focus:outline-none focus:border-blue-500"
                  />
                </div>
              </div>

              {/* Company Logo Upload Options */}
              <div className="p-3.5 rounded-xl bg-[#070D1F] border border-slate-800 space-y-3">
                <div className="flex items-center justify-between">
                  <span className="font-semibold text-slate-200">Company Logo (Upload or URL)</span>
                  <div className="flex items-center gap-1 bg-slate-900 p-0.5 rounded-lg border border-slate-800">
                    <button
                      type="button"
                      onClick={() => setLogoInputTab('upload')}
                      className={`px-2.5 py-1 rounded-md text-[10px] font-semibold ${
                        logoInputTab === 'upload' ? 'bg-blue-600 text-white' : 'text-slate-400'
                      }`}
                    >
                      Upload File
                    </button>
                    <button
                      type="button"
                      onClick={() => setLogoInputTab('url')}
                      className={`px-2.5 py-1 rounded-md text-[10px] font-semibold ${
                        logoInputTab === 'url' ? 'bg-blue-600 text-white' : 'text-slate-400'
                      }`}
                    >
                      Image URL
                    </button>
                  </div>
                </div>

                <div className="flex items-center gap-3">
                  <div className="w-12 h-12 rounded-xl bg-white p-1.5 flex items-center justify-center flex-shrink-0 shadow-sm border border-slate-300">
                    <CompanyLogo companyName={newCompanyName || 'Company'} logoUrl={newCompanyLogoUrl} size="sm" />
                  </div>

                  <div className="flex-1">
                    {logoInputTab === 'upload' ? (
                      <div>
                        <input
                          type="file"
                          ref={logoFileInputRef}
                          accept="image/*"
                          onChange={handleLogoFileChange}
                          className="hidden"
                        />
                        <button
                          type="button"
                          onClick={() => logoFileInputRef.current?.click()}
                          className="w-full flex items-center justify-center gap-2 px-3 py-2 rounded-xl border border-dashed border-blue-500/40 hover:border-blue-500 bg-blue-500/10 text-xs font-medium text-blue-300 cursor-pointer"
                        >
                          <Upload className="w-3.5 h-3.5" />
                          <span>{newCompanyLogoUrl ? 'Change Uploaded Logo' : 'Select Logo from Computer'}</span>
                        </button>
                      </div>
                    ) : (
                      <input
                        type="url"
                        value={newCompanyLogoUrl}
                        onChange={(e) => setNewCompanyLogoUrl(e.target.value)}
                        placeholder="https://example.com/logo.png"
                        className="w-full bg-slate-900 border border-slate-800 rounded-xl px-3 py-2 text-white"
                      />
                    )}
                  </div>
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowCreateCompany(false)}
                  className="px-3 py-1.5 rounded-lg text-slate-400 hover:text-white"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-1.5 rounded-xl bg-blue-600 hover:bg-blue-500 text-white font-bold shadow-md cursor-pointer"
                >
                  Create & Link to Submission by UUID
                </button>
              </div>
            </form>
          </div>
        )}

        {/* Editable Submission Form Grid */}
        <div className="space-y-5 text-xs">
          {/* Row 1: Identity & Contact */}
          <div className="p-4 rounded-2xl bg-[#091124] border border-slate-800/90 space-y-3">
            <span className="text-[11px] font-mono uppercase text-blue-400 font-bold block">
              1. Identity & Contact Info
            </span>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className="block text-slate-400 font-medium mb-1">Candidate Official Name *</label>
                <input
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="w-full bg-[#070D1F] border border-slate-800 rounded-xl px-3 py-2 text-white focus:outline-none focus:border-blue-500 font-medium"
                />
              </div>

              <div>
                <label className="block text-slate-400 font-medium mb-1">Contact Email *</label>
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="w-full bg-[#070D1F] border border-slate-800 rounded-xl px-3 py-2 text-white font-mono focus:outline-none focus:border-blue-500"
                />
              </div>

              <div>
                <label className="block text-slate-400 font-medium mb-1 flex items-center justify-between">
                  <span>Phone Number</span>
                  {phoneValidation && (
                    <span className={phoneValidation.isValid ? 'text-emerald-400 font-mono text-[10px]' : 'text-rose-400 font-mono text-[10px]'}>
                      {phoneValidation.isValid ? `✓ ${phoneValidation.carrier}` : 'Invalid format'}
                    </span>
                  )}
                </label>
                <input
                  type="tel"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="e.g. 01711223344"
                  className="w-full bg-[#070D1F] border border-slate-800 rounded-xl px-3 py-2 text-white font-mono focus:outline-none focus:border-blue-500"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-1">
              <div>
                <label className="block text-slate-400 font-medium mb-1">Batch</label>
                <select
                  value={batchCode}
                  onChange={(e) => setBatchCode(e.target.value)}
                  className="w-full bg-[#070D1F] border border-slate-800 rounded-xl px-3 py-2 text-white focus:outline-none focus:border-blue-500"
                >
                  {sortByLabel(allBatches, (b) => b.name).map(b => (
                    <option key={b.id} value={b.code}>{b.name}</option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-slate-400 font-medium mb-1">Institutional Student ID</label>
                <input
                  type="text"
                  value={studentId}
                  onChange={(e) => setStudentId(e.target.value)}
                  placeholder="10 Digits"
                  className="w-full bg-[#070D1F] border border-slate-800 rounded-xl px-3 py-2 text-white font-mono focus:outline-none focus:border-blue-500"
                />
              </div>

              <div>
                <label className="block text-slate-400 font-medium mb-1">Location City</label>
                <input
                  type="text"
                  value={city}
                  onChange={(e) => setCity(e.target.value)}
                  className="w-full bg-[#070D1F] border border-slate-800 rounded-xl px-3 py-2 text-white focus:outline-none focus:border-blue-500"
                />
              </div>
            </div>
          </div>

          {/* Row 2: Professional Position with Autocomplete */}
          <div className="p-4 rounded-2xl bg-[#091124] border border-slate-800/90 space-y-3">
            <span className="text-[11px] font-mono uppercase text-blue-400 font-bold block">
              2. Current Position & Company
            </span>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {/* Role with Canonical Autocomplete */}
              <div>
                <label className="block text-slate-400 font-medium mb-1">
                  Designation / Role (Select or Enter)
                </label>
                <input
                  type="text"
                  value={role}
                  onChange={(e) => setRole(e.target.value)}
                  list="canonical-roles-list"
                  placeholder="e.g. Commercial Associate"
                  className="w-full bg-[#070D1F] border border-slate-800 rounded-xl px-3 py-2 text-white focus:outline-none focus:border-blue-500"
                />
                <datalist id="canonical-roles-list">
                  {sortByLabel(CANONICAL_ROLES, (r) => r).map(r => (
                    <option key={r} value={r} />
                  ))}
                </datalist>
                <div className="flex flex-wrap gap-1 mt-1.5">
                  {CANONICAL_ROLES.slice(0, 4).map(r => (
                    <button
                      key={r}
                      type="button"
                      onClick={() => setRole(r)}
                      className="px-2 py-0.5 rounded bg-slate-800 hover:bg-slate-700 text-slate-300 text-[10px] cursor-pointer"
                    >
                      {r}
                    </button>
                  ))}
                </div>
              </div>

              {/* Company with Canonical Autocomplete & Resolution */}
              <div>
                <label className="block text-slate-400 font-medium mb-1 flex items-center justify-between">
                  <span>Organization / Company</span>
                  {resolvedOrg ? (
                    <span className="text-emerald-400 font-mono text-[10px] flex items-center gap-1">
                      <Check className="w-3 h-3" /> Resolved ({resolvedOrg.slug})
                    </span>
                  ) : (
                    <span className="text-amber-400 font-mono text-[10px]">
                      ⚠️ Unresolved Reference
                    </span>
                  )}
                </label>
                <input
                  type="text"
                  value={companyName}
                  onChange={(e) => {
                    setCompanyName(e.target.value);
                    const match = organizationService.findCanonicalOrganization(e.target.value);
                    if (match) setCompanyId(match.id);
                    else setCompanyId('');
                  }}
                  list="canonical-orgs-list"
                  placeholder="Type to search canonical companies..."
                  className={`w-full bg-[#070D1F] border rounded-xl px-3 py-2 text-white focus:outline-none ${
                    isCompanyUnresolved ? 'border-amber-500/60' : 'border-slate-800 focus:border-blue-500'
                  }`}
                />
                <datalist id="canonical-orgs-list">
                  {sortByLabel(allOrganizations, (o) => o.name).map(o => (
                    <option key={o.id} value={o.name}>
                      {o.name} (UUID: {o.id})
                    </option>
                  ))}
                </datalist>

                {/* Canonical Quick Pick Pill Chips */}
                <div className="flex flex-wrap items-center gap-1.5 mt-2">
                  <span className="text-[10px] text-slate-500">Popular:</span>
                  {allOrganizations.slice(0, 5).map(org => (
                    <button
                      key={org.id}
                      type="button"
                      onClick={() => handleSelectCanonicalCompany(org)}
                      className={`px-2 py-0.5 rounded-full text-[10px] font-mono transition-colors cursor-pointer ${
                        companyId === org.id
                          ? 'bg-blue-600 text-white font-bold'
                          : 'bg-slate-800 hover:bg-slate-700 text-slate-300'
                      }`}
                    >
                      {org.name}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <div>
              <label className="block text-slate-400 font-medium mb-1">Professional Headline</label>
              <input
                type="text"
                value={headline}
                onChange={(e) => setHeadline(e.target.value)}
                placeholder="e.g. Commercial Associate | Banglalink Digital Communications"
                className="w-full bg-[#070D1F] border border-slate-800 rounded-xl px-3 py-2 text-white focus:outline-none focus:border-blue-500"
              />
            </div>

            <div>
              <label className="block text-slate-400 font-medium mb-1">Bio / Profile Summary</label>
              <textarea
                rows={2}
                value={bio}
                onChange={(e) => setBio(e.target.value)}
                className="w-full bg-[#070D1F] border border-slate-800 rounded-xl px-3 py-2 text-white focus:outline-none focus:border-blue-500"
              />
            </div>
          </div>

          {/* Row 3: Admin Reviewer Notes */}
          <div>
            <label className="block text-slate-400 font-medium mb-1">
              Reviewer Notes (Recorded in Permanent Audit Trail)
            </label>
            <input
              type="text"
              value={reviewerNotes}
              onChange={(e) => setReviewerNotes(e.target.value)}
              placeholder="e.g. Institutional student ID validated against BBA roster. Company reference linked."
              className="w-full bg-[#070D1F] border border-slate-800 rounded-xl px-3 py-2 text-white text-xs font-mono focus:outline-none focus:border-blue-500"
            />
          </div>
        </div>

        {/* Delete Confirmation Box */}
        {showDeleteConfirm && (
          <div className="mt-6 p-4 rounded-2xl bg-rose-950/40 border border-rose-500/50 space-y-3">
            <div className="flex items-center gap-2 text-rose-300 font-bold text-xs">
              <Trash2 className="w-4 h-4 text-rose-400" />
              <span>Confirm Deletion of Pending Submission</span>
            </div>
            <p className="text-xs text-rose-200">
              Are you sure you want to permanently delete this pending submission for "{submission.submitter_name}"? This action cannot be undone and will be logged in the administrative audit record.
            </p>
            <input
              type="text"
              value={deleteReason}
              onChange={(e) => setDeleteReason(e.target.value)}
              placeholder="Enter deletion reason for audit record"
              className="w-full bg-[#070D1F] border border-rose-500/40 rounded-xl px-3 py-1.5 text-xs text-white"
            />
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowDeleteConfirm(false)}
                className="px-3 py-1.5 rounded-lg text-xs text-slate-400 hover:text-white"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleDeletePending}
                className="px-4 py-1.5 rounded-xl bg-rose-600 hover:bg-rose-500 text-white font-bold text-xs shadow-md cursor-pointer"
              >
                Confirm Delete Submission
              </button>
            </div>
          </div>
        )}

        {actionError && (
          <p className="mt-4 text-xs text-rose-300">{actionError}</p>
        )}

        {/* Footer Action Bar */}
        <div className="mt-7 pt-4 border-t border-slate-800/80 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          {/* Left: Delete Pending Submission CTA */}
          {submission.status === 'pending' && !showDeleteConfirm && (
            <button
              type="button"
              onClick={() => setShowDeleteConfirm(true)}
              className="px-3.5 py-2 rounded-xl text-xs font-semibold text-rose-400 hover:text-rose-300 hover:bg-rose-950/30 border border-rose-500/20 transition-colors cursor-pointer flex items-center gap-1.5 self-start"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span>Delete Pending Submission</span>
            </button>
          )}

          {/* Right: Save Edits & Save & Approve */}
          <div className="flex items-center gap-3 sm:ml-auto">
            <button
              type="button"
              onClick={handleSaveEditsOnly}
              className="px-4 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-semibold transition-all cursor-pointer flex items-center gap-1.5"
            >
              <Save className="w-3.5 h-3.5" />
              <span>Save Changes Only</span>
            </button>

            {submission.status === 'pending' && (
              <button
                type="button"
                onClick={handleSaveAndApprove}
                title="Save changes and publish profile to directory"
                className="px-5 py-2.5 rounded-xl text-xs font-bold transition-all shadow-md flex items-center gap-2 cursor-pointer bg-emerald-600 hover:bg-emerald-500 text-white shadow-emerald-600/30 active:scale-95"
              >
                <ShieldCheck className="w-4 h-4" />
                <span>Save & Approve Profile</span>
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
