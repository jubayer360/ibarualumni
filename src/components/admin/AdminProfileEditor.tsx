import React, { useEffect, useState } from 'react';
import { adminProfileService } from '../../services/admin-profile-service';
import { directoryAccountService, DirectoryBatch } from '../../services/directory-account-service';
import { BatchSearchField } from '../shared/BatchSearchField';
import { publicBatchName } from '../../lib/batch-label';
import { organizationService } from '../../services/organization-service';
import { emptyRole, RoleDraft, RoleHistoryFields } from '../submission/RoleHistoryFields';
import { AchievementDraft, AchievementFields, emptyAchievement } from '../profile/AchievementFields';
import { ProfilePhotoField } from '../profile/ProfilePhotoField';
import { BangladeshGeoDropdown } from '../shared/BangladeshGeoDropdown';
import { CountrySelect } from '../shared/CountrySelect';
import { countryOrDefault } from '../../lib/countries';
import { profilePhotoPublicUrl } from '../../lib/supabase';
import { verifyEmail } from '../../lib/email-utils';

export const AdminProfileEditor: React.FC<{
  profileId: string;
  /** Shows "Resend welcome email"; only for published profiles. */
  canResendEmail?: boolean;
  onClose: () => void;
  onSaved: () => void;
}> = ({ profileId, canResendEmail = false, onClose, onSaved }) => {
  const [batches, setBatches] = useState<DirectoryBatch[]>([]);
  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [savedEmail, setSavedEmail] = useState('');
  const [batchId, setBatchId] = useState('');
  const [graduationYear, setGraduationYear] = useState('');
  const [headline, setHeadline] = useState('');
  const [bio, setBio] = useState('');
  const [linkedinUrl, setLinkedinUrl] = useState('');
  const [facebookUrl, setFacebookUrl] = useState('');
  const [division, setDivision] = useState('');
  const [district, setDistrict] = useState('');
  const [upazila, setUpazila] = useState('');
  const [country, setCountry] = useState('Bangladesh');
  const [savedCountry, setSavedCountry] = useState('Bangladesh');
  const [photoPreview, setPhotoPreview] = useState('');
  const [newPhoto, setNewPhoto] = useState<Blob | null>(null);
  const [removePhoto, setRemovePhoto] = useState(false);
  const [roles, setRoles] = useState<RoleDraft[]>([]);
  const [achievements, setAchievements] = useState<AchievementDraft[]>([]);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [resending, setResending] = useState(false);
  const [resendNote, setResendNote] = useState('');
  const organizations = organizationService.getAllOrganizations();

  useEffect(() => {
    let cancelled = false;
    directoryAccountService.listBatches().then(setBatches);
    adminProfileService.load(profileId).then((data) => {
      if (cancelled) return;
      setFullName(String(data.full_name || ''));
      setPhone(String(data.phone || ''));
      setEmail(String(data.email || ''));
      setSavedEmail(String(data.email || ''));
      setBatchId(String(data.batch_id || ''));
      setGraduationYear(data.graduation_year ? String(data.graduation_year) : '');
      setHeadline(String(data.headline || ''));
      setBio(String(data.bio || ''));
      setLinkedinUrl(String(data.linkedin_url || ''));
      setFacebookUrl(String(data.facebook_url || ''));
      setDivision(String(data.division || ''));
      setDistrict(String(data.district || ''));
      setUpazila(String(data.upazila || ''));
      setCountry(countryOrDefault(String(data.country || '')));
      setSavedCountry(countryOrDefault(String(data.country || '')));
      setPhotoPreview(profilePhotoPublicUrl(String(data.profile_photo_path || '')));
      setNewPhoto(null);
      setRemovePhoto(false);
      const employment = Array.isArray(data.employment) ? data.employment : [];
      setRoles(employment.map((role) => {
        const row = role as Record<string, unknown>;
        return {
          ...emptyRole('alumni'),
          organization_name: String(row.organization_name || ''),
          job_title: String(row.job_title || ''),
          employment_type: String(row.employment_type || 'full_time') as RoleDraft['employment_type'],
          start_year: String(row.start_year || ''),
          end_year: row.end_year ? String(row.end_year) : '',
          is_current: Boolean(row.is_current),
        };
      }));
      const items = Array.isArray(data.achievements) ? data.achievements : [];
      setAchievements(items.map((item) => {
        const row = item as Record<string, unknown>;
        return {
          ...emptyAchievement(row.kind === 'competition' ? 'competition' : 'campus_ambassador'),
          kind: row.kind === 'competition' ? 'competition' as const : 'campus_ambassador' as const,
          company_name: String(row.company_name || ''),
          title: String(row.title || ''),
          year: row.year ? String(row.year) : '',
          experience: String(row.experience || ''),
          event_name: String(row.event_name || ''),
          position: String(row.position || 'Champion'),
          organizer: String(row.organizer || ''),
          details: String(row.details || ''),
        };
      }));
      setLoading(false);
    }).catch((err: Error) => {
      if (!cancelled) {
        setError(err.message);
        setLoading(false);
      }
    });
    return () => { cancelled = true; };
  }, [profileId]);

  const handleSave = async (event: React.FormEvent) => {
    event.preventDefault();
    setError('');
    if (email.trim()) {
      const emailError = await verifyEmail(email);
      if (emailError) {
        setError(emailError);
        return;
      }
    }
    setSaving(true);
    try {
      await adminProfileService.save(profileId, {
        fullName,
        phone,
        batchId,
        graduationYear: graduationYear.trim() ? Number(graduationYear) : null,
        email,
        headline,
        bio,
        linkedinUrl,
        facebookUrl,
        division,
        district,
        upazila,
        employment: roles,
        achievements,
      });
      if (country !== savedCountry) {
        await adminProfileService.setCountry(profileId, country);
        setSavedCountry(country);
      }
      if (newPhoto) {
        await adminProfileService.setPhoto(profileId, newPhoto);
      } else if (removePhoto) {
        await adminProfileService.setPhoto(profileId, null);
      }
      setSavedEmail(email.trim().toLowerCase());
      onSaved();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not save this profile.');
    } finally {
      setSaving(false);
    }
  };

  const handleResend = async () => {
    setResending(true);
    setResendNote('');
    setResendNote(await adminProfileService.resendApprovalEmail(profileId));
    setResending(false);
  };

  const emailUnsaved = email.trim().toLowerCase() !== savedEmail;

  if (loading) return <p className="text-xs text-slate-400 py-4">Loading profile...</p>;

  return (
    <form onSubmit={handleSave} className="mt-4 rounded-2xl border border-brand-500/30 bg-[#141416]/70 p-5 space-y-4">
      <div className="flex items-center justify-between">
        <h3 className="text-sm font-bold text-white">Edit profile</h3>
        <button type="button" onClick={onClose} className="text-xs text-slate-400 hover:text-white">Close</button>
      </div>
      <ProfilePhotoField
        preview={photoPreview}
        onChange={(photo, previewUrl) => {
          setNewPhoto(photo);
          setPhotoPreview(previewUrl);
          setRemovePhoto(false);
        }}
      />
      {photoPreview && (
        <button
          type="button"
          onClick={() => {
            setNewPhoto(null);
            setPhotoPreview('');
            setRemovePhoto(true);
          }}
          className="-mt-2 text-[11px] text-slate-400 hover:text-rose-300"
        >
          Remove photo
        </button>
      )}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <label className="text-[11px] text-slate-400">Full name
          <input required value={fullName} onChange={(event) => setFullName(event.target.value)} className="mt-1 w-full bg-slate-900 border border-slate-800 rounded-lg px-3 py-2 text-xs text-white" />
        </label>
        <label className="text-[11px] text-slate-400">Phone
          <input required value={phone} onChange={(event) => setPhone(event.target.value)} className="mt-1 w-full bg-slate-900 border border-slate-800 rounded-lg px-3 py-2 text-xs text-white font-mono" />
        </label>
        <label className="text-[11px] text-slate-400">Email
          <input value={email} onChange={(event) => setEmail(event.target.value)} className="mt-1 w-full bg-slate-900 border border-slate-800 rounded-lg px-3 py-2 text-xs text-white" />
        </label>
        <label className="text-[11px] text-slate-400">Batch
          <div className="mt-1">
            <BatchSearchField
              options={batches.map((batch) => ({
                value: batch.id,
                label: publicBatchName(batch.display_name),
                searchText: batch.display_name,
              }))}
              value={batchId}
              onChange={setBatchId}
            />
          </div>
        </label>
        <label className="text-[11px] text-slate-400">Graduation year
          <input value={graduationYear} onChange={(event) => setGraduationYear(event.target.value)} className="mt-1 w-full bg-slate-900 border border-slate-800 rounded-lg px-3 py-2 text-xs text-white font-mono" />
        </label>
        <label className="text-[11px] text-slate-400">Headline
          <input value={headline} onChange={(event) => setHeadline(event.target.value)} className="mt-1 w-full bg-slate-900 border border-slate-800 rounded-lg px-3 py-2 text-xs text-white" />
        </label>
        <label className="text-[11px] text-slate-400">LinkedIn profile
          <input type="url" value={linkedinUrl} onChange={(event) => setLinkedinUrl(event.target.value)} placeholder="https://linkedin.com/in/username" className="mt-1 w-full bg-slate-900 border border-slate-800 rounded-lg px-3 py-2 text-xs text-white" />
        </label>
        <label className="text-[11px] text-slate-400">Facebook profile
          <input type="url" value={facebookUrl} onChange={(event) => setFacebookUrl(event.target.value)} placeholder="https://facebook.com/username" className="mt-1 w-full bg-slate-900 border border-slate-800 rounded-lg px-3 py-2 text-xs text-white" />
        </label>
        <label className="text-[11px] text-slate-400">Country they live in
          <CountrySelect value={country} onChange={setCountry} className="mt-1" />
        </label>
        <div className="sm:col-span-2">
          <span className="block text-[11px] text-slate-400 mb-1">Home district</span>
          <BangladeshGeoDropdown
            initialDivision={division}
            initialDistrict={district}
            initialUpazila={upazila}
            onChange={(geo) => {
              setDivision(geo.division);
              setDistrict(geo.district);
              setUpazila(geo.upazila);
            }}
          />
        </div>
      </div>
      <label className="block text-[11px] text-slate-400">Bio
        <textarea rows={3} value={bio} onChange={(event) => setBio(event.target.value)} className="mt-1 w-full bg-slate-900 border border-slate-800 rounded-lg px-3 py-2 text-xs text-white" />
      </label>
      <RoleHistoryFields
        roles={roles}
        organizations={organizations}
        mode="alumni"
        onChange={setRoles}
        onAdd={() => setRoles((prev) => [emptyRole('alumni'), ...prev])}
      />
      <AchievementFields
        items={achievements}
        onChange={setAchievements}
        onAdd={(kind) => setAchievements((prev) => [emptyAchievement(kind), ...prev])}
      />
      {error && <p className="text-xs text-rose-300">{error}</p>}
      <div className="flex flex-wrap items-center gap-2">
        <button type="submit" disabled={saving} className="px-4 py-2 rounded-xl bg-brand-600 text-white text-xs font-semibold disabled:opacity-50">
          {saving ? 'Saving...' : 'Save profile'}
        </button>
        {canResendEmail && savedEmail && (
          <button
            type="button"
            onClick={handleResend}
            disabled={resending || emailUnsaved}
            className="px-4 py-2 rounded-xl border border-slate-700 text-slate-200 text-xs font-semibold hover:border-slate-500 disabled:opacity-50"
          >
            {resending ? 'Sending...' : 'Resend welcome email'}
          </button>
        )}
      </div>
      {canResendEmail && savedEmail && emailUnsaved && (
        <p className="text-[11px] text-slate-400">Save the new email address before resending the welcome email.</p>
      )}
      {resendNote && <p className="text-xs text-slate-300">{resendNote}</p>}
    </form>
  );
};
