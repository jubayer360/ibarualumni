import React, { useState } from 'react';
import { Send, CheckCircle2, GraduationCap, User, Mail, Phone, Briefcase, Sparkles, Building2, MapPin } from 'lucide-react';
import { submissionService } from '../../services/submission-service';
import { batchService } from '../../services/batch-service';
import { organizationService } from '../../services/organization-service';
import { BatchSearchField } from '../shared/BatchSearchField';
import { emptyRole, RoleDraft, RoleHistoryFields } from './RoleHistoryFields';
import { BangladeshGeoDropdown, BangladeshGeoSelection } from '../shared/BangladeshGeoDropdown';
import { normalizePhoneNumber } from '../../lib/phone-utils';
import { alumniInviteService } from '../../services/alumni-invite-service';

interface PublicSubmissionFormProps {
  onSuccess: () => void;
  onRequestSignIn?: () => void;
  defaultMode?: 'student' | 'alumni';
  invite?: { token: string; email: string; used: boolean } | null;
}

export const PublicSubmissionForm: React.FC<PublicSubmissionFormProps> = ({ 
  onSuccess,
  onRequestSignIn,
  defaultMode = 'student',
  invite = null
}) => {
  const lockedAlumni = Boolean(invite);
  const [formMode, setFormMode] = useState<'student' | 'alumni'>(lockedAlumni ? 'alumni' : defaultMode);
  const [name, setName] = useState('');
  const [email, setEmail] = useState(invite?.email || '');
  const [phone, setPhone] = useState('');
  const [studentId, setStudentId] = useState('');
  const [batchCode, setBatchCode] = useState('');
  const [roles, setRoles] = useState<RoleDraft[]>([]);
  const [academicStatus, setAcademicStatus] = useState('Undergraduate Student');
  
  // Geographic Location Fields (Bangladesh Administrative Hierarchy)
  const [geoData, setGeoData] = useState<BangladeshGeoSelection>({
    division: 'Rajshahi',
    district: 'Rajshahi',
    upazila: '',
    union_name: ''
  });

  const [headline, setHeadline] = useState('');
  const [city, setCity] = useState('Rajshahi');
  const [linkedin, setLinkedin] = useState('');
  const [bio, setBio] = useState('');

  const [submitted, setSubmitted] = useState(false);
  const batches = batchService.getAllBatches();
  const organizations = organizationService.getAllOrganizations();

  const handleModeChange = (mode: 'student' | 'alumni') => {
    setFormMode(mode);
    setRoles([]);
    if (mode === 'student') {
      setAcademicStatus('Undergraduate Student');
      setCity('Rajshahi');
    } else {
      setAcademicStatus('Graduated');
      setCity('Dhaka');
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();

    const filledRoles = roles.filter((roleItem) => roleItem.organization_name.trim() && roleItem.job_title.trim());
    const currentRole = filledRoles.find((roleItem) => roleItem.is_current) || filledRoles[0];

    if (invite) alumniInviteService.consume(invite.token);

    submissionService.submitProfile({
      submitter_name: name,
      submitter_email: email,
      submitter_phone: phone || undefined,
      student_id: studentId || undefined,
      batch_code: batchCode,
      submission_type: formMode === 'student' ? 'student_onboarding' : 'new_profile',
      submission_data: {
        headline: headline || undefined,
        current_company: currentRole?.organization_name,
        current_role: currentRole?.job_title,
        employment: filledRoles.map((roleItem) => ({
          organization_name: roleItem.organization_name.trim(),
          job_title: roleItem.job_title.trim(),
          employment_type: roleItem.employment_type,
          is_current: roleItem.is_current,
          start_year: roleItem.start_year,
          end_year: roleItem.end_year || undefined,
        })),
        city: geoData.district || city || 'Rajshahi',
        country: 'Bangladesh',
        division: geoData.division || undefined,
        district: geoData.district || undefined,
        upazila: geoData.upazila || undefined,
        union_name: geoData.union_name || undefined,
        linkedin_url: linkedin || undefined,
        bio
      }
    });

    setSubmitted(true);
  };

  if (invite?.used) {
    return (
      <div className="max-w-xl mx-auto px-4 py-16 text-center animate-in fade-in duration-200">
        <div className="glass-panel p-8 rounded-2xl border border-slate-700">
          <h2 className="text-xl font-bold text-white mb-2">This link has already been used</h2>
          <p className="text-xs text-slate-300 leading-relaxed">
            Ask for a new alumni link if you still need to submit your profile.
          </p>
        </div>
      </div>
    );
  }

  if (submitted) {
    return (
      <div className="max-w-xl mx-auto px-4 py-16 text-center animate-in fade-in duration-200">
        <div className="glass-panel p-8 rounded-2xl border border-emerald-500/30">
          <div className="w-12 h-12 rounded-full bg-emerald-500/20 text-emerald-400 flex items-center justify-center mx-auto mb-4 border border-emerald-500/30">
            <CheckCircle2 className="w-6 h-6" />
          </div>
          <h2 className="text-xl font-bold text-white mb-2">
            {formMode === 'student' ? 'Student Registration Received' : 'Alumni Submission Received'}
          </h2>
          <p className="text-xs text-slate-300 leading-relaxed mb-6">
            Thank you, <span className="text-white font-semibold">{name}</span>. Your details have been recorded for administrative verification against official university records.
          </p>
          <button
            onClick={onSuccess}
            className="px-5 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-xs font-semibold"
          >
            Return to Directory
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-2xl mx-auto px-4 py-10 animate-in fade-in duration-200">
      {/* Top Selector: Student Sign Up vs Alumni Submission */}
      <div className="text-center mb-6">
        <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-blue-500/10 border border-blue-500/25 text-blue-300 text-xs font-medium mb-3">
          <Sparkles className="w-3.5 h-3.5 text-blue-400" />
          <span>Institutional Registration Portal</span>
        </div>
        <h1 className="text-2xl sm:text-3xl font-bold text-white tracking-tight">
          {lockedAlumni ? 'Submit your profile' : 'Submit your details'}
        </h1>
        <p className="text-xs sm:text-sm text-slate-400 mt-1 max-w-md mx-auto">
          {lockedAlumni
            ? 'This private link is yours. Fill in your own alumni details for review.'
            : formMode === 'student'
            ? 'Enrolled undergraduate students can register their living profile and home location into the IBA RU directory.'
            : 'Submit your alumni profile details for administrative verification and publication in the IBA RU directory.'}
        </p>
        {onRequestSignIn && !lockedAlumni && (
          <button
            type="button"
            onClick={onRequestSignIn}
            className="mt-3 text-[11px] text-slate-400 hover:text-blue-300 underline underline-offset-2"
          >
            Already have an account? Log in
          </button>
        )}

        {/* Toggle Pills */}
        {!lockedAlumni && (
        <div className="inline-flex p-1 rounded-xl bg-slate-900/90 border border-slate-800 mt-4">
          <button
            type="button"
            onClick={() => handleModeChange('student')}
            className={`px-4 py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
              formMode === 'student'
                ? 'bg-blue-600 text-white shadow-sm'
                : 'text-slate-400 hover:text-white'
            }`}
          >
            <GraduationCap className="w-3.5 h-3.5 inline-block mr-1.5" />
            Student sign up
          </button>
          <button
            type="button"
            onClick={() => handleModeChange('alumni')}
            className={`px-4 py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
              formMode === 'alumni'
                ? 'bg-blue-600 text-white shadow-sm'
                : 'text-slate-400 hover:text-white'
            }`}
          >
            <Briefcase className="w-3.5 h-3.5 inline-block mr-1.5" />
            Alumni Submission
          </button>
        </div>
        )}
      </div>

      <div className="glass-panel p-6 sm:p-8 rounded-2xl border border-blue-500/20">
        <form onSubmit={handleSubmit} className="space-y-4">
          {/* Official Name & Batch */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-300 mb-1">
                Full Official Name *
              </label>
              <input
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder={formMode === 'student' ? 'e.g. Mahir Faisal' : 'e.g. Tanveer Rahman'}
                className="w-full bg-slate-900 border border-slate-800 rounded-lg px-3 py-2 text-xs text-white focus:outline-none focus:border-blue-500/50"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-300 mb-1">
                Batch Cohort *
              </label>
              <BatchSearchField
                options={batches.map((batch) => ({
                  value: batch.code,
                  label: batch.name,
                  searchText: `${batch.name} ${batch.code}`,
                }))}
                value={batchCode}
                onChange={setBatchCode}
              />
            </div>
          </div>

          {/* Contact Email & Student ID */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-300 mb-1">
                Contact Email *
              </label>
              <input
                type="email"
                required
                readOnly={lockedAlumni}
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="e.g. student@iba.edu.bd"
                className="w-full bg-slate-900 border border-slate-800 rounded-lg px-3 py-2 text-xs text-white focus:outline-none focus:border-blue-500/50 read-only:text-slate-400"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-300 mb-1 flex items-center justify-between">
                <span>Student ID {formMode === 'student' ? '(10 Digits) *' : '(Optional)'}</span>
                {formMode === 'student' && (
                  <span className="text-[10px] text-blue-400 font-mono">Required</span>
                )}
              </label>
              <input
                type="text"
                inputMode="numeric"
                pattern="[0-9]*"
                required={formMode === 'student'}
                value={studentId}
                onChange={(e) => setStudentId(e.target.value.replace(/\D/g, ''))}
                placeholder="e.g. 2113285102"
                className="w-full bg-slate-900 border border-slate-800 rounded-lg px-3 py-2 text-xs text-white font-mono focus:outline-none focus:border-blue-500/50"
              />
            </div>
          </div>

          {/* Phone */}
          <div>
            <label className="block text-xs font-semibold text-slate-300 mb-1 flex items-center justify-between">
              <span>Contact Phone (Optional)</span>
              {phone.trim() && (
                <span className={normalizePhoneNumber(phone).isValid ? 'text-emerald-400 font-mono text-[10px]' : 'text-amber-400 font-mono text-[10px]'}>
                  {normalizePhoneNumber(phone).isValid 
                    ? `✓ Normalized: ${normalizePhoneNumber(phone).formatted}` 
                    : 'Format: 017XXXXXXXX'}
                </span>
              )}
            </label>
            <input
              type="tel"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="e.g. 01712345678 or +88017XXXXXXXX"
              className="w-full bg-slate-900 border border-slate-800 rounded-lg px-3 py-2 text-xs text-white font-mono focus:outline-none focus:border-blue-500/50"
            />
          </div>

          <div className="pt-2 pb-1">
            <span className="block text-xs font-semibold text-slate-300 mb-1.5">Home district</span>
            <BangladeshGeoDropdown
              initialDivision={geoData.division}
              initialDistrict={geoData.district}
              initialUpazila={geoData.upazila}
              onChange={setGeoData}
              required={formMode === 'student'}
            />
          </div>

          {/* Professional or Academic Background */}
          <div className="pt-2 border-t border-slate-800/80">
            <span className="text-[11px] font-mono uppercase text-blue-400 block mb-3">
              {formMode === 'student' ? 'Academic & Career Status' : 'Professional Background'}
            </span>

            {formMode === 'student' && (
              <div className="mb-3">
                <label className="block text-xs font-semibold text-slate-300 mb-1">Student status</label>
                <select
                  value={academicStatus}
                  onChange={(e) => setAcademicStatus(e.target.value)}
                  className="w-full bg-slate-900 border border-slate-800 rounded-lg px-3 py-2 text-xs text-white focus:outline-none focus:border-blue-500/50"
                >
                  <option value="Final Year / Graduating">Final Year / Graduating</option>
                  <option value="Undergraduate Student">Undergraduate Student</option>
                </select>
              </div>
            )}
            <RoleHistoryFields
              roles={roles}
              organizations={organizations}
              mode={formMode}
              onChange={setRoles}
              onAdd={() => setRoles((prev) => [emptyRole(formMode), ...prev])}
            />

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mb-3">
              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1">
                  Professional Headline / Focus
                </label>
                <input
                  type="text"
                  value={headline}
                  onChange={(e) => setHeadline(e.target.value)}
                  placeholder={formMode === 'student' ? 'e.g. Finance Major | Case Competitor' : 'e.g. Marketing Lead | FMCG Strategist'}
                  className="w-full bg-slate-900 border border-slate-800 rounded-lg px-3 py-2 text-xs text-white focus:outline-none focus:border-blue-500/50"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1">
                  LinkedIn Profile URL
                </label>
                <input
                  type="url"
                  value={linkedin}
                  onChange={(e) => setLinkedin(e.target.value)}
                  placeholder="https://linkedin.com/in/..."
                  className="w-full bg-slate-900 border border-slate-800 rounded-lg px-3 py-2 text-xs text-white focus:outline-none focus:border-blue-500/50"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-300 mb-1">
                Short Biography / Campus Journey
              </label>
              <textarea
                rows={3}
                value={bio}
                onChange={(e) => setBio(e.target.value)}
                placeholder={formMode === 'student' 
                  ? 'Tell the network about your academic journey, clubs, case competitions, or career ambitions...'
                  : 'Summary of your career achievements, areas of expertise, or campus journey...'}
                className="w-full bg-slate-900 border border-slate-800 rounded-lg px-3 py-2 text-xs text-white focus:outline-none focus:border-blue-500/50"
              />
            </div>
          </div>

          <button
            type="submit"
            className="w-full mt-4 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-500 text-white font-semibold text-xs shadow-md shadow-blue-600/20 transition-all flex items-center justify-center gap-2 cursor-pointer"
          >
            <Send className="w-3.5 h-3.5" />
            <span>
              {formMode === 'student' 
                ? 'Register Student Profile for Review' 
                : 'Submit for Administrative Review'}
            </span>
          </button>
        </form>
      </div>
    </div>
  );
};
