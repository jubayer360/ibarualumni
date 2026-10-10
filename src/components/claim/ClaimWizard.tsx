import React, { useState } from 'react';
import { UserCheck, ShieldAlert, CheckCircle2, ArrowRight, Sparkles, KeyRound, Mail, AlertTriangle } from 'lucide-react';
import { claimService, ClaimVerificationResult } from '../../services/claim-service';
import { BangladeshGeoDropdown, BangladeshGeoSelection } from '../shared/BangladeshGeoDropdown';

interface ClaimWizardProps {
  initialStudentId?: string;
  onSuccess: (slug: string) => void;
  onNavigateToSubmit: () => void;
}

export const ClaimWizard: React.FC<ClaimWizardProps> = ({
  initialStudentId = '',
  onSuccess,
  onNavigateToSubmit
}) => {
  const [step, setStep] = useState<'lookup' | 'otp' | 'complete'>('lookup');
  const [studentId, setStudentId] = useState(initialStudentId);
  const [email, setEmail] = useState('');
  const [otpCode, setOtpCode] = useState('123456');
  const [displayName, setDisplayName] = useState('');
  const [phone, setPhone] = useState('');
  const [photo, setPhoto] = useState<File | null>(null);
  const [geoData, setGeoData] = useState<BangladeshGeoSelection>({
    division: 'Rajshahi',
    district: 'Rajshahi',
    upazila: '',
    union_name: ''
  });

  const [loading, setLoading] = useState(false);
  const [verificationResult, setVerificationResult] = useState<ClaimVerificationResult | null>(null);
  const [errorMessage, setErrorMessage] = useState('');

  const handleVerifyLookup = (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage('');
    setLoading(true);

    setTimeout(() => {
      const res = claimService.verifyClaimEligibility(studentId, email);
      setVerificationResult(res);
      setLoading(false);

      if (res.status === 'eligible') {
        setDisplayName(res.batchMember?.official_name || '');
        setStep('otp');
      }
    }, 400);
  };

  const handleCompleteClaim = (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage('');
    setLoading(true);

    setTimeout(() => {
      const result = claimService.completeClaim({
        studentId,
        verifiedEmail: email,
        displayName,
        otpCode,
        phone,
        division: geoData.division,
        district: geoData.district,
        upazila: geoData.upazila,
        union_name: geoData.union_name,
        photo,
      });
      setLoading(false);

      if (result.success && result.slug) {
        onSuccess(result.slug);
      } else {
        setErrorMessage(result.message);
      }
    }, 400);
  };

  return (
    <div className="max-w-xl mx-auto px-4 py-12 animate-in fade-in duration-200">
      {/* Header */}
      <div className="text-center mb-8">
        <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-blue-500/10 border border-blue-500/25 text-blue-300 text-xs font-medium mb-3">
          <Sparkles className="w-3.5 h-3.5 text-blue-400" />
          <span>Official Institutional Claim Protocol</span>
        </div>
        <h1 className="text-2xl sm:text-3xl font-bold text-white tracking-tight">
          Claim Your Living Profile
        </h1>
        <p className="text-xs sm:text-sm text-slate-400 mt-1 max-w-md mx-auto">
        Verify your institutional record. A claim stays private until an Admin approves it.
        </p>
      </div>

      {/* Main Glass Card */}
      <div className="glass-panel p-6 sm:p-8 rounded-2xl border border-blue-500/25 shadow-2xl relative">
        {step === 'lookup' && (
          <form onSubmit={handleVerifyLookup} className="space-y-4">
            <div>
              <label className="block text-xs font-semibold text-slate-300 mb-1">
                Institutional Student ID (10 Digits)
              </label>
              <input
                type="text"
                required
                value={studentId}
                onChange={(e) => setStudentId(e.target.value)}
                placeholder="e.g. 2113285102"
                className="w-full bg-slate-900/90 border border-slate-800 rounded-lg px-3.5 py-2.5 text-sm text-white font-mono placeholder-slate-600 focus:outline-none focus:border-blue-500/60"
              />
              <span className="text-[11px] text-slate-500 mt-1 block">
                Found on your official university ID card or grade sheet.
              </span>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-300 mb-1">
                Registered Contact Email
              </label>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="e.g. nasifsafi@gmail.com"
                className="w-full bg-slate-900/90 border border-slate-800 rounded-lg px-3.5 py-2.5 text-sm text-white placeholder-slate-600 focus:outline-none focus:border-blue-500/60"
              />
              <span className="text-[11px] text-slate-500 mt-1 block">
                The email address submitted in the initial institutional roster.
              </span>
            </div>

            {/* Error or Security Alert feedback */}
            {verificationResult && verificationResult.status === 'blocked_contact_conflict' && (
              <div className="p-4 rounded-xl bg-amber-950/40 border border-amber-500/40 text-amber-200 text-xs space-y-2">
                <div className="flex items-center gap-2 font-bold text-amber-300">
                  <ShieldAlert className="w-4 h-4 text-amber-400 flex-shrink-0" />
                  <span>Security Hold: Conflicting Contact Records</span>
                </div>
                <p className="leading-relaxed">
                  {verificationResult.message}
                </p>
                <div className="pt-2 border-t border-amber-500/30 flex items-center justify-between text-[11px]">
                  <span>Requires administrative review.</span>
                  <button
                    type="button"
                    onClick={onNavigateToSubmit}
                    className="underline text-amber-300 hover:text-white font-medium"
                  >
                    Submit Verification Request →
                  </button>
                </div>
              </div>
            )}

            {verificationResult && verificationResult.status === 'not_found' && (
              <div className="p-4 rounded-xl bg-rose-950/40 border border-rose-500/30 text-rose-200 text-xs space-y-2">
                <div className="flex items-center gap-2 font-bold text-rose-300">
                  <AlertTriangle className="w-4 h-4 text-rose-400 flex-shrink-0" />
                  <span>Record Not Found</span>
                </div>
                <p>{verificationResult.message}</p>
                <button
                  type="button"
                  onClick={onNavigateToSubmit}
                  className="text-[11px] underline text-rose-300 hover:text-white block mt-1"
                >
                  Do not have a seed record? Submit your profile for review →
                </button>
              </div>
            )}

            {verificationResult && verificationResult.status === 'already_claimed' && (
              <div className="p-4 rounded-xl bg-blue-950/40 border border-blue-500/30 text-blue-200 text-xs">
                {verificationResult.message}
              </div>
            )}

            <button
              type="submit"
              disabled={loading}
              className="w-full mt-2 py-3 rounded-xl bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-500 hover:to-indigo-500 text-white font-semibold text-xs sm:text-sm shadow-lg shadow-blue-600/20 transition-all flex items-center justify-center gap-2 disabled:opacity-50"
            >
              {loading ? (
                <span>Verifying Institutional Record...</span>
              ) : (
                <>
                  <span>Verify Record & Send Code</span>
                  <ArrowRight className="w-4 h-4" />
                </>
              )}
            </button>
          </form>
        )}

        {step === 'otp' && (
          <form onSubmit={handleCompleteClaim} className="space-y-4">
            <div className="p-3.5 rounded-xl bg-emerald-950/30 border border-emerald-500/30 text-emerald-300 text-xs flex items-center gap-2 mb-4">
              <CheckCircle2 className="w-4 h-4 text-emerald-400 flex-shrink-0" />
              <span>
                Verified match: Listed as member of <strong>{verificationResult?.batchName}</strong> ({verificationResult?.batchMember?.official_name}).
              </span>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-300 mb-1">
                Preferred Display Name
              </label>
              <input
                type="text"
                required
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                className="w-full bg-slate-900/90 border border-slate-800 rounded-lg px-3.5 py-2.5 text-sm text-white focus:outline-none focus:border-blue-500/60"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-300 mb-1 flex items-center justify-between">
                <span>6-Digit Verification Code (OTP)</span>
                <span className="text-[11px] text-blue-400 font-mono">Demo: 123456</span>
              </label>
              <div className="relative">
                <KeyRound className="w-4 h-4 absolute left-3 top-3 text-slate-500" />
                <input
                  type="text"
                  maxLength={6}
                  required
                  value={otpCode}
                  onChange={(e) => setOtpCode(e.target.value)}
                  className="w-full bg-slate-900/90 border border-slate-800 rounded-lg pl-9 pr-3 py-2 text-sm text-white font-mono tracking-widest focus:outline-none focus:border-blue-500/60"
                />
              </div>
              <span className="text-[11px] text-slate-500 mt-1 block">
                Dispatched to {email}. Valid for 10 minutes.
              </span>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-300 mb-1">
                Mobile number
              </label>
              <input
                type="tel"
                required
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="01XXXXXXXXX"
                className="w-full bg-slate-900/90 border border-slate-800 rounded-lg px-3.5 py-2.5 text-sm text-white font-mono placeholder-slate-600 focus:outline-none focus:border-blue-500/60"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-300 mb-1">
                Formal profile photo
              </label>
              <input
                type="file"
                required
                accept="image/jpeg,image/png,image/webp"
                onChange={(e) => setPhoto(e.target.files?.[0] ?? null)}
                className="w-full text-xs text-slate-300"
              />
            </div>

            {/* Geographic Origin Dropdown */}
            <div className="pt-2 border-t border-slate-800/80">
              <BangladeshGeoDropdown
                initialDivision={geoData.division}
                initialDistrict={geoData.district}
                initialUpazila={geoData.upazila}
                initialUnion={geoData.union_name}
                onChange={setGeoData}
              />
            </div>

            {errorMessage && (
              <div className="p-3 rounded-lg bg-rose-950/40 border border-rose-500/30 text-rose-300 text-xs">
                {errorMessage}
              </div>
            )}

            <div className="flex items-center gap-3 pt-2">
              <button
                type="button"
                onClick={() => setStep('lookup')}
                className="px-4 py-2.5 rounded-xl border border-slate-800 text-slate-400 hover:text-white text-xs font-medium"
              >
                Back
              </button>
              <button
                type="submit"
                disabled={loading}
                className="flex-1 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-500 text-white font-semibold text-xs shadow-md shadow-blue-600/20 transition-all flex items-center justify-center gap-2"
              >
                {loading ? 'Submitting claim for review...' : 'Confirm and submit for approval'}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
};
