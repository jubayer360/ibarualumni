import React, { useState } from 'react';
import { ArrowRight, KeyRound, MailCheck } from 'lucide-react';
import { directoryAccountService } from '../../services/directory-account-service';
import { StudentSession } from '../../lib/session';
import {
  AuthModal,
  FormError,
  NewPasswordFields,
  offerToSaveLogin,
  OtpCodeInput,
  PasswordInput,
  passwordProblem,
  useCooldown,
} from './AuthParts';

interface LoginViewProps {
  reason?: string;
  onSuccess: (session: StudentSession) => void;
  onNavigateToSignUp: () => void;
}

type Step = 'login' | 'otp';

const inputClass =
  'w-full bg-slate-900/90 border border-slate-800 rounded-lg px-3.5 py-2.5 text-sm text-white placeholder-slate-600 focus:outline-none focus:border-brand-500/60';
const primaryButton =
  'w-full py-3.5 rounded-xl bg-[#1A9A5A] hover:bg-[#157F4A] text-white font-bold text-[15px] tracking-wide ring-1 ring-brand-300/60 shadow-[0_0_24px_-4px_rgba(52,184,116,0.85)] hover:shadow-[0_0_30px_-2px_rgba(52,184,116,0.95)] transition-all flex items-center justify-center gap-2 disabled:opacity-50 disabled:shadow-none cursor-pointer';
const joinButton =
  'w-full py-3 rounded-xl border border-brand-400/70 bg-brand-500/10 hover:bg-brand-500/20 text-brand-200 hover:text-white font-semibold text-sm flex items-center justify-center gap-2 transition-colors cursor-pointer';
const linkButton =
  'w-full text-center text-[11px] text-slate-400 hover:text-brand-300 underline underline-offset-2 cursor-pointer disabled:opacity-50 disabled:no-underline disabled:cursor-default';

export const LoginView: React.FC<LoginViewProps> = ({ reason, onSuccess, onNavigateToSignUp }) => {
  const [step, setStep] = useState<Step>('login');
  const [studentId, setStudentId] = useState('');
  const [password, setPassword] = useState('');
  const [code, setCode] = useState('');
  const [maskedEmail, setMaskedEmail] = useState('');
  const [errorMessage, setErrorMessage] = useState('');
  const [notRegistered, setNotRegistered] = useState(false);
  const [loading, setLoading] = useState(false);
  const [setPasswordOpen, setSetPasswordOpen] = useState(false);
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [modalError, setModalError] = useState('');
  const [cooldown, restartCooldown] = useCooldown(60);

  const sendCode = async (roll: string = studentId): Promise<boolean> => {
    const result = await directoryAccountService.requestOtp('login', roll);
    if (!result.ok) {
      setErrorMessage(result.message);
      return false;
    }
    setMaskedEmail(result.maskedEmail);
    setCode('');
    restartCooldown();
    setStep('otp');
    return true;
  };

  /** Student ID and password on one screen. Accounts without a password yet get an emailed code. */
  const handleLoginSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    // Read the fields themselves: a browser-filled login may not have reached state yet.
    const form = new FormData(event.currentTarget);
    const roll = String(form.get('username') ?? studentId).replace(/\D/g, '');
    const enteredPassword = String(form.get('password') ?? password);
    if (roll !== studentId) setStudentId(roll);
    setErrorMessage('');
    setNotRegistered(false);
    if (!roll) {
      setErrorMessage('Enter your student ID.');
      return;
    }
    if (!enteredPassword) {
      setErrorMessage('Enter your password. No password yet? Use the mobile number you joined with.');
      return;
    }
    setLoading(true);
    const result = await directoryAccountService.loginWithPassword(roll, enteredPassword);
    if (!result.ok) {
      if (result.status === 'password_not_set') {
        await sendCode(roll);
        setLoading(false);
        return;
      }
      if (result.status === 'invalid' || result.status === 'not_found' || result.status === 'not_registered') {
        // A wrong pair could also be an ID with no account: say so plainly.
        const state = await directoryAccountService.loginState(roll);
        setLoading(false);
        if (state.ok && state.state === 'not_registered') {
          setNotRegistered(true);
          return;
        }
        if (state.ok && state.state === 'needs_otp') {
          setErrorMessage('This account has no password yet. Enter the mobile number you joined with (like 01712345678) as the password, or tap "Email me a code" below.');
          return;
        }
        setErrorMessage(result.message);
        return;
      }
      setLoading(false);
      setErrorMessage(result.message);
      return;
    }
    setLoading(false);
    offerToSaveLogin(roll, enteredPassword, result.session.displayName);
    onSuccess(result.session);
  };

  /** Forgot password, or no password yet: email a code to the account. */
  const handleForgot = async () => {
    const roll = studentId.replace(/\D/g, '');
    setErrorMessage('');
    setNotRegistered(false);
    if (!roll) {
      setErrorMessage('Enter your student ID first, then tap "Email me a code".');
      return;
    }
    setLoading(true);
    const state = await directoryAccountService.loginState(roll);
    if (state.ok && state.state === 'not_registered') {
      setLoading(false);
      setNotRegistered(true);
      return;
    }
    await sendCode(roll);
    setLoading(false);
  };

  const handleOtpSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setErrorMessage('');
    if (code.length !== 6) {
      setErrorMessage('Enter the 6-digit code from the email.');
      return;
    }
    setLoading(true);
    const result = await directoryAccountService.checkLoginOtp(studentId, code);
    setLoading(false);
    if (!result.ok) {
      setErrorMessage(result.message);
      return;
    }
    setNewPassword('');
    setConfirmPassword('');
    setModalError('');
    setSetPasswordOpen(true);
  };

  const handleResend = async () => {
    setErrorMessage('');
    setLoading(true);
    await sendCode();
    setLoading(false);
  };

  const handleSetPassword = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const problem = passwordProblem(newPassword, confirmPassword);
    if (problem) {
      setModalError(problem);
      return;
    }
    setModalError('');
    setLoading(true);
    const result = await directoryAccountService.setPasswordWithOtp(studentId, code, newPassword);
    setLoading(false);
    if (!result.ok) {
      // A code that no longer works goes back to the code step; anything else stays here.
      if (result.status === 'weak_password') {
        setModalError(result.message);
        return;
      }
      setSetPasswordOpen(false);
      setErrorMessage(result.message);
      setCode('');
      return;
    }
    offerToSaveLogin(studentId, newPassword, result.session.displayName);
    setSetPasswordOpen(false);
    onSuccess(result.session);
  };

  const backToId = () => {
    setStep('login');
    setErrorMessage('');
    setPassword('');
    setCode('');
  };

  const heading = step === 'login'
    ? reason || 'Enter your student ID and password.'
    : `We emailed a 6-digit code to ${maskedEmail || 'your email'}.`;

  return (
    <div className="max-w-xl mx-auto px-4 py-12">
      <div className="text-center mb-8">
        <h1 className="text-2xl sm:text-3xl font-bold text-white tracking-tight">Log in</h1>
        <p className="text-xs sm:text-sm text-slate-400 mt-1 max-w-md mx-auto">{heading}</p>
      </div>

      {/* A username + password form, so browsers offer to save the login and fill it in next time. */}
      <form
        onSubmit={step === 'login' ? handleLoginSubmit : handleOtpSubmit}
        autoComplete="on"
        className="glass-panel p-6 sm:p-8 rounded-2xl border border-brand-500/25 space-y-4"
      >
        <div>
          <label htmlFor="login-student-id" className="block text-xs font-semibold text-slate-300 mb-1">Student ID</label>
          <input
            id="login-student-id"
            name="username"
            type="text"
            inputMode="numeric"
            pattern="[0-9]*"
            autoComplete="username"
            required
            readOnly={step !== 'login'}
            value={studentId}
            onChange={(event) => setStudentId(event.target.value.replace(/\D/g, ''))}
            placeholder="Your student ID"
            className={`${inputClass} ${step !== 'login' ? 'opacity-70' : ''}`}
          />
        </div>

        {step === 'login' && (
          <PasswordInput
            id="login-password"
            label="Password"
            value={password}
            onChange={setPassword}
            autoComplete="current-password"
            placeholder="Your password"
          />
        )}
        {step === 'login' && (
          <p className="-mt-2 text-[11px] text-slate-400">
            No password yet? Use the mobile number you joined with.
          </p>
        )}

        {step === 'otp' && (
          <>
            <div className="flex items-start gap-2 rounded-lg border border-brand-500/25 bg-brand-500/5 p-3 text-[11px] text-slate-300">
              <MailCheck className="mt-0.5 h-4 w-4 shrink-0 text-brand-400" />
              <span>Paste the code from the email. It works for 10 minutes. After it, you set a password for next time.</span>
            </div>
            <OtpCodeInput value={code} onChange={setCode} autoFocus />
          </>
        )}

        <FormError message={errorMessage} />

        {notRegistered && (
          <div className="p-3 rounded-lg bg-amber-950/30 border border-amber-500/30 text-amber-200 text-xs">
            This student ID has no account yet.{' '}
            <button type="button" onClick={onNavigateToSignUp} className="font-semibold underline underline-offset-2 cursor-pointer">
              Join the Network
            </button>{' '}
            to create one.
          </div>
        )}

        <button type="submit" disabled={loading} className={primaryButton}>
          <span>
            {loading
              ? 'Please wait...'
              : step === 'login'
                ? 'Log in'
                : 'Verify code'}
          </span>
          <ArrowRight className="w-4 h-4" />
        </button>

        {step === 'login' && (
          <button type="button" onClick={handleForgot} disabled={loading} className={linkButton}>
            Forgot password or no password yet? Email me a code
          </button>
        )}
        {step === 'otp' && (
          <button type="button" onClick={handleResend} disabled={loading || cooldown > 0} className={linkButton}>
            {cooldown > 0 ? `Send a new code in ${cooldown}s` : 'Send a new code'}
          </button>
        )}
        {step !== 'login' && (
          <button type="button" onClick={backToId} className={linkButton}>
            Use a different student ID
          </button>
        )}
        <div className="pt-1 space-y-2">
          <p className="text-center text-[11px] text-slate-400">New here?</p>
          <button type="button" onClick={onNavigateToSignUp} className={joinButton}>
            <span>Join the Network</span>
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>
      </form>

      {setPasswordOpen && (
        <AuthModal title="Set your password" icon={<KeyRound className="h-7 w-7" />}>
          <form onSubmit={handleSetPassword} className="space-y-4" autoComplete="on">
            {/* Lets the browser tie the new password to this student ID. */}
            <input type="text" name="username" autoComplete="username" value={studentId} readOnly hidden />
            <p className="text-center text-xs text-slate-400 leading-relaxed">
              Your code is confirmed. Choose a password. Next time you log in with your student ID and this password.
            </p>
            <NewPasswordFields
              password={newPassword}
              confirm={confirmPassword}
              onPassword={setNewPassword}
              onConfirm={setConfirmPassword}
              autoFocus
            />
            <FormError message={modalError} />
            <button type="submit" disabled={loading} className={primaryButton}>
              <span>{loading ? 'Saving...' : 'Save password and log in'}</span>
              <ArrowRight className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => setSetPasswordOpen(false)}
              disabled={loading}
              className={linkButton}
            >
              Cancel
            </button>
          </form>
        </AuthModal>
      )}
    </div>
  );
};
