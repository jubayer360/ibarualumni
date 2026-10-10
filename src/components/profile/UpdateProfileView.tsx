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
  ExternalLink, 
  LogOut, 
  CheckCircle2, 
  AlertCircle, 
  Smartphone, 
  Monitor, 
  Bell, 
  ChevronRight, 
  ArrowLeft,
  RotateCcw,
  Layers,
  Sparkle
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

export const UpdateProfileView: React.FC<UpdateProfileViewProps> = ({
  initialSlug,
  onViewPublicProfile,
  onBackToDirectory
}) => {
  // Determine starting profile
  const allProfiles = useMemo(() => profileService.getAllProfiles(), []);

  // Pick initial profile ID
  const [selectedProfileId, setSelectedProfileId] = useState<string>(() => {
    if (initialSlug) {
      const rec = profileService.getFullRecordBySlug(initialSlug);
      if (rec) return rec.profile.id;
    }
    const saved = localStorage.getItem('iba_active_profile_id');
    if (saved) return saved;
    // Default to Tanveer Rahman (or first available)
    const tanveer = allProfiles.find(p => p.slug.includes('tanveer') || p.display_name.includes('Tanveer'));
    return tanveer ? tanveer.id : (allProfiles[0]?.id || 'prof-demo-1');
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
  const [languages, setLanguages] = useState<string[]>(['English (Fluent)', 'Bengali (Native)']);
  const [journey, setJourney] = useState<IBAJourneyItem[]>([]);
  const [jobFunction, setJobFunction] = useState<string>('Brand Management');

  // Dirty state tracking for unsaved changes
  const [isDirty, setIsDirty] = useState(false);
  const [showUnsavedPrompt, setShowUnsavedPrompt] = useState(false);
  const [pendingSwitchProfileId, setPendingSwitchProfileId] = useState<string | null>(null);

  // Notifications popup state
  const [showNotifications, setShowNotifications] = useState(false);
  const [showAccountMenu, setShowAccountMenu] = useState(false);

  // Review modal state
  const [showReviewModal, setShowReviewModal] = useState(false);
  const [submitSuccessNotice, setSubmitSuccessNotice] = useState('');
  const [draftSavedNotice, setDraftSavedNotice] = useState('');

  // Load profile data into state
  const loadProfile = (profileId: string) => {
    if (profileId === '__BLANK__') {
      setProfile({
        id: 'prof-blank',
        user_id: 'user-new',
        batch_id: 'batch-bb6',
        display_name: 'New IBA Alumnus',
        official_name: 'New IBA Alumnus',
        slug: 'new-iba-alumnus',
        is_directory_visible: true,
        verification_status: 'unverified'
      });
      setEmployment([]);
      setEducation([]);
      setSocials([]);
      setSkills([]);
      setInterests([]);
      setLanguages([]);
      setJourney([]);
      setJobFunction('General Management');
      setIsDirty(false);
      return;
    }

    const rec = profileService.getEditableRecordById(profileId) || profileService.getFullRecordById(profileId);
    if (rec) {
      setProfile({ ...rec.profile });
      setEmployment([...rec.employment]);
      setEducation([...rec.education]);
      setSocials([...rec.socials]);
      setSkills(customFieldService.getSkills(rec.profile.id));
      setInterests(customFieldService.getInterests(rec.profile.id));
      setJourney(customFieldService.getIBAJourney(rec.profile.id));
      setJobFunction(customFieldService.getJobFunction(rec.profile.id) || 'Brand Management');
      setIsDirty(false);
    } else {
      setProfile({
        id: profileId || 'prof-current',
        user_id: 'user-current',
        batch_id: 'batch-bb6',
        display_name: 'Your Name',
        official_name: 'Your Name',
        slug: 'your-name',
        location_country: 'Bangladesh',
        location_city: 'Rajshahi',
        division: 'Rajshahi',
        district: 'Rajshahi',
        is_directory_visible: true,
        verification_status: 'unverified'
      });
      setEmployment([]);
      setEducation([]);
      setSocials([]);
      setSkills([]);
      setInterests([]);
      setJourney([]);
      setJobFunction('General Management');
      setIsDirty(false);
    }
  };

  useEffect(() => {
    loadProfile(selectedProfileId);
    localStorage.setItem('iba_active_profile_id', selectedProfileId);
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
    if (profile.display_name && profile.display_name !== 'New IBA Alumnus') score += 15;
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
      person_batch: batch?.name || 'BBA 04',
      person_batch_code: batch?.code || 'BB4',
      linkedin_url: socials.find(s => s.platform === 'linkedin')?.url,
      update_type: 'Profile update',
      current: {
        company: published?.current_organization_name || '',
        designation: published?.current_job_title || '',
        industry: 'FMCG',
        location: published?.location_city ? `${published.location_city}, Bangladesh` : 'Dhaka, Bangladesh'
      },
      updated: {
        company: profile.current_organization_name || '',
        designation: profile.current_job_title || '',
        industry: 'FMCG',
        location: profile.location_city ? `${profile.location_city}, Bangladesh` : 'Dhaka, Bangladesh'
      },
      admin_notes: `Profile update submitted for approval. Completeness ${completeness}%.`
    });

    setShowReviewModal(false);
    setSubmitSuccessNotice('Your update was submitted for approval. The published profile stays as it is until an admin approves it.');
    setTimeout(() => setSubmitSuccessNotice(''), 5000);
  };

  // Switch profile handler with unsaved changes guard
  const requestSwitchProfile = (newId: string) => {
    if (isDirty) {
      setPendingSwitchProfileId(newId);
      setShowUnsavedPrompt(true);
    } else {
      setSelectedProfileId(newId);
    }
  };

  const handleConfirmDiscard = () => {
    if (pendingSwitchProfileId) {
      setSelectedProfileId(pendingSwitchProfileId);
      setPendingSwitchProfileId(null);
    } else {
      loadProfile(selectedProfileId);
    }
    setIsDirty(false);
    setShowUnsavedPrompt(false);
  };

  const batch = batchService.getBatchById(profile.batch_id || 'batch-bb4');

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
                  Update Your Profile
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

          {/* Authenticated Alumnus Header Area + CTAs */}
          <div className="flex items-center gap-2.5">
            {/* Demo Alumnus Switcher Dropdown */}
            <div className="relative">
              <select
                value={selectedProfileId}
                onChange={(e) => requestSwitchProfile(e.target.value)}
                className="bg-slate-900 border border-slate-800 text-xs text-slate-300 rounded-xl px-2.5 py-1.5 focus:outline-none focus:border-blue-500 cursor-pointer max-w-[150px] sm:max-w-[200px] truncate"
                title="Switch Alumnus Profile for Testing"
              >
                <optgroup label="Sample IBA Profiles">
                  <option value="prof-unilever-1">Tanveer Rahman (BBA 04)</option>
                  <option value="md-abdullah-rahman-bb3">Md. Abdullah Rahman (BBA 03)</option>
                  <option value="prof-unilever-2">Nusrat Jahan (BBA 04)</option>
                  <option value="prof-bat-1">Fahim Hasan (BBA 03)</option>
                </optgroup>
                <optgroup label="Empty State">
                  <option value="__BLANK__">+ Start with Blank Profile</option>
                </optgroup>
              </select>
            </div>

            {/* Notification Bell */}
            <div className="relative">
              <button
                onClick={() => setShowNotifications(!showNotifications)}
                className="p-2 rounded-xl bg-slate-900 border border-slate-800 text-slate-300 hover:text-white transition-colors relative cursor-pointer"
                title="Notifications"
              >
                <Bell className="w-4 h-4" />
                <span className="absolute top-1.5 right-1.5 w-2 h-2 rounded-full bg-blue-500 ring-2 ring-[#070D1F]" />
              </button>

              {showNotifications && (
                <div className="absolute right-0 top-full mt-2 w-72 rounded-2xl bg-[#070D1F] border border-slate-800 shadow-2xl p-3 z-50 animate-in fade-in zoom-in-95 duration-150">
                  <div className="flex items-center justify-between pb-2 border-b border-slate-800/80 mb-2">
                    <span className="text-xs font-bold text-white">Alumni Notifications</span>
                    <span className="text-[10px] font-mono text-blue-400">2 New</span>
                  </div>
                  <div className="space-y-2 text-xs">
                    <div className="p-2 rounded-lg bg-slate-900/60 border border-slate-800/60">
                      <p className="text-slate-200 font-medium">BBA 06 Directory Sync</p>
                      <p className="text-[11px] text-slate-400 mt-0.5">32 classmates from your batch have verified profiles.</p>
                    </div>
                    <div className="p-2 rounded-lg bg-slate-900/60 border border-slate-800/60">
                      <p className="text-slate-200 font-medium">Profile Verification</p>
                      <p className="text-[11px] text-slate-400 mt-0.5">Your institutional identity is active.</p>
                    </div>
                  </div>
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
                  studentId={profile.batch_member_id ? profile.batch_member_id.replace(/^bm-(?:mock-)?/, '') : '04021'}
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
                      display_name: profile.display_name || 'Your Full Name',
                      official_name: profile.official_name || profile.display_name || 'Your Official Name',
                      avatar_url: profile.avatar_url,
                      bio: profile.bio,
                      current_job_title: profile.current_job_title,
                      current_organization_name: profile.current_organization_name,
                      current_organization_id: profile.current_organization_id,
                      location_city: profile.location_city,
                      location_country: profile.location_country || 'Bangladesh',
                      division: profile.division,
                      district: profile.district,
                      upazila: profile.upazila,
                      union_name: profile.union_name,
                      verification_status: profile.verification_status || 'student_id_verified',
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
                    studentId: profile.batch_member_id ? profile.batch_member_id.replace(/^bm-(?:mock-)?/, '') : '04021'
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
                <span className="text-purple-300 font-mono">{batch?.name || 'BBA 04'}</span>
              </div>
              <div className="flex justify-between text-slate-400">
                <span>Current Role:</span>
                <span className="text-white font-medium">{profile.current_job_title} @ {profile.current_organization_name}</span>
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

      {/* Unsaved Changes Confirmation Modal */}
      {showUnsavedPrompt && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-[#070D1F] border border-amber-500/40 rounded-2xl p-6 max-w-md w-full shadow-2xl relative animate-in fade-in zoom-in-95 duration-150">
            <h3 className="text-base font-bold text-white flex items-center gap-2 mb-2">
              <AlertCircle className="w-5 h-5 text-amber-400" />
              <span>You Have Unsaved Changes</span>
            </h3>

            <p className="text-xs text-slate-300 mb-5 leading-relaxed">
              You have modified your profile information. Switching profiles or leaving now will discard your unsaved edits.
            </p>

            <div className="flex items-center justify-end gap-2.5">
              <button
                type="button"
                onClick={() => setShowUnsavedPrompt(false)}
                className="px-4 py-2 rounded-xl border border-slate-800 text-xs font-medium text-slate-300 hover:text-white"
              >
                Continue Editing
              </button>
              <button
                type="button"
                onClick={handleConfirmDiscard}
                className="px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-xs font-semibold shadow-md shadow-rose-600/30"
              >
                Discard Changes
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
