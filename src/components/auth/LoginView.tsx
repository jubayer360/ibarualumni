import React, { useState } from 'react';
import { ArrowRight } from 'lucide-react';
import { directoryAccountService } from '../../services/directory-account-service';
import { StudentSession } from '../../lib/session';

interface LoginViewProps {
  reason?: string;
  onSuccess: (session: StudentSession) => void;
  onNavigateToSignUp: () => void;
}

export const LoginView: React.FC<LoginViewProps> = ({ reason, onSuccess, onNavigateToSignUp }) => {
  const [studentId, setStudentId] = useState('');
  const [phone, setPhone] = useState('');
  const [errorMessage, setErrorMessage] = useState('');
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    setErrorMessage('');
    setLoading(true);
    const result = await directoryAccountService.login(studentId, phone);
    setLoading(false);
    if (!result.ok) {
      setErrorMessage(result.message);
      return;
    }
    onSuccess(result.session);
  };

  return (
    <div className="max-w-xl mx-auto px-4 py-12">
      <div className="text-center mb-8">
        <h1 className="text-2xl sm:text-3xl font-bold text-white tracking-tight">Log in</h1>
        <p className="text-xs sm:text-sm text-slate-400 mt-1 max-w-md mx-auto">
          {reason || 'Alumni and current students: enter your registered phone number (and Student ID if applicable) to log in.'}
        </p>
      </div>

      <form onSubmit={handleSubmit} className="glass-panel p-6 sm:p-8 rounded-2xl border border-blue-500/25 space-y-4">
        <div>
          <label className="block text-xs font-semibold text-slate-300 mb-1">Student ID</label>
          <input
            type="text"
            inputMode="numeric"
            pattern="[0-9]*"
            value={studentId}
            onChange={(event) => setStudentId(event.target.value.replace(/\D/g, ''))}
            placeholder="Optional if using registered phone"
            className="w-full bg-slate-900/90 border border-slate-800 rounded-lg px-3.5 py-2.5 text-sm text-white placeholder-slate-600 focus:outline-none focus:border-blue-500/60"
          />
        </div>
        <div>
          <label className="block text-xs font-semibold text-slate-300 mb-1">Phone number</label>
          <input
            type="tel"
            required
            value={phone}
            onChange={(event) => setPhone(event.target.value)}
            placeholder="017XXXXXXXX"
            className="w-full bg-slate-900/90 border border-slate-800 rounded-lg px-3.5 py-2.5 text-sm text-white placeholder-slate-600 focus:outline-none focus:border-blue-500/60"
          />
        </div>
        {errorMessage && (
          <div className="p-3 rounded-lg bg-rose-950/40 border border-rose-500/30 text-rose-300 text-xs">{errorMessage}</div>
        )}
        <button
          type="submit"
          disabled={loading}
          className="w-full py-3 rounded-xl bg-[#0066FF] hover:bg-blue-600 text-white font-semibold text-sm flex items-center justify-center gap-2 disabled:opacity-50 cursor-pointer"
        >
          <span>{loading ? 'Checking your account...' : 'Log in'}</span>
          <ArrowRight className="w-4 h-4" />
        </button>
        <button
          type="button"
          onClick={onNavigateToSignUp}
          className="w-full text-center text-[11px] text-slate-400 hover:text-blue-300 underline underline-offset-2 cursor-pointer"
        >
          New here? Join the Network
        </button>
      </form>
    </div>
  );
};
