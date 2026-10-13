import React, { useState, useEffect, useMemo, useRef } from 'react';
import { 
  User, 
  Briefcase, 
  GraduationCap, 
  Sparkles, 
  Globe, 
  ShieldCheck, 
  Building2, 
  Save, 
  Send, 
  CheckCircle2, 
  Smartphone, 
  Monitor, 
  Bell, 
  ChevronRight, 
  ArrowLeft
} from 'lucide-react';
import { profileService } from '../../services/profile-service';
import { batchService } from '../../services/batch-service';
import { customFieldService } from '../../services/custom-field-service';
import { profileUpdateService } from '../../services/profile-update-service';
import { 
  AlumniProfile, 
  EmploymentHistory, 
  EducationHistory, 
  SocialLink, 
  IBAJourneyItem 
} from '../../types/database.types';
import { useLiveRecords } from '../../hooks/useLiveRecords';
import { AlumniProfileDisplay } from './AlumniProfileDisplay';
import { BasicInfoSection } from './editor/BasicInfoSection';
import { CurrentPositionSection } from './editor/CurrentPositionSection';
import { CareerHistorySection } from './editor/CareerHistorySection';
import { EducationSection } from './editor/EducationSection';
import { SkillsInterestsSection } from './editor/SkillsInterestsSection';
import { LinksVisibilitySection } from './editor/LinksVisibilitySection';

interface UpdateProfileViewProps {
  initialSlug?: string;
  initialProfileId?: string;
  onViewPublicProfile: (slug: string) => void;
  onBackToDirectory: () => void;
}

type SectionKey = 'basic' | 'position' | 'career' | 'education' | 'skills' | 'links';

interface SectionNavConfig {
  id: SectionKey;
  label: string;
  desc: string;
  icon: React.ElementType;
}

const SECTIONS: SectionNavConfig[] = [
  { id: 'basic', label: 'Basic Information', desc: 'Name, photo, batch, email & bio', icon: User },
  { id: 'position', label: 'Current Position', desc: 'Organization, role, industry, location', icon: Briefcase },
  { id: 'career', label: 'Career History', desc: 'Past roles and experience timeline', icon: Building2 },
  { id: 'education', label: 'Education', desc: 'Degrees, majors and institutions', icon: GraduationCap },
  { id: 'skills', label: 'Skills & Interests', desc: 'Skills, focus areas, languages & journey', icon: Sparkles },
  { id: 'links', label: 'Links & Visibility', desc: 'LinkedIn, personal links & privacy', icon: Globe }
];

const BLANK_PROFILE_ID = 'prof-blank';

const emptyProfile = (): Partial<AlumniProfile> => ({
  id: BLANK_PROFILE_ID,
  display_name: '',
  official_name: '',
  slug: '',
  is_directory_visible: false,
  verification_status: 'unverified'
});

export const UpdateProfileView: React.FC<UpdateProfileViewProps> = ({
  initialSlug,
  initialProfileId,
  onViewPublicProfile,
  onBackToDirectory
}) => {
  const [selectedProfileId] = useState<string>(() => {
    if (initialProfileId && profileService.getEditableRecordById(initialProfileId)) {
      return initialProfileId;
    }
    if (initialSlug) {
      const rec = profileService.getFullRecordBySlug(initialSlug);
      if (rec) return rec.profile.id;
    }
    return BLANK_PROFILE_ID;
  });

  // Active section
  const [activeSection, setActiveSection] = useState<SectionKey>('basic');

  // Preview device toggle: 'desktop' | 'mobile'
  const [previewDevice, setPreviewDevice] = useState<'desktop' | 'mobile'>('desktop');

  // Mobile layout tab: 'editor' | 'preview'
  const [mobileTab, setMobileTab] = useState<'editor' | 'preview'>('editor');

  // Profile editable state
  const [profile, setProfile] = useState<Partial<AlumniProfile>>({});
  const [employment, setEmployment] = useState<EmploymentHistory[]>([]);
  const [education, setEducation] = useState<EducationHistory[]>([]);
  const [socials, setSocials] = useState<SocialLink[]>([]);
  const [skills, setSkills] = useState<string[]>([]);
  const [interests, setInterests] = useState<string[]>([]);
  const [languages, setLanguages] = useState<string[]>([]);
  const [journey, setJourney] = useState<IBAJourneyItem[]>([]);
  const [jobFunction, setJobFunction] = useState('');

  // Dirty state tracking for unsaved changes
  const [isDirty, setIsDirty] = useState(false);

  // Notifications popup state
  const [showNotifications, setShowNotifications] = useState(false);

  // Review modal state
  const [showReviewModal, setShowReviewModal] = useState(false);
  const [submitSuccessNotice, setSubmitSuccessNotice] = useState('');
  const [draftSavedNotice, setDraftSavedNotice] = useState('');

  // Load profile data into state
  const loadProfile = (profileId: string) => {
    const clearEditor = () => {
      setProfile(emptyProfile());
      setEmployment([]);
      setEducation([]);
      setSocials([]);
      setSkills([]);
      setInterests([]);
      setLanguages([]);
      setJourney([]);
      setJobFunction('');
      setIsDirty(false);
    };

    if (profileId === BLANK_PROFILE_ID) {
      clearEditor();
      return;
    }

    const rec = profileService.getEditableRecordById(profileId) || profileService.getFullRecordById(profileId);
    if (!rec) {
      clearEditor();
      return;
    }

    const storedFields = customFieldService.getProfileFieldValues(rec.profile.id);
    const storedList = (fieldId: string): string[] => {
      const value = storedFields.find((entry) => entry.custom_field_id === fieldId)?.value_json;
      return Array.isArray(value) ? value.filter((item): item is string => typeof item === 'string') : [];
    };
    const storedJourney = storedFields.find((entry) => entry.custom_field_id === 'cf-journey')?.value_json;
    const storedJob = storedFields.find((entry) => entry.custom_field_id === 'cf-job-function')?.value_text;

    setProfile({ ...rec.profile });
    setEmployment([...rec.employment]);
    setEducation([...rec.education]);
    setSocials([...rec.socials]);
    setSkills(storedList('cf-skills'));
    setInterests(storedList('cf-interests'));
    setLanguages([]);
    setJourney(Array.isArray(storedJourney) ? storedJourney as IBAJourneyItem[] : []);
    setJobFunction(storedJob || '');
    setIsDirty(false);
  };

  useEffect(() => {
    loadProfile(selectedProfileId);
  }, [selectedProfileId]);

  const liveTick = useLiveRecords();
  const isDirtyRef = useRef(isDirty);
  isDirtyRef.current = isDirty;

  useEffect(() => {
    if (liveTick === 0 || isDirtyRef.current) return;
    loadProfile(selectedProfileId);
  }, [liveTick, selectedProfileId]);

  // Profile Completeness Calculation (100% data-driven)
  const completeness = useMemo(() => {
    let score = 0;
    if (profile.display_name?.trim()) score += 15;
    if (profile.avatar_url) score += 15;
    if (profile.bio && profile.bio.trim().length > 10) score += 15;
    if (profile.current_organization_name && profile.current_job_title) score += 20;
    if (employment.length > 0) score += 10;
    if (education.length > 0) score += 10;
    if (skills.length >= 2) score += 10;
    if (socials.some(s => s.platform === 'linkedin')) score += 5;
    return Math.min(100, score);
  }, [profile, employment, education, skills, socials]);

  // Handle updates to profile fields
  const handleProfileChange = (updates: Partial<AlumniProfile>) => {
    setProfile(prev => ({ ...prev, ...updates }));
    setIsDirty(true);
  };

  const handleEmploymentChange = (records: EmploymentHistory[]) => {
    setEmployment(records);
    setIsDirty(true);
  };

  const handleEducationChange = (records: EducationHistory[]) => {
    setEducation(records);
    setIsDirty(true);
  };

  const handleSocialsChange = (records: SocialLink[]) => {
    setSocials(records);
    setIsDirty(true);
  };

  const handleSkillsChange = (newSkills: string[]) => {
    setSkills(newSkills);
    setIsDirty(true);
  };

  const handleInterestsChange = (newInterests: string[]) => {
    setInterests(newInterests);
    setIsDirty(true);
  };

  const handleLanguagesChange = (newLanguages: string[]) => {
    setLanguages(newLanguages);
    setIsDirty(true);
  };

  const handleJourneyChange = (newJourney: IBAJourneyItem[]) => {
    setJourney(newJourney);
    setIsDirty(true);
  };

  // Section completion checks
  const isSectionComplete = (key: SectionKey): boolean => {
    switch (key) {
      case 'basic':
        return Boolean(profile.display_name && profile.bio);
      case 'position':
        return Boolean(profile.current_organization_name && profile.current_job_title);
      case 'career':
        return employment.length > 0;
      case 'education':
        return education.length > 0;
      case 'skills':
        return skills.length >= 2;
      case 'links':
        return socials.length > 0;
      default:
        return false;
    }
  };

  // Save a private draft. The published directory record stays as last approved.
  const handleSaveDraft = () => {
    if (!profile.id) return;

    sessionStorage.setItem(`iba_profile_draft_${profile.id}`, JSON.stringify({
      profile,
      employment,
      education,
      socials,
      skills,
      interests,
      journey,
      jobFunction
    }));

    setIsDirty(false);
    setDraftSavedNotice('Draft saved in this session. The published profile stays unchanged until an admin approves it.');
    setTimeout(() => setDraftSavedNotice(''), 3500);
  };

  // Submit for Review
  const handleSubmitForReview = () => {
    if (!profile.id) return;

    const stored = profileService.getEditableRecordById(profile.id);
    const published = stored?.profile;

    profileUpdateService.submitProfileUpdate({
      person_id: profile.id,
      person_name: profile.display_name || published?.display_name || 'Alumnus',
      person_avatar: profile.avatar_url || published?.avatar_url || '',
      person_batch: batch?.name || '',
      person_batch_code: batch?.code || '',
      linkedin_url: socials.find(s => s.platform === 'linkedin')?.url,
      update_type: 'Profile update',
      current: {
        company: published?.current_organization_name || '',
        designation: published?.current_job_title || '',
        industry: '',
        location: [published?.location_city, published?.location_country].filter(Boolean).join(', ')
      },
      updated: {
        company: profile.current_organization_name || '',
        designation: profile.current_job_title || '',
        industry: '',
        location: [profile.location_city, profile.location_country].filter(Boolean).join(', ')
      },
      admin_notes: `Profile update submitted for approval. Completeness ${completeness}%.`
    });

    setShowReviewModal(false);
    setSubmitSuccessNotice('Your update was submitted for approval. The published profile stays as it is until an admin approves it.');
    setTimeout(() => setSubmitSuccessNotice(''), 5000);
  };

  const batch = profile.batch_id ? batchService.getBatchById(profile.batch_id) : undefined;
  const studentId = profile.batch_member_id?.replace(/^bm-(?:mock-)?/, '') || '';

  return (
    <div className="min-h-screen bg-[#040711] text-slate-100 flex flex-col pb-12 animate-in fade-in duration-300">
      {/* Toast Feedback */}
      {draftSavedNotice && (
        <div className="fixed bottom-6 right-6 z-50 p-4 rounded-xl bg-slate-900 border border-blue-500/50 text-white shadow-2xl flex items-center gap-3 animate-in fade-in slide-in-from-bottom-2">
          <CheckCircle2 className="w-5 h-5 text-blue-400" />
          <span className="text-xs font-semibold">{draftSavedNotice}</span>
        </div>
      )}

      {submitSuccessNotice && (
        <div className="fixed bottom-6 right-6 z-50 p-4 rounded-xl bg-blue-600 border border-blue-400 text-white shadow-2xl shadow-blue-500/40 flex items-center gap-3 animate-in fade-in slide-in-from-bottom-2">
          <CheckCircle2 className="w-5 h-5 text-emerald-300" />
          <span className="text-xs font-semibold">{submitSuccessNotice}</span>
        </div>
      )}

      {/* Top Workspace Header Bar */}
      <div className="border-b border-slate-800/80 bg-[#070D1F]/90 backdrop-blur-md sticky top-0 z-30">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-3 flex flex-wrap items-center justify-between gap-3">
          {/* Back & Title */}
          <div className="flex items-center gap-3 min-w-0">
            <button
              onClick={onBackToDirectory}
              className="p-2 rounded-xl bg-slate-900 border border-slate-800 text-slate-400 hover:text-white transition-colors cursor-pointer group"
              title="Back to Directory"
            >
              <ArrowLeft className="w-4 h-4 group-hover:-translate-x-0.5 transition-transform" />
            </button>

            <div>
              <div className="flex items-center gap-2">
                <h1 className="text-base sm:text-lg font-bold text-white tracking-tight">
                  Edit Profile
                </h1>
                {isDirty && (
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-mono bg-amber-500/15 text-amber-300 border border-amber-500/30">
                    <span className="w-1.5 h-1.5 rounded-full bg-amber-400 animate-pulse" />
                    Unsaved Changes
                  </span>
                )}
              </div>
              <p className="text-xs text-slate-400 hidden sm:block">
                Keep your information up to date to stay connected with the IBA network.
              </p>
            </div>
          </div>

          {/* Center: Profile Completeness Widget */}
          <div className="hidden md:flex items-center gap-3 px-3.5 py-1.5 rounded-xl bg-slate-950/80 border border-slate-800 text-xs">
            <div className="text-slate-400 font-medium">
              Profile completeness
            </div>
            <div className="w-24 h-2 rounded-full bg-slate-800 overflow-hidden">
              <div
                className="h-full bg-gradient-to-r from-blue-500 to-indigo-500 transition-all duration-500"
                style={{ width: `${completeness}%` }}
              />
            </div>
            <span className="font-mono font-bold text-blue-400">{completeness}%</span>
          </div>

          <div className="flex items-center gap-2.5">
            <div className="relative">
              <button
                onClick={() => setShowNotifications(!showNotifications)}
                className="p-2 rounded-xl bg-slate-900 border border-slate-800 text-slate-300 hover:text-white transition-colors relative cursor-pointer"
                title="Notifications"
              >
                <Bell className="w-4 h-4" />
              </button>

              {showNotifications && (
                <div className="absolute right-0 top-full mt-2 w-72 rounded-2xl bg-[#070D1F] border border-slate-800 shadow-2xl p-3 z-50 animate-in fade-in zoom-in-95 duration-150">
                  <div className="pb-2 border-b border-slate-800/80 mb-2">
                    <span className="text-xs font-bold text-white">Alumni Notifications</span>
                  </div>
                  <p className="text-xs text-slate-400 px-1 py-2">No notifications.</p>
                </div>
              )}
            </div>

            {/* Save Draft Button */}
            <button
              onClick={handleSaveDraft}
              className="px-3 py-1.5 rounded-xl bg-slate-900 hover:bg-slate-800 border border-slate-800 text-xs text-slate-200 hover:text-white transition-colors flex items-center gap-1.5 cursor-pointer shadow-xs"
            >
              <Save className="w-3.5 h-3.5 text-blue-400" />
              <span className="hidden sm:inline">Save Draft</span>
            </button>

            {/* Submit for Review Button */}
            <button
              onClick={() => setShowReviewModal(true)}
              className="px-3.5 py-1.5 rounded-xl bg-[#0066FF] hover:bg-blue-600 text-white text-xs font-semibold shadow-md shadow-blue-600/30 transition-all flex items-center gap-1.5 cursor-pointer"
            >
              <Send className="w-3.5 h-3.5" />
              <span>Submit for Review</span>
            </button>
          </div>
        </div>
      </div>

      {/* Mobile/Tablet Switcher (Editor vs Live Preview) */}
      <div className="lg:hidden max-w-7xl mx-auto px-4 pt-3 w-full">
        <div className="flex items-center p-1 rounded-xl bg-slate-900/90 border border-slate-800">
          <button
            onClick={() => setMobileTab('editor')}
            className={`flex-1 py-2 rounded-lg text-xs font-semibold transition-all ${
              mobileTab === 'editor'
                ? 'bg-blue-600 text-white shadow-md shadow-blue-600/30'
                : 'text-slate-400 hover:text-white'
            }`}
          >
            ✏️ Profile Editor
          </button>
          <button
            onClick={() => setMobileTab('preview')}
            className={`flex-1 py-2 rounded-lg text-xs font-semibold transition-all flex items-center justify-center gap-1.5 ${
              mobileTab === 'preview'
                ? 'bg-blue-600 text-white shadow-md shadow-blue-600/30'
                : 'text-slate-400 hover:text-white'
            }`}
          >
            <span>👁️ Live Preview</span>
            <span className="text-[10px] font-mono px-1.5 py-0.2 rounded bg-emerald-500/20 text-emerald-300">
              {completeness}%
            </span>
          </button>
        </div>
      </div>

      {/* Main Dual-Column Split Workspace */}
      <div className="max-w-7xl mx-auto px-3 sm:px-6 lg:px-8 pt-4 sm:pt-6 w-full flex-1">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          {/* ========================================================= */}
          {/* LEFT: Profile Editing Interface (7 cols on desktop)       */}
          {/* ========================================================= */}
          <div className={`lg:col-span-7 space-y-4 ${mobileTab === 'preview' ? 'hidden lg:block' : 'block'}`}>
            {/* Vertical Multi-Section Step Navigation */}
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2 bg-slate-950/70 p-2 rounded-2xl border border-slate-800/80">
              {SECTIONS.map(sec => {
                const isActive = activeSection === sec.id;
                const complete = isSectionComplete(sec.id);
                const Icon = sec.icon;

                return (
                  <button
                    key={sec.id}
                    onClick={() => setActiveSection(sec.id)}
                    className={`flex flex-col items-center justify-center text-center p-2.5 rounded-xl transition-all cursor-pointer relative ${
                      isActive
                        ? 'bg-blue-600/20 text-white border border-blue-500/50 shadow-md shadow-blue-950/50'
                        : 'text-slate-400 hover:text-white hover:bg-slate-900/60 border border-transparent'
                    }`}
                  >
                    <div className="relative mb-1">
                      <Icon className={`w-4 h-4 ${isActive ? 'text-blue-400' : 'text-slate-400'}`} />
                      {complete && (
                        <CheckCircle2 className="w-2.5 h-2.5 text-emerald-400 absolute -top-1 -right-1" />
                      )}
                    </div>
                    <span className="text-xs font-semibold leading-tight">{sec.label.split(' ')[0]}</span>
                    <span className="text-[10px] text-slate-400 mt-0.5 truncate max-w-full">
                      {complete ? 'Complete' : 'Pending'}
                    </span>
                  </button>
                );
              })}
            </div>

            {/* Active Section Form Card */}
            <div className="bg-[#070D1F]/90 border border-slate-800 rounded-2xl p-5 sm:p-6 shadow-xl relative backdrop-blur-sm">
              {activeSection === 'basic' && (
                <BasicInfoSection
                  profile={profile}
                  batchName={batch?.name}
                  batchCode={batch?.code}
                  studentId={studentId}
                  onChange={handleProfileChange}
                />
              )}

              {activeSection === 'position' && (
                <CurrentPositionSection
                  profile={profile}
                  jobFunction={jobFunction}
                  onChange={handleProfileChange}
                  onJobFunctionChange={setJobFunction}
                />
              )}

              {activeSection === 'career' && (
                <CareerHistorySection
                  employment={employment}
                  currentOrgName={profile.current_organization_name}
                  onChange={handleEmploymentChange}
                />
              )}

              {activeSection === 'education' && (
                <EducationSection
                  education={education}
                  batchName={batch?.name}
                  batchCode={batch?.code}
                  onChange={handleEducationChange}
                />
              )}

              {activeSection === 'skills' && (
                <SkillsInterestsSection
                  skills={skills}
                  interests={interests}
                  languages={languages}
                  journey={journey}
                  onSkillsChange={handleSkillsChange}
                  onInterestsChange={handleInterestsChange}
                  onLanguagesChange={handleLanguagesChange}
                  onJourneyChange={handleJourneyChange}
                />
              )}

              {activeSection === 'links' && (
                <LinksVisibilitySection
                  socials={socials}
                  profile={profile}
                  onSocialsChange={handleSocialsChange}
                  onProfileChange={handleProfileChange}
                />
              )}

              {/* Section Bottom Navigator */}
              <div className="flex items-center justify-between pt-6 mt-6 border-t border-slate-800/80">
                <button
                  type="button"
                  onClick={() => {
                    const currentIndex = SECTIONS.findIndex(s => s.id === activeSection);
                    if (currentIndex > 0) setActiveSection(SECTIONS[currentIndex - 1].id);
                  }}
                  disabled={activeSection === SECTIONS[0].id}
                  className="px-3 py-1.5 rounded-xl border border-slate-800 text-xs text-slate-400 hover:text-white disabled:opacity-30 disabled:pointer-events-none"
                >
                  ← Previous Section
                </button>

                <button
                  type="button"
                  onClick={() => {
                    const currentIndex = SECTIONS.findIndex(s => s.id === activeSection);
                    if (currentIndex < SECTIONS.length - 1) setActiveSection(SECTIONS[currentIndex + 1].id);
                  }}
                  disabled={activeSection === SECTIONS[SECTIONS.length - 1].id}
                  className="px-4 py-1.5 rounded-xl bg-blue-600/30 hover:bg-blue-600/50 text-blue-300 border border-blue-500/40 text-xs font-semibold disabled:opacity-30 disabled:pointer-events-none flex items-center gap-1"
                >
                  <span>Next Section</span>
                  <ChevronRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          </div>

          {/* ========================================================= */}
          {/* RIGHT: Live Public-Profile Preview (5 cols on desktop)    */}
          {/* ========================================================= */}
          <div className={`lg:col-span-5 ${mobileTab === 'editor' ? 'hidden lg:block' : 'block'}`}>
            <div className="sticky top-20 space-y-3">
              {/* Preview Header Bar */}
              <div className="bg-[#070D1F] border border-blue-500/30 rounded-2xl p-3.5 shadow-xl flex items-center justify-between gap-3">
                <div className="flex items-center gap-2">
                  <div className="w-2.5 h-2.5 rounded-full bg-emerald-400 animate-pulse" />
                  <div>
                    <h3 className="text-xs font-bold text-white uppercase tracking-wider font-mono">
                      Live Directory Preview
                    </h3>
                    <p className="text-[11px] text-slate-400">
                      How others will see you on the IBA RU network
                    </p>
                  </div>
                </div>

                {/* Viewport device switcher */}
                <div className="flex items-center gap-1 p-1 rounded-xl bg-slate-900 border border-slate-800">
                  <button
                    onClick={() => setPreviewDevice('desktop')}
                    className={`p-1.5 rounded-lg text-xs transition-colors cursor-pointer ${
                      previewDevice === 'desktop'
                        ? 'bg-blue-600 text-white'
                        : 'text-slate-400 hover:text-white'
                    }`}
                    title="Desktop Preview"
                  >
                    <Monitor className="w-3.5 h-3.5" />
                  </button>
                  <button
                    onClick={() => setPreviewDevice('mobile')}
                    className={`p-1.5 rounded-lg text-xs transition-colors cursor-pointer ${
                      previewDevice === 'mobile'
                        ? 'bg-blue-600 text-white'
                        : 'text-slate-400 hover:text-white'
                    }`}
                    title="Mobile Screen Preview"
                  >
                    <Smartphone className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>

              {/* Scrollable Container for Preview */}
              <div className="max-h-[calc(100vh-160px)] overflow-y-auto custom-scrollbar pr-1 rounded-2xl">
                <AlumniProfileDisplay
                  data={{
                    profile: {
                      display_name: profile.display_name || '',
                      official_name: profile.official_name || profile.display_name || '',
                      avatar_url: profile.avatar_url,
                      bio: profile.bio,
                      current_job_title: profile.current_job_title,
                      current_organization_name: profile.current_organization_name,
                      current_organization_id: profile.current_organization_id,
                      location_city: profile.location_city,
                      location_country: profile.location_country,
                      division: profile.division,
                      district: profile.district,
                      upazila: profile.upazila,
                      union_name: profile.union_name,
                      verification_status: profile.verification_status || 'unverified',
                      is_email_public: profile.is_email_public,
                      private_email: profile.private_email
                    },
                    batch: batch ? {
                      id: batch.id,
                      name: batch.name,
                      code: batch.code,
                      graduation_year: batch.graduation_year
                    } : null,
                    employment,
                    education,
                    activities: journey,
                    skills,
                    interests,
                    languages,
                    socials,
                    jobFunction,
                    studentId
                  }}
                  isPreview={true}
                  isMobilePreview={previewDevice === 'mobile'}
                />
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Review & Submit Modal */}
      {showReviewModal && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-[#070D1F] border border-blue-500/40 rounded-2xl p-6 max-w-lg w-full shadow-2xl relative animate-in fade-in zoom-in-95 duration-150">
            <h3 className="text-lg font-bold text-white flex items-center gap-2 mb-2">
              <ShieldCheck className="w-5 h-5 text-blue-400" />
              <span>Submit Profile for Verification</span>
            </h3>

            <p className="text-xs text-slate-300 mb-4 leading-relaxed">
              Your proposed updates will be submitted to the IBA RU institutional verification queue. Once verified by administrators, they are permanently committed to the canonical directory.
            </p>

            <div className="bg-slate-950 p-3.5 rounded-xl border border-slate-800 space-y-2 mb-5 text-xs">
              <div className="flex justify-between text-slate-400">
                <span>Alumnus:</span>
                <span className="text-white font-medium">{profile.display_name}</span>
              </div>
              <div className="flex justify-between text-slate-400">
                <span>Batch Association:</span>
                <span className="text-purple-300 font-mono">{batch?.name || 'Not linked'}</span>
              </div>
              <div className="flex justify-between text-slate-400">
                <span>Current Role:</span>
                <span className="text-white font-medium">
                  {[profile.current_job_title, profile.current_organization_name].filter(Boolean).join(' @ ') || 'Not added'}
                </span>
              </div>
              <div className="flex justify-between text-slate-400">
                <span>Completeness Score:</span>
                <span className="text-blue-400 font-bold">{completeness}%</span>
              </div>
            </div>

            <div className="flex items-center justify-end gap-3">
              <button
                type="button"
                onClick={() => setShowReviewModal(false)}
                className="px-4 py-2 rounded-xl border border-slate-800 text-xs font-medium text-slate-400 hover:text-white"
              >
                Back to Editing
              </button>
              <button
                type="button"
                onClick={handleSubmitForReview}
                className="px-5 py-2 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-xs font-semibold shadow-lg shadow-blue-600/30 flex items-center gap-1.5"
              >
                <Send className="w-3.5 h-3.5" />
                <span>Confirm & Submit</span>
              </button>
            </div>
          </div>
        </div>
      )}

    </div>
  );
};
