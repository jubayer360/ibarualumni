import React, { useEffect, useMemo, useState, useCallback } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { Check,
  Sparkles,
  ArrowRight,
  ArrowLeft,
  CheckCircle2,
  AlertCircle,
  User,
  GraduationCap,
  Briefcase,
  Trophy,
  Rocket,
  Star,
  Zap,
  Hash,
  Phone,
  Mail,
  Linkedin,
  Facebook,
  FileText,
  ChevronRight,
} from 'lucide-react';
import { publicBatchName } from '../../lib/batch-label';
import { BatchSearchField } from '../shared/BatchSearchField';
import { ModalPortal } from '../shared/ModalPortal';
import { directoryAccountService, DirectoryBatch, FROZEN_ID_PREFIX } from '../../services/directory-account-service';
import { organizationService } from '../../services/organization-service';
import { emptyRole, RoleDraft, RoleHistoryFields } from '../submission/RoleHistoryFields';
import { AchievementDraft, AchievementFields, emptyAchievement } from '../profile/AchievementFields';
import { StudentSession, setStudentSession } from '../../lib/session';
import { BangladeshGeoDropdown, BangladeshGeoSelection } from '../shared/BangladeshGeoDropdown';
import { ProfilePhotoField } from '../profile/ProfilePhotoField';
import { normalizePhoneNumber } from '../../lib/phone-utils';
import { normalizeEmail, verifyEmail } from '../../lib/email-utils';
import { SignupConfirmModal, SignupSuccessModal } from '../auth/SignupModals';
import { maskEmail, offerToSaveLogin } from '../auth/AuthParts';
import { SignupErrorBox } from './SignupErrorBox';

/* ─── Types ─── */
interface OnboardingWizardProps {
  mode: 'signup' | 'alumni' | 'edit';
  session?: StudentSession | null;
  onSignedIn: (session: StudentSession) => void;
  onFinished?: () => void;
}

type WizardStep = 'welcome' | 'lookup' | 'identity' | 'career' | 'story' | 'complete';

const SIGNUP_STEPS: WizardStep[] = ['welcome', 'lookup', 'identity', 'career', 'story'];
const EDIT_STEPS: WizardStep[] = ['identity', 'career', 'story'];
const ALUMNI_STEPS: WizardStep[] = ['welcome', 'lookup', 'identity', 'career', 'story'];

function getSteps(mode: string) {
  if (mode === 'edit') return EDIT_STEPS;
  if (mode === 'alumni') return ALUMNI_STEPS;
  return SIGNUP_STEPS;
}

const STEP_META: Record<WizardStep, { icon: typeof User; label: string; color: string }> = {
  welcome: { icon: Sparkles, label: 'Welcome', color: '#3B82F6' },
  lookup: { icon: Hash, label: 'Verify ID', color: '#3B82F6' },
  identity: { icon: User, label: 'Identity', color: '#A78BFA' },
  career: { icon: Briefcase, label: 'Career', color: '#2DD4BF' },
  story: { icon: FileText, label: 'Your Story', color: '#FB923C' },
  complete: { icon: CheckCircle2, label: 'Complete', color: '#34D399' },
};

function validateLinkedInUrl(url: string): string | null {
  const trimmed = url.trim();
  if (!trimmed) return null;
  const pattern = /^(https?:\/\/)?([a-z]{2,3}\.)?linkedin\.com\/(in|pub|company)\/[a-zA-Z0-9_\-./%]+$/i;
  const genericPattern = /^(https?:\/\/)?([a-z]{2,3}\.)?linkedin\.com\/[a-zA-Z0-9_\-./%]+$/i;
  if (!pattern.test(trimmed) && !genericPattern.test(trimmed)) {
    return 'Enter a valid LinkedIn profile URL (e.g. https://linkedin.com/in/username)';
  }
  return null;
}

function validateFacebookUrl(url: string): string | null {
  const trimmed = url.trim();
  if (!trimmed) return null;
  const pattern = /^(https?:\/\/)?([a-z]{2,3}\.)?(facebook\.com|fb\.com)\/[a-zA-Z0-9_\-./%?=&]+$/i;
  if (!pattern.test(trimmed)) {
    return 'Enter a valid Facebook profile URL (e.g. https://facebook.com/username)';
  }
  return null;
}

function validatePhoneNumber(value: string): string | null {
  const trimmed = value.trim();
  if (!trimmed) {
    return 'Phone number is required.';
  }
  let compact = trimmed.replace(/[\s\-().]/g, '');
  if (compact.startsWith('+880')) compact = `0${compact.slice(4)}`;
  else if (compact.startsWith('880')) compact = `0${compact.slice(3)}`;
  else if (compact.startsWith('+88')) compact = compact.slice(3);

  if (/^1[3-9]\d{8}$/.test(compact)) {
    compact = '0' + compact;
  }

  if (compact.length < 11) {
    return 'Enter a complete 11-digit mobile number (e.g. 017XXXXXXXX).';
  }

  const result = normalizePhoneNumber(compact);
  if (!result.isValid) {
    return result.error || 'Enter a valid Bangladesh mobile number as 01XXXXXXXXX.';
  }
  return null;
}

/* ─── Celebration Particles ─── */
function CelebrationBurst() {
  const confetti = useMemo(() => {
    const colors = ['#3B82F6', '#A78BFA', '#2DD4BF', '#FB923C', '#F472B6', '#FBBF24'];
    return Array.from({ length: 50 }, (_, i) => ({
      id: i,
      color: colors[i % colors.length],
      x: 50 + (Math.random() - 0.5) * 60,
      y: 40 + (Math.random() - 0.5) * 40,
      size: Math.random() * 6 + 3,
      rotation: Math.random() * 360,
      delay: Math.random() * 0.5,
    }));
  }, []);

  return (
    <div className="absolute inset-0 overflow-hidden pointer-events-none z-20">
      {confetti.map((c) => (
        <motion.div
          key={c.id}
          className="absolute rounded-sm"
          style={{
            backgroundColor: c.color,
            width: c.size,
            height: c.size * 0.6,
            left: '50%',
            top: '40%',
          }}
          initial={{ x: 0, y: 0, opacity: 1, rotate: 0, scale: 0 }}
          animate={{
            x: (c.x - 50) * 8,
            y: (c.y - 40) * 10 + 120,
            opacity: [1, 1, 0],
            rotate: c.rotation,
            scale: [0, 1.5, 0.5],
          }}
          transition={{
            duration: 2,
            delay: c.delay,
            ease: 'easeOut',
          }}
        />
      ))}
    </div>
  );
}

/* ─── Step Progress Bar ─── */
function StepProgressBar({ steps, currentIndex }: { steps: WizardStep[]; currentIndex: number }) {
  // Filter out 'welcome' from the visible progress bar
  const visibleSteps = steps.filter((s) => s !== 'welcome');
  const adjustedIndex = currentIndex - (steps[0] === 'welcome' ? 1 : 0);

  if (adjustedIndex < 0) return null;

  return (
    <div className="w-full max-w-md mx-auto mb-8">
      <div className="relative flex items-start justify-between">
        {/* Track and progress, running between the first and last step centres */}
        <div className="absolute top-4 left-4 right-4 h-0.5 rounded-full bg-white/[0.08]">
          <motion.div
            className="h-full rounded-full bg-brand-500"
            initial={false}
            animate={{ width: `${adjustedIndex <= 0 ? 0 : (adjustedIndex / (visibleSteps.length - 1)) * 100}%` }}
            transition={{ duration: 0.5, ease: 'easeInOut' }}
          />
        </div>

        {visibleSteps.map((step, i) => {
          const meta = STEP_META[step];
          const Icon = meta.icon;
          const isActive = i === adjustedIndex;
          const isDone = i < adjustedIndex;

          return (
            <div key={step} className="relative z-10 flex w-16 flex-col items-center">
              <div
                className={`flex h-8 w-8 items-center justify-center rounded-full transition-all duration-300 ${
                  isDone
                    ? 'bg-brand-600 text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.25)]'
                    : isActive
                      ? 'bg-[#111113] border-2 border-brand-500 text-brand-400 ring-4 ring-brand-500/15'
                      : 'bg-[#111113] border border-white/10 text-slate-500'
                }`}
              >
                {isDone ? (
                  <Check className="h-4 w-4" strokeWidth={3} />
                ) : (
                  <Icon className="h-3.5 w-3.5" strokeWidth={2.25} />
                )}
              </div>
              <span
                className={`mt-2 text-center text-[10.5px] leading-tight transition-colors ${
                  isActive ? 'font-semibold text-white' : isDone ? 'font-medium text-slate-300' : 'font-medium text-slate-500'
                }`}
              >
                {meta.label}
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
}

/* ─── Welcome Screen ─── */
function WelcomeScreen({ mode, onContinue }: { mode: string; onContinue: () => void }) {
  return (
    <motion.div
      className="relative flex flex-col items-center justify-center text-center py-8 px-4"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0, y: -20 }}
      transition={{ duration: 0.5 }}
    >

      {/* Glowing orb behind icon */}
      <motion.div
        className="relative mb-6"
        initial={{ scale: 0, opacity: 0 }}
        animate={{ scale: 1, opacity: 1 }}
        transition={{ duration: 0.8, ease: [0.34, 1.56, 0.64, 1] }}
      >
        <div className="relative w-20 h-20 rounded-2xl bg-brand-500/15 border border-brand-500/30 flex items-center justify-center backdrop-blur-xl">
          <Rocket className="w-9 h-9 text-brand-400" />
        </div>
      </motion.div>

      {/* Eyebrow Badge */}
      <motion.div
        className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-brand-500/10 border border-brand-500/25 mb-4"
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.3, duration: 0.5 }}
      >
        <Star className="w-3.5 h-3.5 text-amber-400" />
        <span className="text-xs font-semibold text-brand-300">
          {mode === 'alumni' ? 'Welcome Back, Alumnus' : 'Welcome to IBA RU'}
        </span>
        <Star className="w-3.5 h-3.5 text-amber-400" />
      </motion.div>

      {/* Main Headline */}
      <motion.h1
        className="text-3xl sm:text-4xl md:text-5xl font-extrabold tracking-tight text-white mb-4 leading-tight"
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.4, duration: 0.6 }}
      >
        {mode === 'alumni' ? (
          <>
            Your legacy at <span className="text-brand-400">IBA</span> continues.
          </>
        ) : (
          <>
            Your journey with{' '}
            <span className="text-brand-400">
              IBA
            </span>{' '}
            starts here.
          </>
        )}
      </motion.h1>

      {/* Warm welcome message */}
      <motion.p
        className="text-sm sm:text-base text-slate-300 max-w-lg mx-auto leading-relaxed mb-3"
        initial={{ opacity: 0, y: 15 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.6, duration: 0.5 }}
      >
        {mode === 'alumni' ? (
          <>
            Every IBA RU alumnus carries a story worth telling. From the corridors of campus to boardrooms across the nation — your journey inspires the next generation. Let's preserve it.
          </>
        ) : (
          <>
            You're about to join a network of extraordinary minds who've walked the same hallways, faced the same exams, and dreamed the same dreams. Your chapter in IBA's story begins now.
          </>
        )}
      </motion.p>

      <motion.p
        className="text-xs text-slate-500 max-w-md mx-auto mb-8 italic"
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ delay: 0.8, duration: 0.5 }}
      >
        Takes about 2 minutes
      </motion.p>

      {/* CTA Button */}
      <motion.button
        type="button"
        onClick={onContinue}
        className="group relative px-8 py-3.5 rounded-2xl bg-brand-600 hover:bg-brand-500 text-white font-bold text-sm transition-all flex items-center gap-2.5 cursor-pointer"
        initial={{ opacity: 0, scale: 0.9 }}
        animate={{ opacity: 1, scale: 1 }}
        transition={{ delay: 1.1, duration: 0.4, ease: [0.34, 1.56, 0.64, 1] }}
        whileHover={{ scale: 1.03 }}
        whileTap={{ scale: 0.97 }}
      >
        <span>Begin Your Registration</span>
        <motion.div
          animate={{ x: [0, 4, 0] }}
          transition={{ duration: 1.5, repeat: Infinity }}
        >
          <ArrowRight className="w-4 h-4" />
        </motion.div>
        {/* Button glow */}
      </motion.button>
    </motion.div>
  );
}

/* ─── Completion Screen ─── */
function CompletionScreen({
  name,
  mode,
  onDone,
}: {
  name: string;
  mode: string;
  onDone: () => void;
}) {
  return (
    <motion.div
      className="relative flex flex-col items-center justify-center text-center py-10 px-4"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      transition={{ duration: 0.5 }}
    >
      <CelebrationBurst />

      {/* Success Icon */}
      <motion.div
        className="relative mb-6"
        initial={{ scale: 0, rotate: -180 }}
        animate={{ scale: 1, rotate: 0 }}
        transition={{ duration: 0.8, ease: [0.34, 1.56, 0.64, 1] }}
      >
        <div className="relative w-20 h-20 rounded-full bg-brand-500/15 border-2 border-brand-500/40 flex items-center justify-center">
          <CheckCircle2 className="w-10 h-10 text-emerald-400" />
        </div>
      </motion.div>

      <motion.div
        className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-500/10 border border-emerald-500/25 text-emerald-300 text-xs font-medium mb-4"
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.4 }}
      >
        <Trophy className="w-3.5 h-3.5" />
        <span>{mode === 'alumni' ? 'Profile Submitted' : 'Account Created'}</span>
      </motion.div>

      <motion.h2
        className="text-2xl sm:text-3xl font-extrabold text-white mb-3"
        initial={{ opacity: 0, y: 15 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.5 }}
      >
        {mode === 'alumni' ? 'Welcome back' : 'Welcome aboard'},{' '}
        <span className="text-brand-400">
          {name || 'Alumnus'}
        </span>
        !
      </motion.h2>

      <motion.p
        className="text-sm text-slate-300 max-w-md mx-auto mb-8 leading-relaxed"
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ delay: 0.7 }}
      >
        {mode === 'alumni'
          ? "Your profile has been submitted for review. It will be published to the directory shortly. We're grateful to have you in the network."
          : "You now update your profile, add career history, and connect with the IBA RU alumni network across the country."}
      </motion.p>

      <motion.button
        type="button"
        onClick={onDone}
        className="px-8 py-3 rounded-2xl bg-brand-600 hover:bg-brand-500 text-white font-bold text-sm transition-all cursor-pointer flex items-center gap-2"
        initial={{ opacity: 0, scale: 0.9 }}
        animate={{ opacity: 1, scale: 1 }}
        transition={{ delay: 0.9, ease: [0.34, 1.56, 0.64, 1] }}
        whileHover={{ scale: 1.03 }}
        whileTap={{ scale: 0.97 }}
      >
        <span>{mode === 'edit' ? 'Done' : mode === 'alumni' ? 'Edit my profile' : 'Explore the Directory'}</span>
        <ChevronRight className="w-4 h-4" />
      </motion.button>
    </motion.div>
  );
}

/* ─── Styled Form Input ─── */
function FormInput({
  label,
  required,
  readOnly,
  type = 'text',
  inputMode,
  pattern,
  value,
  onChange,
  onBlur,
  warning,
  placeholder,
  mono,
  hint,
  icon: Icon,
}: {
  label: string;
  required?: boolean;
  readOnly?: boolean;
  type?: string;
  inputMode?: 'numeric' | 'tel' | 'email' | 'text';
  pattern?: string;
  value: string;
  onChange: (v: string) => void;
  onBlur?: () => void;
  warning?: string | null;
  placeholder?: string;
  mono?: boolean;
  hint?: React.ReactNode;
  icon?: typeof User;
}) {
  return (
    <label className="block text-xs font-semibold text-slate-300">
      <span className="flex items-center gap-1.5 mb-1.5">
        {Icon && <Icon className="w-3.5 h-3.5 text-slate-500" />}
        {label}
        {required && <span className="text-brand-400 text-[10px]">*</span>}
      </span>
      <input
        type={type}
        inputMode={inputMode}
        pattern={pattern}
        required={required}
        readOnly={readOnly}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        onBlur={onBlur}
        placeholder={placeholder}
        className={`w-full bg-slate-900/80 border rounded-xl px-3.5 py-2.5 text-sm text-white placeholder-slate-600 focus:outline-none transition-all ${warning
          ? 'border-amber-500/80 focus:border-amber-500 focus:ring-1 focus:ring-amber-500/30'
          : 'border-slate-800 focus:border-brand-500/50 focus:ring-1 focus:ring-brand-500/20'
          } ${mono ? 'font-mono' : ''} ${readOnly ? 'text-slate-400 cursor-not-allowed' : ''}`}
      />
      {warning ? (
        <span className="text-[11px] text-amber-400 mt-1.5 flex items-center gap-1.5 font-normal">
          <AlertCircle className="w-3.5 h-3.5 shrink-0" />
          {warning}
        </span>
      ) : hint ? (
        <span className="text-[11px] text-slate-500 mt-1 block">{hint}</span>
      ) : null}
    </label>
  );
}

/* ─── Step Card Wrapper ─── */
function StepCard({
  children,
  stepKey,
  title,
  subtitle,
  icon: Icon,
  iconColor,
}: {
  children: React.ReactNode;
  stepKey: string;
  title: string;
  subtitle: string;
  icon: typeof User;
  iconColor: string;
}) {
  return (
    <motion.div
      key={stepKey}
      initial={{ opacity: 0, x: 40 }}
      animate={{ opacity: 1, x: 0 }}
      exit={{ opacity: 0, x: -40 }}
      transition={{ duration: 0.35, ease: 'easeOut' }}
      className="w-full"
    >
      {/* Step header inside card */}
      <div className="flex items-center gap-3 mb-5">
        <div
          className="icon-tile w-10 h-10 flex-shrink-0 flex items-center justify-center"
          style={{
            '--tile-a': `color-mix(in srgb, ${iconColor} 80%, white)`,
            '--tile-b': `color-mix(in srgb, ${iconColor} 70%, black)`,
            '--tile-glow': `${iconColor}88`,
          } as React.CSSProperties}
        >
          <Icon className="w-5 h-5" />
        </div>
        <div>
          <h2 className="text-lg font-bold text-white">{title}</h2>
          <p className="text-xs text-slate-400">{subtitle}</p>
        </div>
      </div>
      {children}
    </motion.div>
  );
}

/* ─── Main Wizard Component ─── */
export const OnboardingWizard: React.FC<OnboardingWizardProps> = ({
  mode,
  session,
  onSignedIn,
  onFinished,
}) => {
  const steps = getSteps(mode);
  const [currentStep, setCurrentStep] = useState<WizardStep>(steps[0]);
  const currentIndex = steps.indexOf(currentStep);

  // Data
  const [batches, setBatches] = useState<DirectoryBatch[]>([]);
  const [lookupId, setLookupId] = useState('');
  const [fullName, setFullName] = useState(session?.displayName || '');
  const [studentId, setStudentId] = useState(session?.studentId || '');
  const [phoneIsWhatsapp, setPhoneIsWhatsapp] = useState(session?.phoneIsWhatsapp !== false);
  const [phone, setPhone] = useState(
    (session?.phone || '').replace(/^\+88/, '')
  );
  const [email, setEmail] = useState(session?.email || '');
  const [batchId, setBatchId] = useState(session?.batchId || '');
  const [batchName, setBatchName] = useState(session?.batchName || '');
  const [graduationYear, setGraduationYear] = useState(
    session?.graduationYear ? String(session.graduationYear) : ''
  );
  const [headline, setHeadline] = useState(session?.headline || '');
  const [bio, setBio] = useState(session?.bio || '');
  const [linkedinUrl, setLinkedinUrl] = useState(session?.linkedinUrl || '');
  const [facebookUrl, setFacebookUrl] = useState(session?.facebookUrl || '');
  const [phoneWarning, setPhoneWarning] = useState<string | null>(null);
  const [emailWarning, setEmailWarning] = useState<string | null>(null);
  const emailRef = React.useRef(email);
  emailRef.current = email;
  const [linkedinWarning, setLinkedinWarning] = useState<string | null>(null);
  const [facebookWarning, setFacebookWarning] = useState<string | null>(null);
  const [welcomeModal, setWelcomeModal] = useState<{ isOpen: boolean; name: string } | null>(null);
  const [district, setDistrict] = useState(session?.district || '');
  const [division, setDivision] = useState(session?.division || '');
  const [upazila, setUpazila] = useState(session?.upazila || '');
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
  const [achievements, setAchievements] = useState<AchievementDraft[]>(() => {
    return (session?.achievements || []).map((item) => ({
      ...emptyAchievement(item.kind),
      ...item,
    }));
  });

  const [loading, setLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');
  // Sign-up: the details wait here while the emailed code and password confirm the account.
  // early: BBA 07 onward, the code goes to the email on file right after the ID check,
  // and the account exists before the profile details are filled in.
  const [signupConfirm, setSignupConfirm] = useState<{ maskedEmail: string; early?: boolean } | null>(null);
  const [emailOtp, setEmailOtp] = useState(false);
  const accountSessionRef = React.useRef<StudentSession | null>(null);
  const [accountCreated, setAccountCreated] = useState(false);
  // Name from the admin roster; once the account exists it is fixed, like the email and ID.
  const [rosterName, setRosterName] = useState('');
  const nameLocked = accountCreated && rosterName.trim() !== '';
  const [signupDone, setSignupDone] = useState(false);
  const pendingSignupRef = React.useRef<Parameters<typeof directoryAccountService.register>[1] | null>(null);
  const organizations = organizationService.getAllOrganizations();

  useEffect(() => {
    directoryAccountService.listBatches().then(setBatches);
  }, []);

  const batchOptions = useMemo(() => {
    const list = batches.map((batch) => ({
      value: batch.id,
      label: publicBatchName(batch.display_name),
      searchText: batch.display_name,
    }));
    if (batchId && batchName && !list.some((b) => b.value === batchId)) {
      list.unshift({
        value: batchId,
        label: publicBatchName(batchName),
        searchText: batchName,
      });
    }
    return list;
  }, [batches, batchId, batchName]);

  const handlePhoneBlur = () => {
    let clean = phone.trim();
    if (clean.length === 10 && /^1[3-9]\d{8}$/.test(clean)) {
      clean = '0' + clean;
      setPhone(clean);
    }
    setPhoneWarning(validatePhoneNumber(clean));
  };

  const handlePhoneChange = (val: string) => {
    let digits = val.replace(/\D/g, '');
    if (digits.startsWith('880')) {
      digits = '0' + digits.slice(3);
    } else if (digits.startsWith('88') && digits.length >= 12) {
      digits = digits.slice(2);
    }
    digits = digits.slice(0, 11);
    setPhone(digits);

    // Instant validation like link validation:
    if (digits.length === 11) {
      setPhoneWarning(validatePhoneNumber(digits));
    } else if (phoneWarning) {
      setPhoneWarning(null);
    }
  };

  const handleEmailChange = (val: string) => {
    setEmail(val.replace(/\s/g, ''));
    if (emailWarning) setEmailWarning(null);
  };

  const handleEmailBlur = async () => {
    const value = email;
    if (!value.trim()) return;
    const warning = await verifyEmail(value);
    // Ignore a slow domain lookup for an address the user has since changed.
    if (emailRef.current === value) setEmailWarning(warning);
  };

  const handleLinkedinBlur = () => {
    setLinkedinWarning(validateLinkedInUrl(linkedinUrl));
  };

  const handleFacebookBlur = () => {
    setFacebookWarning(validateFacebookUrl(facebookUrl));
  };

  const handleIdentityContinue = async () => {
    setErrorMessage('');

    if (!fullName.trim()) {
      setErrorMessage('Full name is required.');
      return;
    }

    if (mode === 'alumni' && !batchId) {
      setErrorMessage('Choose a batch.');
      return;
    }

    let cleanPhone = phone.trim();
    if (cleanPhone.length === 10 && /^1[3-9]\d{8}$/.test(cleanPhone)) {
      cleanPhone = '0' + cleanPhone;
      setPhone(cleanPhone);
    }

    const pWarn = validatePhoneNumber(cleanPhone);
    if (pWarn) {
      setPhoneWarning(pWarn);
      return;
    }

    const eWarn = await verifyEmail(email);
    if (eWarn) {
      setEmailWarning(eWarn);
      return;
    }

    const liWarn = validateLinkedInUrl(linkedinUrl);
    if (liWarn) {
      setLinkedinWarning(liWarn);
      return;
    }

    const fbWarn = validateFacebookUrl(facebookUrl);
    if (fbWarn) {
      setFacebookWarning(fbWarn);
      return;
    }

    goNext();
  };

  // A new step opens at the top of the form: if the reader had scrolled down
  // (a long Identity step), bring the form's top back into view.
  const wizardTopRef = React.useRef<HTMLDivElement>(null);
  const firstStepRender = React.useRef(true);
  useEffect(() => {
    if (firstStepRender.current) { firstStepRender.current = false; return; }
    const top = wizardTopRef.current?.getBoundingClientRect().top ?? 0;
    if (top < 0) window.scrollTo({ top: Math.max(0, window.scrollY + top - 16), behavior: 'smooth' });
  }, [currentStep]);

  const goNext = useCallback(() => {
    const next = currentIndex + 1;
    if (next < steps.length) {
      setCurrentStep(steps[next]);
      setErrorMessage('');
    }
  }, [currentIndex, steps]);

  const goBack = useCallback(() => {
    const prev = currentIndex - 1;
    if (prev >= 0) {
      setCurrentStep(steps[prev]);
      setErrorMessage('');
    }
  }, [currentIndex, steps]);

  /* ─ Lookup handler ─ */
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
    setEmailOtp(result.emailOtp);
    setRosterName(result.officialName || '');
    if (result.officialName) {
      setFullName(result.officialName);
    }
    if (result.batchId) {
      setBatchId(result.batchId);
      setBatchName(result.batchName);
    }
    if (result.graduationYear) {
      setGraduationYear(String(result.graduationYear));
    }
    // Show welcome popup mentioning name or generic welcome
    setWelcomeModal({
      isOpen: true,
      name: result.officialName ? result.officialName.trim() : '',
    });
  };

  const handleWelcomeModalContinue = async () => {
    if (emailOtp && !accountSessionRef.current) {
      // BBA 07 onward: confirm the ID with a code sent to the email an admin uploaded.
      setLoading(true);
      const sent = await directoryAccountService.requestOtp('signup', studentId);
      setLoading(false);
      setWelcomeModal(null);
      if (!sent.ok && sent.status !== 'wait') {
        setErrorMessage(sent.message);
        return;
      }
      setSignupConfirm({ maskedEmail: sent.ok ? sent.maskedEmail : 'the email on file', early: true });
      return;
    }
    setWelcomeModal(null);
    goNext();
  };

  /* ─ Final submit handler ─ */
  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    setErrorMessage('');
    let currentPhone = phone.trim();
    if (currentPhone.length === 10 && /^1[3-9]\d{8}$/.test(currentPhone)) {
      currentPhone = '0' + currentPhone;
      setPhone(currentPhone);
    }
    const phoneCheck = normalizePhoneNumber(currentPhone);
    if (!phoneCheck.isValid) {
      setCurrentStep('identity');
      setPhoneWarning(phoneCheck.error || 'Enter a valid 11-digit phone number after +88.');
      return;
    }
    const emailCheck = await verifyEmail(email);
    if (emailCheck) {
      setCurrentStep('identity');
      setEmailWarning(emailCheck);
      return;
    }
    const year = graduationYear.trim() ? Number(graduationYear) : null;
    if (graduationYear.trim() && !/^\d{4}$/.test(graduationYear.trim())) {
      setErrorMessage('Graduation year should be a four-digit year.');
      return;
    }
    if (!batchId) {
      setCurrentStep('identity');
      setErrorMessage('Choose a batch.');
      return;
    }

    const input = {
      fullName,
      phone: '+88' + currentPhone,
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
      photo,
      employment: roles,
      achievements,
    };

    if ((mode === 'signup' || mode === 'alumni') && accountSessionRef.current) {
      // BBA 07 onward: the account already exists; this fills in the profile.
      setLoading(true);
      const saved = await directoryAccountService.save(accountSessionRef.current.token, input);
      setLoading(false);
      if (!saved.ok) {
        setErrorMessage(saved.message);
        return;
      }
      sessionResultRef.current = saved.session;
      setSignupDone(true);
      return;
    }

    if (mode === 'signup' || mode === 'alumni') {
      // Last stage: email a code. The code and a chosen password then create the account.
      setLoading(true);
      const sent = await directoryAccountService.requestOtp('signup', studentId, input.email);
      setLoading(false);
      if (!sent.ok && sent.status !== 'wait') {
        setErrorMessage(sent.message);
        return;
      }
      pendingSignupRef.current = input;
      setSignupConfirm({ maskedEmail: sent.ok ? sent.maskedEmail : maskEmail(input.email) });
      return;
    }

    if (!session) {
      setLoading(false);
      setErrorMessage('Log in to edit your profile.');
      return;
    }
    const result = await directoryAccountService.save(session.token, input);
    setLoading(false);
    if (!result.ok) {
      setErrorMessage(result.message);
      return;
    }
    onSignedIn(result.session);
  };

  const handleSignupConfirm = async (code: string, password: string): Promise<string> => {
    if (signupConfirm?.early) {
      const created = await directoryAccountService.registerWithCode(studentId, code, password);
      if (!created.ok) {
        if (created.status === 'already_used' || created.status === 'not_found' || created.status === 'no_email_on_file') {
          setSignupConfirm(null);
          setErrorMessage(created.message);
          return '';
        }
        return created.message;
      }
      offerToSaveLogin(studentId, password, created.session.displayName);
      accountSessionRef.current = created.session;
      // Keep the account signed in on this device, so leaving now still lands on the profile form next time.
      setStudentSession(created.session);
      setAccountCreated(true);
      if (created.session.email) setEmail(created.session.email);
      setSignupConfirm(null);
      goNext();
      return '';
    }
    const input = pendingSignupRef.current;
    if (!input) return 'Something went wrong. Go back and submit again.';
    const result = await directoryAccountService.register(studentId, input, code, password);
    if (!result.ok) {
      // The roll was taken, or is no longer on the roster: nothing more to confirm here.
      if (result.status === 'already_used' || result.status === 'not_found' || result.status === 'no_email_on_file') {
        setSignupConfirm(null);
        setErrorMessage(result.message);
        return '';
      }
      return result.message;
    }
    offerToSaveLogin(studentId, password, result.session.displayName);
    sessionResultRef.current = result.session;
    setSignupConfirm(null);
    setSignupDone(true);
    return '';
  };

  const handleSignupResend = async (): Promise<string> => {
    const toModal = (message: string): string => {
      // A frozen ID ends the sign-up: close the code box and show the notice on the page.
      if (message.startsWith(FROZEN_ID_PREFIX)) {
        setSignupConfirm(null);
        setErrorMessage(message);
        return '';
      }
      return message;
    };
    if (signupConfirm?.early) {
      const again = await directoryAccountService.requestOtp('signup', studentId);
      return again.ok ? '' : toModal(again.message);
    }
    const input = pendingSignupRef.current;
    if (!input) return 'Something went wrong. Go back and submit again.';
    const sent = await directoryAccountService.requestOtp('signup', studentId, input.email);
    return sent.ok ? '' : toModal(sent.message);
  };

  const sessionResultRef = React.useRef<StudentSession | null>(null);

  // The account exists and is logged in: go on to the profile page.
  const handleCompletionDone = () => {
    if (sessionResultRef.current) {
      onSignedIn(sessionResultRef.current);
    } else if (onFinished) {
      onFinished();
    }
  };

  /* ─ Navigation buttons ─ */
  const NavButtons = ({
    isSubmit,
    submitLabel,
    canGoBack = true,
    onNext,
  }: {
    isSubmit?: boolean;
    submitLabel?: string;
    canGoBack?: boolean;
    onNext?: () => void;
  }) => (
    <div className="flex items-center gap-3 pt-4">
      {canGoBack && currentIndex > 0 && (
        <motion.button
          type="button"
          onClick={goBack}
          className="px-4 py-2.5 rounded-xl border border-slate-800 text-slate-400 hover:text-white hover:border-slate-700 text-xs font-medium transition-colors flex items-center gap-1.5 cursor-pointer"
          whileHover={{ x: -2 }}
          whileTap={{ scale: 0.97 }}
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          Back
        </motion.button>
      )}
      {isSubmit ? (
        <motion.button
          type="submit"
          disabled={loading}
          className="flex-1 py-3 rounded-xl bg-brand-600 hover:bg-brand-500 text-white font-bold text-sm transition-all flex items-center justify-center gap-2 disabled:opacity-50 cursor-pointer"
          whileHover={{ scale: 1.01 }}
          whileTap={{ scale: 0.98 }}
        >
          {loading ? (
            <span className="flex items-center gap-2">
              <motion.div
                className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full"
                animate={{ rotate: 360 }}
                transition={{ duration: 0.8, repeat: Infinity, ease: 'linear' }}
              />
              Saving...
            </span>
          ) : (
            <>
              <span>{submitLabel || 'Submit'}</span>
              <Rocket className="w-4 h-4" />
            </>
          )}
        </motion.button>
      ) : (
        <motion.button
          type="button"
          onClick={onNext || goNext}
          className="flex-1 py-3 rounded-xl bg-brand-600 hover:bg-brand-500 text-white font-bold text-sm transition-all flex items-center justify-center gap-2 cursor-pointer"
          whileHover={{ scale: 1.01, x: 2 }}
          whileTap={{ scale: 0.98 }}
        >
          <span>Continue</span>
          <ArrowRight className="w-4 h-4" />
        </motion.button>
      )}
    </div>
  );

  /* ─ Render ─ */
  return (
    <div ref={wizardTopRef} className="max-w-2xl mx-auto px-4 py-8 relative scroll-mt-4">
      {/* Step Progress (hidden on welcome / complete) */}
      {currentStep !== 'welcome' && currentStep !== 'complete' && (
        <motion.div
          initial={{ opacity: 0, y: -10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.4 }}
        >
          <StepProgressBar steps={steps} currentIndex={currentIndex} />
        </motion.div>
      )}

      {/* Main Glass Container */}
      <div className="glass-panel rounded-3xl border border-brand-500/15 shadow-2xl overflow-hidden relative">
        {/* Ambient glow */}
        <div className="absolute -top-24 -right-24 w-48 h-48 bg-brand-500/8 rounded-full blur-3xl pointer-events-none" />
        <div className="absolute -bottom-24 -left-24 w-48 h-48 bg-purple-500/8 rounded-full blur-3xl pointer-events-none" />

        <div className="relative p-6 sm:p-8">
          <AnimatePresence mode="wait">
            {/* Welcome */}
            {currentStep === 'welcome' && (
              <WelcomeScreen key="welcome" mode={mode} onContinue={goNext} />
            )}

            {/* Lookup (signup only) */}
            {currentStep === 'lookup' && (
              <StepCard
                key="lookup"
                stepKey="lookup"
                title="Verify Your Identity"
                subtitle="Enter the student ID already on the institutional roster"
                icon={Hash}
                iconColor="#3B82F6"
              >
                <form onSubmit={handleLookup} className="space-y-4">
                  <FormInput
                    label="Institutional Student ID (10 Digits)"
                    icon={Hash}
                    required
                    inputMode="numeric"
                    pattern="[0-9]*"
                    value={lookupId}
                    onChange={(v) => setLookupId(v.replace(/\D/g, ''))}
                    placeholder="Your university ID number on grade sheet."
                    mono
                  />
                  <SignupErrorBox message={errorMessage} />
                  <motion.button
                    type="submit"
                    disabled={loading}
                    className="w-full py-3 rounded-xl bg-brand-600 hover:bg-brand-500 text-white font-bold text-sm transition-all flex items-center justify-center gap-2 disabled:opacity-50 cursor-pointer"
                    whileHover={{ scale: 1.01 }}
                    whileTap={{ scale: 0.98 }}
                  >
                    {loading ? (
                      <span className="flex items-center gap-2">
                        <motion.div
                          className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full"
                          animate={{ rotate: 360 }}
                          transition={{ duration: 0.8, repeat: Infinity, ease: 'linear' }}
                        />
                        Verifying against roster...
                      </span>
                    ) : (
                      <>
                        <span>Verify & Continue</span>
                        <ArrowRight className="w-4 h-4" />
                      </>
                    )}
                  </motion.button>
                </form>
              </StepCard>
            )}

            {/* Identity Step */}
            {currentStep === 'identity' && (
              <StepCard
                key="identity"
                stepKey="identity"
                title="Personal Details"
                subtitle="Your official information for the directory"
                icon={User}
                iconColor="#A78BFA"
              >
                <div className="space-y-4">
                  <ProfilePhotoField
                    preview={photoPreview}
                    onChange={(next, previewUrl) => {
                      setPhoto(next);
                      setPhotoPreview(previewUrl);
                    }}
                  />
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <FormInput
                      label="Full Name"
                      icon={User}
                      required
                      value={fullName}
                      onChange={nameLocked ? () => { } : setFullName}
                      readOnly={nameLocked}
                      placeholder="e.g. Md. Name"
                      hint={nameLocked ? 'From the student roster.' : undefined}
                    />
                    {(mode === 'signup' || mode === 'alumni') && (
                      <FormInput
                        label="Student ID"
                        icon={Hash}
                        readOnly
                        value={studentId}
                        onChange={() => { }}
                        mono
                        hint="Verified Student ID."
                      />
                    )}
                    {mode === 'edit' && studentId && (
                      <FormInput
                        label="Student ID"
                        icon={Hash}
                        readOnly
                        value={studentId}
                        onChange={() => { }}
                        mono
                      />
                    )}
                    <label className="block text-xs font-semibold text-slate-300">
                      <span className="flex items-center gap-1.5 mb-1.5">
                        <Phone className="w-3.5 h-3.5 text-slate-500" />
                        Phone Number
                        <span className="text-brand-400 text-[10px]">*</span>
                      </span>
                      <div
                        className={`flex items-center bg-slate-900/80 border rounded-xl overflow-hidden transition-all ${phoneWarning
                          ? 'border-amber-500/80 focus-within:border-amber-500 focus-within:ring-1 focus-within:ring-amber-500/30'
                          : 'border-slate-800 focus-within:border-brand-500/50 focus-within:ring-1 focus-within:ring-brand-500/20'
                          }`}
                      >
                        <span className="px-3 py-2.5 text-sm font-mono text-brand-400 bg-slate-800/60 border-r border-slate-700 select-none whitespace-nowrap">+88</span>
                        <input
                          type="tel"
                          inputMode="numeric"
                          maxLength={11}
                          readOnly={mode === 'edit'}
                          value={phone}
                          onChange={(e) => handlePhoneChange(e.target.value)}
                          onBlur={handlePhoneBlur}
                          placeholder="017XXXXXXXX"
                          className={`flex-1 bg-transparent px-3 py-2.5 text-sm font-mono text-white placeholder-slate-600 focus:outline-none ${mode === 'edit' ? 'text-slate-400 cursor-not-allowed' : ''
                            }`}
                        />
                      </div>
                      {phoneWarning ? (
                        <p className="mt-1.5 text-[11px] text-amber-400 flex items-center gap-1.5 font-normal">
                          <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                          <span>{phoneWarning}</span>
                        </p>
                      ) : phone.length === 11 && normalizePhoneNumber(phone).isValid ? (
                        <p className="mt-1.5 text-[11px] text-emerald-400 flex items-center gap-1.5 font-normal">
                          <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                          <span>Valid {normalizePhoneNumber(phone).carrier} number</span>
                        </p>
                      ) : null}
                      <div className="flex items-center space-x-3 mt-2 text-slate-400 text-[10px]">
                        <div className="w-1.5 h-1.5 rounded-full bg-green-500"></div>
                        <p>Visible to alumni only, not public</p>
                      </div>
                    </label>
                    <label className="flex items-center gap-2 -mt-2 text-xs text-slate-300 cursor-pointer select-none">
                      <input
                        type="checkbox"
                        checked={phoneIsWhatsapp}
                        onChange={(e) => setPhoneIsWhatsapp(e.target.checked)}
                        className="h-4 w-4 rounded border-slate-600 bg-slate-900 accent-emerald-500"
                      />
                      <span>This is also my WhatsApp number</span>
                    </label>
                    <FormInput
                      label="Email Address"
                      icon={Mail}
                      type="email"
                      inputMode="email"
                      required
                      value={email}
                      readOnly={accountCreated}
                      onChange={handleEmailChange}
                      onBlur={handleEmailBlur}
                      warning={emailWarning}
                      placeholder="name@gmail.com"
                      hint={accountCreated
                        ? 'The email on file for your student ID. Not shown publicly.'
                        : 'We email you here when your profile is approved, so check it carefully. Not shown publicly.'}
                    />
                    <div>
                      <label className="block text-xs font-semibold text-slate-300">
                        <span className="flex items-center gap-1.5 mb-1.5">
                          <GraduationCap className="w-3.5 h-3.5 text-slate-500" />
                          Batch
                        </span>
                        {mode === 'signup' ? (
                          <input
                            readOnly
                            value={publicBatchName(batchName)}
                            className="w-full bg-slate-900/80 border border-slate-800 rounded-xl px-3.5 py-2.5 text-sm text-slate-300 cursor-not-allowed"
                          />
                        ) : (
                          <BatchSearchField
                            options={batchOptions}
                            value={batchId}
                            onChange={setBatchId}
                            className="w-full bg-slate-900/80 border border-slate-800 rounded-xl px-3.5 py-2.5 text-sm text-white focus:outline-none focus:border-brand-500/50 focus:ring-1 focus:ring-brand-500/20 transition-all"
                          />
                        )}
                      </label>
                    </div>
                    <FormInput
                      label="Graduation Year"
                      icon={GraduationCap}
                      inputMode="numeric"
                      pattern="[0-9]*"
                      value={graduationYear}
                      onChange={(value) => setGraduationYear(value.replace(/\D/g, '').slice(0, 4))}
                      placeholder="e.g. 2026"
                      mono
                    />
                    <FormInput
                      label="LinkedIn Profile"
                      icon={Linkedin}
                      type="url"
                      value={linkedinUrl}
                      onChange={(val) => {
                        setLinkedinUrl(val);
                        if (linkedinWarning) setLinkedinWarning(null);
                      }}
                      onBlur={handleLinkedinBlur}
                      warning={linkedinWarning}
                      placeholder="https://linkedin.com/in/username"
                    />
                    <FormInput
                      label="Facebook Profile"
                      icon={Facebook}
                      type="url"
                      value={facebookUrl}
                      onChange={(val) => {
                        setFacebookUrl(val);
                        if (facebookWarning) setFacebookWarning(null);
                      }}
                      onBlur={handleFacebookBlur}
                      warning={facebookWarning}
                      placeholder="https://facebook.com/username"
                    />
                    <div className="sm:col-span-2">
                      <span className="block mb-1.5 text-xs font-semibold text-slate-300">Home district</span>
                      <BangladeshGeoDropdown
                        initialDivision={division}
                        initialDistrict={district}
                        initialUpazila={upazila}
                        onChange={(geo: BangladeshGeoSelection) => {
                          setDivision(geo.division);
                          setDistrict(geo.district);
                          setUpazila(geo.upazila);
                        }}
                      />
                    </div>
                  </div>
                  <SignupErrorBox message={errorMessage} />
                  <NavButtons canGoBack={mode !== 'edit' && !accountCreated} onNext={handleIdentityContinue} />
                </div>
              </StepCard>
            )}

            {/* Career Step */}
            {currentStep === 'career' && (
              <StepCard
                key="career"
                stepKey="career"
                title="Career & Extracurriculars"
                subtitle="Your professional journey and recognitions"
                icon={Briefcase}
                iconColor="#2DD4BF"
              >
                <div className="space-y-4">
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
                  <NavButtons />
                </div>
              </StepCard>
            )}

            {/* Story Step (Final Form) */}
            {currentStep === 'story' && (
              <StepCard
                key="story"
                stepKey="story"
                title="Your Story"
                subtitle="Tell the network what defines you"
                icon={FileText}
                iconColor="#FB923C"
              >
                <form onSubmit={handleSubmit} className="space-y-4">
                  <FormInput
                    label="Professional Headline"
                    icon={Zap}
                    value={headline}
                    onChange={setHeadline}
                    placeholder="e.g. Part-time analyst | BBA 06"
                    hint="A short tagline that appears on your profile card"
                  />
                  <label className="block text-xs font-semibold text-slate-300">
                    <span className="flex items-center gap-1.5 mb-1.5">
                      <FileText className="w-3.5 h-3.5 text-slate-500" />
                      Short Bio
                    </span>
                    <textarea
                      rows={4}
                      value={bio}
                      onChange={(e) => setBio(e.target.value)}
                      placeholder="Share your campus journey, career highlights, or a message for future IBA students..."
                      className="w-full bg-slate-900/80 border border-slate-800 rounded-xl px-3.5 py-2.5 text-sm text-white placeholder-slate-600 focus:outline-none focus:border-brand-500/50 focus:ring-1 focus:ring-brand-500/20 transition-all resize-none"
                    />
                  </label>

                  <SignupErrorBox message={errorMessage} />

                  <NavButtons
                    isSubmit
                    submitLabel={
                      mode === 'edit' ? 'Save Profile' : 'Confirm My Email'
                    }
                  />
                </form>
              </StepCard>
            )}

            {/* Completion */}
            {currentStep === 'complete' && (
              <CompletionScreen
                key="complete"
                name={fullName}
                mode={mode}
                onDone={handleCompletionDone}
              />
            )}
          </AnimatePresence>
        </div>
      </div>

      {signupConfirm && (
        <SignupConfirmModal
          studentId={studentId}
          maskedEmail={signupConfirm.maskedEmail}
          onConfirm={handleSignupConfirm}
          onResend={handleSignupResend}
          onCancel={() => setSignupConfirm(null)}
          fromRoster={Boolean(signupConfirm.early)}
          cancelLabel={signupConfirm.early ? 'Use a different student ID' : undefined}
        />
      )}

      {signupDone && <SignupSuccessModal onContinue={handleCompletionDone} />}

      {/* Welcome Popup Modal after successful lookup */}
      <AnimatePresence>
        {welcomeModal?.isOpen && (
          <ModalPortal>
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-md overflow-y-auto">
            <motion.div
              className="relative my-auto w-full max-w-md rounded-2xl bg-[#141416]/70 border border-brand-500/30 p-6 sm:p-8 text-center shadow-2xl overflow-hidden"
              initial={{ opacity: 0, scale: 0.9, y: 20 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.9, y: 20 }}
              transition={{ duration: 0.3, ease: 'easeOut' }}
            >
              {/* Glowing background orb */}

              {/* Icon badge */}
              <motion.div
                className="mx-auto mb-5 w-16 h-16 rounded-2xl bg-brand-500/15 border border-brand-500/40 flex items-center justify-center text-brand-400 shadow-lg shadow-brand-500/10"
                initial={{ scale: 0 }}
                animate={{ scale: 1 }}
                transition={{ type: 'spring', stiffness: 260, damping: 20, delay: 0.1 }}
              >
                <Sparkles className="w-8 h-8 text-brand-400" />
              </motion.div>

              {/* Headline */}
              <h3 className="text-xl sm:text-2xl font-extrabold text-white mb-2 tracking-tight">
                {welcomeModal.name ? (
                  <>
                    Welcome,{' '}
                    <span className="text-brand-400">
                      {welcomeModal.name}
                    </span>
                    !
                  </>
                ) : (
                  <>Welcome to <span className="text-brand-400">IBA RU Network</span>!</>
                )}
              </h3>

              {/* Body */}
              <p className="text-xs sm:text-sm text-slate-300 mb-6 leading-relaxed">
                {welcomeModal.name ? (
                  <>Your student ID has been found in the institutional database. Click <span className="text-brand-400 font-bold">Continue</span> to finish your onboarding.</>
                ) : (
                  <>Your student ID has been found in the institutional database. Click <span className="text-brand-400 font-bold">Continue</span> to finish your onboarding.</>
                )}
              </p>

              {/* Action */}
              <motion.button
                type="button"
                onClick={handleWelcomeModalContinue}
                className="w-full py-3.5 px-6 rounded-xl bg-brand-600 hover:bg-brand-500 text-white font-bold text-sm transition-all flex items-center justify-center gap-2 cursor-pointer"
                whileHover={{ scale: 1.02 }}
                whileTap={{ scale: 0.98 }}
              >
                <span>Continue</span>
                <ArrowRight className="w-4 h-4" />
              </motion.button>
            </motion.div>
          </div>
          </ModalPortal>
        )}
      </AnimatePresence>
    </div>
  );
};
