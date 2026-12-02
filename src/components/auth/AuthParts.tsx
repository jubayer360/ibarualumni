import React, { useEffect, useState } from 'react';
import { Eye, EyeOff } from 'lucide-react';
import { ModalPortal } from '../shared/ModalPortal';

export const PASSWORD_MIN_LENGTH = 8;

/** "jubayer@gmail.com" → "ju•••@gmail.com" */
export function maskEmail(email: string): string {
  const [local, domain] = email.split('@');
  if (!domain) return email;
  return `${local.slice(0, Math.min(2, local.length))}•••@${domain}`;
}

/**
 * Asks the browser to offer saving the student ID and password (Chrome, Edge).
 * Other browsers offer it from the form itself: a username field and a password field.
 */
export function offerToSaveLogin(studentId: string, password: string, name: string) {
  const PasswordCredentialCtor = (window as unknown as {
    PasswordCredential?: new (data: { id: string; password: string; name?: string }) => Credential;
  }).PasswordCredential;
  if (!PasswordCredentialCtor || !navigator.credentials?.store) return;
  try {
    void navigator.credentials.store(new PasswordCredentialCtor({ id: studentId, password, name: name || undefined })).catch(() => {});
  } catch {
    // Saving is optional; the login already worked.
  }
}

/** Same rule as the database (auth_password_problem), so the form says it before the round trip. */
export function passwordProblem(password: string, confirm: string): string | null {
  if (password.length < PASSWORD_MIN_LENGTH) return `Use at least ${PASSWORD_MIN_LENGTH} characters.`;
  if (new TextEncoder().encode(password).length > 72) return 'Use at most 72 characters.';
  if (password !== confirm) return 'The two passwords do not match.';
  return null;
}

const inputClass =
  'w-full bg-slate-900/90 border border-slate-800 rounded-lg px-3.5 py-2.5 text-sm text-white placeholder-slate-600 focus:outline-none focus:border-brand-500/60';

/** The 6-digit email code. Phones offer the code from the email through autocomplete. */
export const OtpCodeInput: React.FC<{
  value: string;
  onChange: (value: string) => void;
  id?: string;
  autoFocus?: boolean;
}> = ({ value, onChange, id = 'otp-code', autoFocus }) => (
  <div>
    <label htmlFor={id} className="block text-xs font-semibold text-slate-300 mb-1">6-digit code</label>
    <input
      id={id}
      name="otp"
      type="text"
      inputMode="numeric"
      pattern="[0-9]*"
      autoComplete="one-time-code"
      maxLength={6}
      required
      autoFocus={autoFocus}
      value={value}
      onChange={(event) => onChange(event.target.value.replace(/\D/g, '').slice(0, 6))}
      placeholder="123456"
      className={`${inputClass} text-center font-mono text-lg tracking-[0.4em]`}
    />
  </div>
);

/** A password field with a show/hide toggle. */
export const PasswordInput: React.FC<{
  id: string;
  name?: string;
  label: string;
  value: string;
  onChange: (value: string) => void;
  autoComplete: 'current-password' | 'new-password';
  placeholder?: string;
  autoFocus?: boolean;
}> = ({ id, name = 'password', label, value, onChange, autoComplete, placeholder, autoFocus }) => {
  const [shown, setShown] = useState(false);
  return (
    <div>
      <label htmlFor={id} className="block text-xs font-semibold text-slate-300 mb-1">{label}</label>
      <div className="relative">
        <input
          id={id}
          name={name}
          type={shown ? 'text' : 'password'}
          autoComplete={autoComplete}
          required
          autoFocus={autoFocus}
          value={value}
          onChange={(event) => onChange(event.target.value)}
          placeholder={placeholder}
          className={`${inputClass} pr-11`}
        />
        <button
          type="button"
          onClick={() => setShown((visible) => !visible)}
          aria-label={shown ? 'Hide password' : 'Show password'}
          aria-pressed={shown}
          className="absolute right-1.5 top-1/2 -translate-y-1/2 flex h-8 w-8 items-center justify-center rounded-md text-slate-400 hover:text-white hover:bg-white/[0.06] cursor-pointer"
        >
          {shown ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
        </button>
      </div>
    </div>
  );
};

/** New password + confirmation. */
export const NewPasswordFields: React.FC<{
  password: string;
  confirm: string;
  onPassword: (value: string) => void;
  onConfirm: (value: string) => void;
  autoFocus?: boolean;
}> = ({ password, confirm, onPassword, onConfirm, autoFocus }) => (
  <div className="space-y-3">
    <PasswordInput
      id="new-password"
      label="Password"
      value={password}
      onChange={onPassword}
      autoComplete="new-password"
      placeholder={`At least ${PASSWORD_MIN_LENGTH} characters`}
      autoFocus={autoFocus}
    />
    <PasswordInput
      id="confirm-password"
      name="confirm-password"
      label="Confirm password"
      value={confirm}
      onChange={onConfirm}
      autoComplete="new-password"
      placeholder="Type it again"
    />
  </div>
);

export const FormError: React.FC<{ message: string }> = ({ message }) =>
  message ? (
    <div role="alert" className="p-3 rounded-lg bg-rose-950/40 border border-rose-500/30 text-rose-300 text-xs">{message}</div>
  ) : null;

/** Counts down from `seconds` so "Resend code" cannot be spammed. */
export function useCooldown(initialSeconds = 60): [number, () => void] {
  const [left, setLeft] = useState(initialSeconds);
  useEffect(() => {
    if (left <= 0) return;
    const timer = window.setTimeout(() => setLeft((value) => value - 1), 1000);
    return () => window.clearTimeout(timer);
  }, [left]);
  return [left, () => setLeft(initialSeconds)];
}

/** A centred pop-up for the auth steps. It closes only from its own buttons, so typed values are not lost to a stray tap. */
export const AuthModal: React.FC<{
  title: string;
  children: React.ReactNode;
  icon?: React.ReactNode;
  labelledBy?: string;
}> = ({ title, children, icon, labelledBy = 'auth-modal-title' }) => (
  <ModalPortal>
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-md overflow-y-auto">
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby={labelledBy}
        className="relative my-auto w-full max-w-md rounded-2xl bg-[#141416] border border-brand-500/30 p-6 sm:p-7 shadow-2xl"
      >
        {icon && (
          <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-brand-500/15 border border-brand-500/40 text-brand-400">
            {icon}
          </div>
        )}
        <h2 id={labelledBy} className="text-center text-lg sm:text-xl font-extrabold text-white tracking-tight mb-3">{title}</h2>
        {children}
      </div>
    </div>
  </ModalPortal>
);
