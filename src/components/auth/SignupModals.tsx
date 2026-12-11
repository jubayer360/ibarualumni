import React, { useState } from 'react';
import { ArrowRight, BadgeCheck, MailCheck } from 'lucide-react';
import {
  AuthModal,
  FormError,
  NewPasswordFields,
  OtpCodeInput,
  passwordProblem,
  useCooldown,
} from './AuthParts';

const primaryButton =
  'w-full py-3 rounded-xl bg-[#157F4A] hover:bg-brand-600 text-white font-semibold text-sm flex items-center justify-center gap-2 disabled:opacity-50 cursor-pointer';
const linkButton =
  'w-full text-center text-[11px] text-slate-400 hover:text-brand-300 underline underline-offset-2 cursor-pointer disabled:opacity-50 disabled:no-underline disabled:cursor-default';

/**
 * Last step of sign-up: the code emailed to the new member plus the password they
 * choose. Submitting them creates the account.
 */
export const SignupConfirmModal: React.FC<{
  studentId: string;
  maskedEmail: string;
  /** Resolves to an error message, or '' when the account was created. */
  onConfirm: (code: string, password: string) => Promise<string>;
  /** Asks for another code; resolves to an error message, or '' when it was sent. */
  onResend: () => Promise<string>;
  onCancel: () => void;
  /** Says where the address came from (e.g. the email on file for the ID). */
  fromRoster?: boolean;
  cancelLabel?: string;
}> = ({ studentId, maskedEmail, onConfirm, onResend, onCancel, fromRoster = false, cancelLabel = 'Go back and edit my details' }) => {
  const [code, setCode] = useState('');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [cooldown, restartCooldown] = useCooldown(60);

  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError('');
    if (code.length !== 6) {
      setError('Enter the 6-digit code from the email.');
      return;
    }
    const problem = passwordProblem(password, confirm);
    if (problem) {
      setError(problem);
      return;
    }
    setBusy(true);
    const message = await onConfirm(code, password);
    setBusy(false);
    if (message) setError(message);
  };

  const handleResend = async () => {
    setError('');
    setBusy(true);
    const message = await onResend();
    setBusy(false);
    if (message) {
      setError(message);
      return;
    }
    setCode('');
    restartCooldown();
  };

  return (
    <AuthModal title="Confirm your email" icon={<MailCheck className="h-7 w-7" />}>
      <form onSubmit={handleSubmit} className="space-y-4" autoComplete="on">
        {/* Lets the browser save the new password against this student ID. */}
        <input type="text" name="username" autoComplete="username" value={studentId} readOnly hidden />
        <p className="text-center text-xs text-slate-400 leading-relaxed">
          We emailed a 6-digit code to <span className="font-semibold text-slate-200">{maskedEmail}</span>
          {fromRoster ? ', the email on file for your student ID' : ''}.
          Paste it here and choose a password to create your account.
        </p>
        <OtpCodeInput value={code} onChange={setCode} id="signup-otp" autoFocus />
        <NewPasswordFields password={password} confirm={confirm} onPassword={setPassword} onConfirm={setConfirm} />
        <FormError message={error} />
        <button type="submit" disabled={busy} className={primaryButton}>
          <span>{busy ? 'Please wait...' : 'Create my account'}</span>
          <ArrowRight className="w-4 h-4" />
        </button>
        <button type="button" onClick={handleResend} disabled={busy || cooldown > 0} className={linkButton}>
          {cooldown > 0 ? `Send a new code in ${cooldown}s` : 'Send a new code'}
        </button>
        <button type="button" onClick={onCancel} disabled={busy} className={linkButton}>
          {cancelLabel}
        </button>
      </form>
    </AuthModal>
  );
};

/**
 * Shown once the account exists. The profile is already published; it carries the
 * verified badge after an admin checks the student ID.
 */
export const SignupSuccessModal: React.FC<{ onContinue: () => void }> = ({ onContinue }) => (
  <AuthModal
    title="Thanks for signing up"
    labelledBy="signup-success-title"
    icon={<BadgeCheck className="h-7 w-7" />}
  >
    <p className="text-center text-sm text-slate-300 leading-relaxed mb-6">
      Your profile is live, but without the verification badge. An admin will verify your ID soon,
      and then your profile goes live with the verified badge.
    </p>
    <button type="button" onClick={onContinue} className={primaryButton}>
      <span>Continue to my profile</span>
      <ArrowRight className="w-4 h-4" />
    </button>
  </AuthModal>
);
