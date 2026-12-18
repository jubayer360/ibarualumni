import { getStudentSession } from '../../lib/session';
import React, { useEffect, useState } from 'react';
import { CheckCircle2 } from 'lucide-react';
import { publicBatchName } from '../../lib/batch-label';
import { BatchSearchField } from '../shared/BatchSearchField';
import { directoryAccountService, DirectoryBatch } from '../../services/directory-account-service';
import { organizationService } from '../../services/organization-service';
import { emptyRole, RoleDraft, RoleHistoryFields } from '../submission/RoleHistoryFields';
import { AchievementDraft, AchievementFields, emptyAchievement } from './AchievementFields';
import { StudentSession } from '../../lib/session';
import { BangladeshGeoDropdown } from '../shared/BangladeshGeoDropdown';
import { CountrySelect } from '../shared/CountrySelect';
import { countryOrDefault } from '../../lib/countries';
import { ProfilePhotoField } from './ProfilePhotoField';
import { SavedDialog } from '../shared/SavedDialog';
import { normalizePhoneNumber } from '../../lib/phone-utils';
import { normalizeEmail, verifyEmail } from '../../lib/email-utils';
import { EmailChangeField } from './EmailChangeField';

interface DirectoryProfileFormProps {
  mode: 'signup' | 'alumni' | 'edit';
  session?: StudentSession | null;
  onSignedIn: (session: StudentSession) => void;
  onFinished?: () => void;
}

function achievementsFromSession(session?: StudentSession | null): AchievementDraft[] {
  return (session?.achievements || []).map((item) => ({
    ...emptyAchievement(item.kind),
    ...item,
  }));
}

export const DirectoryProfileForm: React.FC<DirectoryProfileFormProps> = ({
  mode,
  session,
  onSignedIn,
  onFinished,
}) => {
  const [batches, setBatches] = useState<DirectoryBatch[]>([]);
  const [lookupId, setLookupId] = useState('');
  const [rosterReady, setRosterReady] = useState(mode !== 'signup');
  const [batchName, setBatchName] = useState(session?.batchName || '');
  const [fullName, setFullName] = useState(session?.displayName || '');
  const [studentId, setStudentId] = useState(session?.studentId || '');
  const [phone, setPhone] = useState(session?.phone || '');
  // A number already on the profile stays as it is; a profile without one must add it.
  const phoneLocked = Boolean(session?.phone);
  const [phoneIsWhatsapp, setPhoneIsWhatsapp] = useState(session?.phoneIsWhatsapp !== false);
  const [email, setEmail] = useState(session?.email || '');
  const [batchId, setBatchId] = useState(session?.batchId || '');
  const [graduationYear, setGraduationYear] = useState(session?.graduationYear ? String(session.graduationYear) : '');
  const [headline, setHeadline] = useState(session?.headline || '');
  const [bio, setBio] = useState(session?.bio || '');
  const [linkedinUrl, setLinkedinUrl] = useState(session?.linkedinUrl || '');
  const [facebookUrl, setFacebookUrl] = useState(session?.facebookUrl || '');
  const [district, setDistrict] = useState(session?.district || '');
  const [division, setDivision] = useState(session?.division || '');
  const [upazila, setUpazila] = useState(session?.upazila || '');
  const [country, setCountry] = useState(countryOrDefault(session?.country));
  const [photo, setPhoto] = useState<Blob | null>(null);
  const [photoPreview, setPhotoPreview] = useState(session?.photoUrl || '');
  const [roles, setRoles] = useState<RoleDraft[]>(() =>
    (session?.employment || []).map((role) => ({
      ...emptyRole('alumni'),
      organization_name: role.organization_name,
      job_title: role.job_title,
      employment_type: (role.employment_type || 'full_time') as RoleDraft['employment_type'],
      start_year: role.start_year || '',
      end_year: role.end_year || '',
      is_current: role.is_current,
    }))
  );
  const [achievements, setAchievements] = useState<AchievementDraft[]>(() => achievementsFromSession(session));
  const [errorMessage, setErrorMessage] = useState('');
  const [loading, setLoading] = useState(false);
  const [alumniDone, setAlumniDone] = useState(false);
  const [savedOpen, setSavedOpen] = useState(false);
  const organizations = organizationService.getAllOrganizations();

  useEffect(() => {
    directoryAccountService.listBatches().then(setBatches);
  }, []);

  const handleLookup = async (event: React.FormEvent) => {
    event.preventDefault();
    setErrorMessage('');
    setLoading(true);
    const result = await directoryAccountService.lookupRoll(lookupId);
    setLoading(false);
    if (!result.ok) {
      setErrorMessage(result.message);
      return;
    }
    setStudentId(lookupId.trim());
    setFullName(result.officialName);
    setBatchId(result.batchId);
    setBatchName(result.batchName);
    if (result.graduationYear) setGraduationYear(String(result.graduationYear));
    setRosterReady(true);
  };

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    setErrorMessage('');
    const phoneCheck = normalizePhoneNumber(phone);
    if (!phoneCheck.isValid) {
      setErrorMessage(phoneCheck.error || 'Enter a valid phone number.');
      return;
    }
    const emailError = await verifyEmail(email);
    if (emailError) {
      setErrorMessage(emailError);
      return;
    }
    const year = graduationYear.trim() ? Number(graduationYear) : null;
    if (graduationYear.trim() && !/^\d{4}$/.test(graduationYear.trim())) {
      setErrorMessage('Graduation year should be a four-digit year.');
      return;
    }
    if (!batchId) {
      setErrorMessage('Choose a batch.');
      return;
    }

    const input = {
      fullName,
      phone,
      phoneIsWhatsapp,
      batchId,
      graduationYear: year,
      email: normalizeEmail(email),
      headline,
      bio,
      linkedinUrl,
      facebookUrl,
      studentId,
      district,
      division,
      upazila,
      country,
      photo,
      employment: roles,
      achievements,
    };

    setLoading(true);
    // Creating an account needs an emailed code and a password: that is the Join the Network page.
    if (mode !== 'edit' || !session) {
      setLoading(false);
      setErrorMessage(mode === 'edit' ? 'Log in to edit your profile.' : 'Create your account from the Join the Network page.');
      return;
    }
    const result = await directoryAccountService.save(session.token, input);
    setLoading(false);
    if (!result.ok) {
      setErrorMessage(result.message);
      return;
    }
    onSignedIn(result.session);
    // An edit stays on this page: confirm the save here instead of jumping to the top.
    if (mode === 'edit') {
      setPhoto(null);
      setSavedOpen(true);
    }
  };

  if (alumniDone) {
    return (
      <div className="max-w-xl mx-auto px-4 py-16 text-center">
        <div className="glass-panel p-8 rounded-2xl border border-emerald-500/30">
          <CheckCircle2 className="w-8 h-8 text-emerald-400 mx-auto mb-3" />
          <h2 className="text-xl font-bold text-white mb-2">Profile submitted</h2>
          <p className="text-xs text-slate-300 mb-6">Thank you, {fullName}. An admin will review your profile before it appears in the directory.</p>
          <button type="button" onClick={onFinished} className="px-5 py-2.5 rounded-xl bg-brand-600 text-white text-xs font-semibold">
            Return to Directory
          </button>
        </div>
      </div>
    );
  }

  if (mode === 'signup' && !rosterReady) {
    return (
      <div className="max-w-xl mx-auto px-4 py-12">
        <div className="text-center mb-8">
          <h1 className="text-2xl sm:text-3xl font-bold text-white tracking-tight">Sign up</h1>
          <p className="text-xs sm:text-sm text-slate-400 mt-1 max-w-md mx-auto">
            Enter the student ID a super admin already added. The form opens only when that roll is on the roster and does not have an account yet.
          </p>
        </div>
        <form onSubmit={handleLookup} className="glass-panel p-6 sm:p-8 rounded-2xl border border-brand-500/25 space-y-4">
          <label className="block text-xs font-semibold text-slate-300">
            Student ID
            <input
              required
              inputMode="numeric"
              pattern="[0-9]*"
              value={lookupId}
              onChange={(event) => setLookupId(event.target.value.replace(/\D/g, ''))}
              placeholder="Your university ID number on grade sheet."
              className="mt-1 w-full bg-slate-900 border border-slate-800 rounded-lg px-3 py-2.5 text-sm text-white font-mono"
            />
          </label>
          {errorMessage && (
            <div className="p-3 rounded-lg bg-rose-950/40 border border-rose-500/30 text-rose-300 text-xs">{errorMessage}</div>
          )}
          <button type="submit" disabled={loading} className="w-full py-3 rounded-xl bg-[#157F4A] text-white text-sm font-semibold disabled:opacity-50">
            {loading ? 'Checking the roster...' : 'Continue'}
          </button>
        </form>
      </div>
    );
  }

  const needsPhone = mode === 'edit' && !phoneLocked;
  const title = mode === 'signup' ? 'Sign up' : mode === 'edit' ? 'Edit Profile' : 'Alumni';
  const intro = mode === 'signup'
    ? 'This roll is on the roster. Finish the account once. The same student ID cannot be used again.'
    : mode === 'edit'
      ? (getStudentSession()?.verificationStatus === 'admin_verified'
        ? 'Update your profile. Changes show on the directory once saved.'
        : 'Update your profile. A roster student ID opens the full directory. Without one, you can edit this profile and see only names and companies.')
      : 'Fill in your own profile. Student ID is optional. Add it to open the full directory.';

  return (
    <div className="max-w-2xl mx-auto px-4 py-10">
      <div className="text-center mb-6">
        <h1 className="text-2xl sm:text-3xl font-bold text-white tracking-tight">{title}</h1>
        <p className="text-xs sm:text-sm text-slate-400 mt-1 max-w-lg mx-auto">{intro}</p>
      </div>
      {needsPhone && (
        <div className="mb-4 rounded-xl border border-amber-500/40 bg-amber-950/30 px-4 py-3 text-xs text-amber-200">
          Add your phone number to finish your profile. Your profile shows in the directory, and the rest of the site opens, once it is saved.
        </div>
      )}
      <form onSubmit={handleSubmit} className="glass-panel p-6 sm:p-8 rounded-2xl border border-brand-500/20 space-y-4">
        <ProfilePhotoField
          preview={photoPreview}
          onChange={(next, previewUrl) => {
            setPhoto(next);
            setPhotoPreview(previewUrl);
          }}
        />
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <label className="block text-xs font-semibold text-slate-300">
            Full name
            <input required value={fullName} onChange={(event) => setFullName(event.target.value)} className="mt-1 w-full bg-slate-900 border border-slate-800 rounded-lg px-3 py-2 text-xs text-white" />
          </label>
          {mode === 'signup' || (mode === 'edit' && Boolean(session?.studentId)) ? (
            <label className="block text-xs font-semibold text-slate-300">
              Student ID
              <input readOnly value={studentId} className="mt-1 w-full bg-slate-900 border border-slate-800 rounded-lg px-3 py-2 text-xs text-slate-400" />
            </label>
          ) : (
            <label className="block text-xs font-semibold text-slate-300">
              Student ID
              <input value={studentId} inputMode="numeric" onChange={(event) => setStudentId(event.target.value.replace(/\D/g, ''))} placeholder="Optional" className="mt-1 w-full bg-slate-900 border border-slate-800 rounded-lg px-3 py-2 text-xs text-white" />
              <span className="mt-1 block text-[10px] text-slate-500">Optional. Add a roster student ID to open the full directory.</span>
            </label>
          )}
          <label className="block text-xs font-semibold text-slate-300">
            Phone number
            <input required readOnly={mode === 'edit' && phoneLocked} value={phone} onChange={(event) => setPhone(event.target.value)} placeholder="017XXXXXXXX" className="mt-1 w-full bg-slate-900 border border-slate-800 rounded-lg px-3 py-2 text-xs text-white font-mono read-only:text-slate-400" />
          </label>
          <label className="flex items-center gap-2 text-xs text-slate-300 cursor-pointer select-none">
            <input type="checkbox" checked={phoneIsWhatsapp} onChange={(event) => setPhoneIsWhatsapp(event.target.checked)} className="h-4 w-4 accent-emerald-500" />
            <span>This is also my WhatsApp number</span>
          </label>
          {mode === 'edit' && session?.email ? (
            <EmailChangeField
              token={session.token}
              email={email}
              onChanged={(changed) => {
                setEmail(changed);
                onSignedIn({ ...session, email: changed });
              }}
            />
          ) : (
            <label className="block text-xs font-semibold text-slate-300">
              Email <span className="text-brand-400">*</span>
              <input required type="email" inputMode="email" value={email} onChange={(event) => setEmail(event.target.value.replace(/\s/g, ''))} placeholder="name@gmail.com" className="mt-1 w-full bg-slate-900 border border-slate-800 rounded-lg px-3 py-2 text-xs text-white" />
            </label>
          )}
          <label className="block text-xs font-semibold text-slate-300">
            Batch
            {mode === 'signup' ? (
              <input readOnly value={publicBatchName(batchName)} className="mt-1 w-full bg-slate-900 border border-slate-800 rounded-lg px-3 py-2 text-xs text-slate-300" />
            ) : (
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
            )}
          </label>
          <label className="block text-xs font-semibold text-slate-300">
            Graduation year
            <input inputMode="numeric" value={graduationYear} onChange={(event) => setGraduationYear(event.target.value)} placeholder="e.g. 2026" className="mt-1 w-full bg-slate-900 border border-slate-800 rounded-lg px-3 py-2 text-xs text-white font-mono" />
          </label>
          <label className="block text-xs font-semibold text-slate-300">
            LinkedIn profile
            <input type="url" value={linkedinUrl} onChange={(event) => setLinkedinUrl(event.target.value)} placeholder="https://linkedin.com/in/username" className="mt-1 w-full bg-slate-900 border border-slate-800 rounded-lg px-3 py-2 text-xs text-white" />
          </label>
          <label className="block text-xs font-semibold text-slate-300">
            Facebook profile
            <input type="url" value={facebookUrl} onChange={(event) => setFacebookUrl(event.target.value)} placeholder="https://facebook.com/username" className="mt-1 w-full bg-slate-900 border border-slate-800 rounded-lg px-3 py-2 text-xs text-white" />
          </label>
          <label className="block text-xs font-semibold text-slate-300">
            Country you live in
            <CountrySelect value={country} onChange={setCountry} className="mt-1" />
            <span className="mt-1 block text-[10px] text-slate-500">Shown on the alumni world map.</span>
          </label>
          <div className="sm:col-span-2">
            <span className="block text-xs font-semibold text-slate-300 mb-1.5">Home district</span>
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

        <label className="block text-xs font-semibold text-slate-300">
          Headline
          <input value={headline} onChange={(event) => setHeadline(event.target.value)} placeholder="e.g. Part-time analyst | BBA 06" className="mt-1 w-full bg-slate-900 border border-slate-800 rounded-lg px-3 py-2 text-xs text-white" />
        </label>
        <label className="block text-xs font-semibold text-slate-300">
          Short bio
          <textarea rows={3} value={bio} onChange={(event) => setBio(event.target.value)} className="mt-1 w-full bg-slate-900 border border-slate-800 rounded-lg px-3 py-2 text-xs text-white" />
        </label>

        {errorMessage && (
          <div className="p-3 rounded-lg bg-rose-950/40 border border-rose-500/30 text-rose-300 text-xs">{errorMessage}</div>
        )}

        <button type="submit" disabled={loading} className="w-full py-3 rounded-xl bg-[#157F4A] hover:bg-brand-600 text-white text-sm font-semibold disabled:opacity-50">
          {loading ? 'Saving...' : mode === 'signup' ? 'Create account' : mode === 'edit' ? 'Save profile' : 'Submit profile'}
        </button>
      </form>
      {savedOpen && <SavedDialog onClose={() => setSavedOpen(false)} />}
    </div>
  );
};
