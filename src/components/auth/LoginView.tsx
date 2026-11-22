import React, { useState } from 'react';
import { ArrowRight, Eye, EyeOff } from 'lucide-react';
import { directoryAccountService } from '../../services/directory-account-service';
import { StudentSession } from '../../lib/session';

/**
 * Asks the browser to offer saving the student ID and phone number (Chrome, Edge).
 * Other browsers offer it from the form itself: a username field and a password field.
 */
function offerToSaveLogin(studentId: string, phone: string, name: string) {
  const PasswordCredentialCtor = (window as unknown as {
    PasswordCredential?: new (data: { id: string; password: string; name?: string }) => Credential;
  }).PasswordCredential;
  if (!PasswordCredentialCtor || !navigator.credentials?.store) return;
  try {
    void navigator.credentials.store(new PasswordCredentialCtor({ id: studentId, password: phone, name: name || undefined })).catch(() => {});
  } catch {
    // Saving is optional; the login already worked.
  }
}

interface LoginViewProps {
  reason?: string;
  onSuccess: (session: StudentSession) => void;
  onNavigateToSignUp: () => void;
}

export const LoginView: React.FC<LoginViewProps> = ({ reason, onSuccess, onNavigateToSignUp }) => {
  const [studentId, setStudentId] = useState('');
  const [phone, setPhone] = useState('');
  const [showPhone, setShowPhone] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    // Read the fields themselves: a browser-filled login may not have reached state yet.
    const form = new FormData(event.currentTarget);
    const enteredId = String(form.get('username') ?? studentId).replace(/\D/g, '');
    const enteredPhone = String(form.get('password') ?? phone).trim();
    setErrorMessage('');
    setLoading(true);
    const result = await directoryAccountService.login(enteredId, enteredPhone);
    setLoading(false);
    if (!result.ok) {
      setErrorMessage(result.message);
      return;
    }
    offerToSaveLogin(enteredId, enteredPhone, result.session.displayName);
    onSuccess(result.session);
  };

  return (
    <div className="max-w-xl mx-auto px-4 py-12">
      <div className="text-center mb-8">
        <h1 className="text-2xl sm:text-3xl font-bold text-white tracking-tight">Log in</h1>
        <p className="text-xs sm:text-sm text-slate-400 mt-1 max-w-md mx-auto">
          {reason || 'Enter the student ID and phone number you signed up with.'}
        </p>
      </div>

      {/* A username + password form, so browsers offer to save the login and fill it in next time. */}
      <form
        onSubmit={handleSubmit}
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
            value={studentId}
            onChange={(event) => setStudentId(event.target.value.replace(/\D/g, ''))}
            placeholder="Your student ID"
            className="w-full bg-slate-900/90 border border-slate-800 rounded-lg px-3.5 py-2.5 text-sm text-white placeholder-slate-600 focus:outline-none focus:border-brand-500/60"
          />
        </div>
        <div>
          <label htmlFor="login-phone" className="block text-xs font-semibold text-slate-300 mb-1">Phone number</label>
          {/* The phone number is the password: a password field is what browsers save. */}
          <div className="relative">
            <input
              id="login-phone"
              name="password"
              type={showPhone ? 'text' : 'password'}
              inputMode="tel"
              autoComplete="current-password"
              required
              value={phone}
              onChange={(event) => setPhone(event.target.value)}
              placeholder="017XXXXXXXX"
              className="w-full bg-slate-900/90 border border-slate-800 rounded-lg pl-3.5 pr-11 py-2.5 text-sm text-white placeholder-slate-600 focus:outline-none focus:border-brand-500/60"
            />
            <button
              type="button"
              onClick={() => setShowPhone((shown) => !shown)}
              aria-label={showPhone ? 'Hide phone number' : 'Show phone number'}
              aria-pressed={showPhone}
              className="absolute right-1.5 top-1/2 -translate-y-1/2 flex h-8 w-8 items-center justify-center rounded-md text-slate-400 hover:text-white hover:bg-white/[0.06] cursor-pointer"
            >
              {showPhone ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
            </button>
          </div>
        </div>
        {errorMessage && (
          <div className="p-3 rounded-lg bg-rose-950/40 border border-rose-500/30 text-rose-300 text-xs">{errorMessage}</div>
        )}
        <button
          type="submit"
          disabled={loading}
          className="w-full py-3 rounded-xl bg-[#157F4A] hover:bg-brand-600 text-white font-semibold text-sm flex items-center justify-center gap-2 disabled:opacity-50 cursor-pointer"
        >
          <span>{loading ? 'Checking your account...' : 'Log in'}</span>
          <ArrowRight className="w-4 h-4" />
        </button>
        <button
          type="button"
          onClick={onNavigateToSignUp}
          className="w-full text-center text-[11px] text-slate-400 hover:text-brand-300 underline underline-offset-2 cursor-pointer"
        >
          New here? Join the Network
        </button>
      </form>
    </div>
  );
};
