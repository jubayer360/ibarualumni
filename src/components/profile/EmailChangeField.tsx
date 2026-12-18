import React, { useState } from 'react';
import { directoryAccountService } from '../../services/directory-account-service';
import { normalizeEmail, verifyEmail } from '../../lib/email-utils';
import { FormError, OtpCodeInput, useCooldown } from '../auth/AuthParts';

interface EmailChangeFieldProps {
  token: string;
  email: string;
  onChanged: (email: string) => void;
}

const smallButton =
  'px-3 py-2 rounded-lg border border-brand-400/60 bg-brand-500/10 hover:bg-brand-500/20 text-brand-200 text-xs font-semibold cursor-pointer disabled:opacity-50 disabled:cursor-default';
const linkButton = 'text-[11px] text-slate-400 hover:text-brand-300 underline underline-offset-2 cursor-pointer disabled:opacity-50';

/**
 * The account email, shown read-only. A new address goes on the account only
 * after the member types the code that was sent to it.
 */
export const EmailChangeField: React.FC<EmailChangeFieldProps> = ({ token, email, onChanged }) => {
  const [open, setOpen] = useState(false);
  const [newEmail, setNewEmail] = useState('');
  const [codeSent, setCodeSent] = useState(false);
  const [maskedEmail, setMaskedEmail] = useState('');
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [cooldown, restartCooldown] = useCooldown(60);

  const reset = () => {
    setOpen(false);
    setNewEmail('');
    setCodeSent(false);
    setCode('');
    setError('');
  };

  const sendCode = async () => {
    setError('');
    const problem = await verifyEmail(newEmail);
    if (problem) {
      setError(problem);
      return;
    }
    setBusy(true);
    const result = await directoryAccountService.requestEmailChange(token, normalizeEmail(newEmail));
    setBusy(false);
    if (!result.ok) {
      setError(result.message);
      return;
    }
    setMaskedEmail(result.maskedEmail);
    setCode('');
    setCodeSent(true);
    restartCooldown();
  };

  const confirm = async () => {
    setError('');
    if (code.length !== 6) {
      setError('Enter the 6-digit code from the email.');
      return;
    }
    setBusy(true);
    const result = await directoryAccountService.confirmEmailChange(token, code);
    setBusy(false);
    if (!result.ok) {
      setError(result.message);
      return;
    }
    onChanged(result.email || normalizeEmail(newEmail));
    reset();
    setNotice('Email changed. Login codes now go to the new address.');
  };

  // This sits inside the profile form: Enter must not save the whole profile.
  const onEnter = (action: () => void) => (event: React.KeyboardEvent) => {
    if (event.key === 'Enter') {
      event.preventDefault();
      if (!busy) action();
    }
  };

  return (
    <div className="block text-xs font-semibold text-slate-300">
      Email <span className="text-brand-400">*</span>
      <div className="mt-1 flex gap-2">
        <input
          readOnly
          type="email"
          value={email}
          className="flex-1 min-w-0 bg-slate-900 border border-slate-800 rounded-lg px-3 py-2 text-xs text-slate-400"
        />
        {!open && (
          <button type="button" className={smallButton} onClick={() => { setOpen(true); setNotice(''); }}>
            Change email
          </button>
        )}
      </div>
      {notice && !open && <p className="mt-1 text-[11px] font-normal text-brand-300">{notice}</p>}
      {open && (
        <div className="mt-2 space-y-3 rounded-lg border border-slate-800 bg-slate-900/60 p-3 font-normal">
          {!codeSent ? (
            <>
              <label className="block text-xs font-semibold text-slate-300">
                New email
                <input
                  type="email"
                  inputMode="email"
                  autoFocus
                  value={newEmail}
                  onChange={(event) => setNewEmail(event.target.value.replace(/\s/g, ''))}
                  onKeyDown={onEnter(sendCode)}
                  placeholder="name@gmail.com"
                  className="mt-1 w-full bg-slate-900 border border-slate-800 rounded-lg px-3 py-2 text-xs text-white"
                />
              </label>
              <p className="text-[11px] text-slate-400">We send a code to the new address. The email changes once you enter it.</p>
            </>
          ) : (
            <>
              <p className="text-[11px] text-slate-300">We emailed a 6-digit code to {maskedEmail || 'the new address'}. It works for 10 minutes.</p>
              <div onKeyDown={onEnter(confirm)}>
                <OtpCodeInput id="email-change-code" value={code} onChange={setCode} autoFocus />
              </div>
            </>
          )}
          <FormError message={error} />
          <div className="flex flex-wrap items-center gap-3">
            <button type="button" className={smallButton} disabled={busy} onClick={codeSent ? confirm : sendCode}>
              {busy ? 'Please wait...' : codeSent ? 'Confirm new email' : 'Send code'}
            </button>
            {codeSent && (
              <button type="button" className={linkButton} disabled={busy || cooldown > 0} onClick={sendCode}>
                {cooldown > 0 ? `Send a new code in ${cooldown}s` : 'Send a new code'}
              </button>
            )}
            <button type="button" className={linkButton} disabled={busy} onClick={reset}>
              Cancel
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
