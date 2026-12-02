import React, { useCallback, useEffect, useState } from 'react';
import {
  X,
  Check,
  Pencil,
  Trash2,
  Linkedin,
  Facebook,
  Briefcase,
  Award,
  RefreshCw,
} from 'lucide-react';
import { adminProfileService } from '../../services/admin-profile-service';
import { profilePhotoPublicUrl } from '../../lib/supabase';
import { publicBatchName } from '../../lib/batch-label';
import { useConfirm } from '../shared/ConfirmDialog';
import { ModalPortal } from '../shared/ModalPortal';
import { SavedDialog } from '../shared/SavedDialog';
import { AdminProfileEditor } from './AdminProfileEditor';

export interface SubmissionReviewTarget {
  submissionId: string;
  profileId: string | null;
  status: string;
  personName: string;
  submittedAt?: string;
}

interface SubmissionReviewModalProps {
  target: SubmissionReviewTarget | null;
  onClose: () => void;
  /** Called after a decision, delete or saved edit, with a sentence for the feedback banner. */
  onDone: (message: string) => void;
}

type Payload = Record<string, unknown>;

function text(value: unknown): string {
  return value === null || value === undefined ? '' : String(value).trim();
}

function rows(value: unknown): Payload[] {
  return Array.isArray(value) ? (value as Payload[]) : [];
}

function yearRange(role: Payload): string {
  const start = text(role.start_year);
  const end = role.is_current ? 'Present' : text(role.end_year);
  if (start && end) return `${start} – ${end}`;
  return start || end;
}

const Field: React.FC<{ label: string; value: string; mono?: boolean }> = ({ label, value, mono }) => (
  <div className="min-w-0">
    <dt className="text-[11px] text-slate-500">{label}</dt>
    <dd className={`text-xs mt-0.5 break-words ${value ? 'text-slate-100' : 'text-slate-600 italic'} ${mono && value ? 'font-mono' : ''}`}>
      {value || 'Not provided'}
    </dd>
  </div>
);

const Section: React.FC<{ title: string; icon?: React.ReactNode; children: React.ReactNode }> = ({ title, icon, children }) => (
  <section className="rounded-2xl border border-slate-800/90 bg-[#141416]/70 p-4">
    <h3 className="text-xs font-semibold text-slate-300 mb-3 flex items-center gap-1.5">
      {icon}
      {title}
    </h3>
    {children}
  </section>
);

export const SubmissionReviewModal: React.FC<SubmissionReviewModalProps> = ({ target, onClose, onDone }) => {
  const [payload, setPayload] = useState<Payload | null>(null);
  const [loadError, setLoadError] = useState('');
  const [editing, setEditing] = useState(false);
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);
  const [actionError, setActionError] = useState('');
  const [savedOpen, setSavedOpen] = useState(false);
  const [confirm, confirmDialog] = useConfirm();

  const profileId = target?.profileId || null;

  const load = useCallback(() => {
    if (!profileId) return;
    setLoadError('');
    adminProfileService.load(profileId)
      .then(setPayload)
      .catch((err: Error) => setLoadError(err.message));
  }, [profileId]);

  useEffect(() => {
    setPayload(null);
    setEditing(false);
    setNote('');
    setActionError('');
    setBusy(false);
    load();
  }, [target?.submissionId, load]);

  if (!target) return null;

  const isPending = target.status === 'pending';
  const name = text(payload?.full_name) || target.personName;
  const photo = profilePhotoPublicUrl(text(payload?.profile_photo_path));
  const employment = rows(payload?.employment);
  const achievements = rows(payload?.achievements);
  const location = [text(payload?.upazila), text(payload?.district), text(payload?.division)].filter(Boolean).join(', ');

  const decide = async (action: 'approved' | 'rejected') => {
    if (action === 'rejected') {
      const ok = await confirm({
        title: 'Reject this submission?',
        message: `${name} will not be published to the directory.`,
        confirmLabel: 'Reject',
      });
      if (!ok) return;
    }
    setBusy(true);
    setActionError('');
    try {
      const emailNote = await adminProfileService.decideSubmission(
        target.submissionId,
        action,
        note.trim() || (action === 'approved' ? 'Verified by admin; profile gets the verified badge.' : 'Rejected by admin'),
      );
      onDone(action === 'approved'
        ? `${name} is verified: the badge is on and members-only pages are open. ${emailNote}`.trim()
        : `${name}'s submission was rejected.`);
      onClose();
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'The database rejected this action.');
      setBusy(false);
    }
  };

  const remove = async () => {
    const ok = await confirm({
      title: 'Delete this submission?',
      message: `This removes ${name}'s submission from the review queue. It cannot be undone.`,
      confirmLabel: 'Delete',
    });
    if (!ok) return;
    setBusy(true);
    setActionError('');
    try {
      await adminProfileService.deleteSubmission(target.submissionId, note.trim() || undefined);
      onDone('Submission deleted.');
      onClose();
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'The database rejected this deletion.');
      setBusy(false);
    }
  };

  return (
    <ModalPortal>
    <div onMouseDown={(e) => { if (e.target === e.currentTarget) { if (!busy) onClose(); } }} className="fixed inset-0 z-50 flex items-stretch sm:items-center justify-center bg-black/85 backdrop-blur-md sm:p-4 animate-overlay-fade">
      <div className="w-full sm:max-w-3xl bg-[#0F0F11]/75 sm:border border-brand-500/30 sm:rounded-3xl shadow-2xl flex flex-col max-h-[100dvh] sm:max-h-[90dvh] animate-pop-in">
        {/* Header */}
        <div className="flex items-start justify-between gap-3 px-4 sm:px-6 pt-4 sm:pt-5 pb-3 border-b border-slate-800/80">
          <div className="min-w-0">
            <span className={`inline-block px-2 py-0.5 rounded text-[10px] font-mono font-semibold uppercase border ${
              isPending
                ? 'bg-amber-500/15 text-amber-300 border-amber-500/30'
                : target.status === 'approved'
                ? 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30'
                : 'bg-rose-500/15 text-rose-300 border-rose-500/30'
            }`}>
              {target.status.replace(/_/g, ' ')}
            </span>
            <h2 className="text-lg font-bold text-white tracking-tight mt-1">
              {editing ? 'Edit submission' : 'Review submission'}
            </h2>
            {target.submittedAt && (
              <p className="text-[11px] text-slate-500 mt-0.5">
                Submitted {new Date(target.submittedAt).toLocaleString()}
              </p>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-9 h-9 flex-shrink-0 rounded-xl bg-slate-900 border border-slate-800 text-slate-400 hover:text-white flex items-center justify-center cursor-pointer"
            title="Close"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto px-4 sm:px-6 py-4 space-y-4">
          {!profileId ? (
            <p className="text-xs text-amber-300">This submission has no linked profile, so there are no details to show.</p>
          ) : loadError ? (
            <div className="text-xs text-rose-300 space-y-2">
              <p>Could not load this profile: {loadError}</p>
              <button type="button" onClick={load} className="px-3 py-1.5 rounded-lg bg-slate-800 text-slate-200 cursor-pointer">Try again</button>
            </div>
          ) : !payload ? (
            <p className="text-xs text-slate-400 py-6 flex items-center gap-2">
              <RefreshCw className="w-3.5 h-3.5 animate-spin" /> Loading profile details...
            </p>
          ) : editing ? (
            <AdminProfileEditor
              profileId={profileId}
              onClose={() => setEditing(false)}
              onSaved={() => {
                setEditing(false);
                setPayload(null);
                load();
                setSavedOpen(true);
                onDone(`Changes to ${name}'s submission were saved.`);
              }}
            />
          ) : (
            <>
              {/* Identity */}
              <div className="flex items-center gap-3.5">
                {photo ? (
                  <img src={photo} alt={name} className="w-16 h-16 rounded-full object-cover border border-slate-700 flex-shrink-0" />
                ) : (
                  <span className="w-16 h-16 rounded-full bg-slate-800 border border-slate-700 text-white text-xl font-bold flex items-center justify-center flex-shrink-0">
                    {name.charAt(0) || '?'}
                  </span>
                )}
                <div className="min-w-0">
                  <p className="text-base font-bold text-white break-words">{name}</p>
                  {text(payload.headline) && <p className="text-xs text-slate-300 mt-0.5 break-words">{text(payload.headline)}</p>}
                  <p className="text-[11px] text-slate-400 mt-1">
                    {[publicBatchName(text(payload.batch_name)), text(payload.graduation_year) && `Class of ${text(payload.graduation_year)}`]
                      .filter(Boolean).join(' · ') || 'No batch'}
                  </p>
                </div>
              </div>

              <Section title="Identity & contact">
                <dl className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <Field label="Student ID" value={text(payload.student_id)} mono />
                  <Field label="Phone" value={text(payload.phone)} mono />
                  <Field label="Email" value={text(payload.email)} />
                  <Field label="Location" value={location} />
                </dl>
                {(text(payload.linkedin_url) || text(payload.facebook_url)) && (
                  <div className="flex flex-wrap gap-2 mt-3">
                    {text(payload.linkedin_url) && (
                      <a href={text(payload.linkedin_url)} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-[#0A66C2]/20 border border-[#0A66C2]/40 text-[11px] text-brand-200">
                        <Linkedin className="w-3.5 h-3.5" /> LinkedIn
                      </a>
                    )}
                    {text(payload.facebook_url) && (
                      <a href={text(payload.facebook_url)} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-brand-500/10 border border-brand-500/30 text-[11px] text-brand-200">
                        <Facebook className="w-3.5 h-3.5" /> Facebook
                      </a>
                    )}
                  </div>
                )}
              </Section>

              {text(payload.bio) && (
                <Section title="Bio">
                  <p className="text-xs text-slate-200 whitespace-pre-line break-words">{text(payload.bio)}</p>
                </Section>
              )}

              <Section title={`Career history (${employment.length})`} icon={<Briefcase className="w-3.5 h-3.5 text-brand-400" />}>
                {employment.length === 0 ? (
                  <p className="text-xs text-slate-600 italic">No roles added.</p>
                ) : (
                  <ul className="space-y-2.5">
                    {employment.map((role, index) => (
                      <li key={index} className="flex items-start justify-between gap-3 border-b border-slate-800/70 last:border-0 pb-2.5 last:pb-0">
                        <div className="min-w-0">
                          <p className="text-xs font-semibold text-white break-words">{text(role.job_title) || 'Untitled role'}</p>
                          <p className="text-xs text-slate-400 break-words">{text(role.organization_name) || 'No company'}</p>
                          <p className="text-[11px] text-slate-500 mt-0.5">
                            {[yearRange(role), text(role.employment_type).replace(/_/g, ' ')].filter(Boolean).join(' · ')}
                          </p>
                        </div>
                        {Boolean(role.is_current) && (
                          <span className="flex-shrink-0 px-2 py-0.5 rounded-full text-[10px] font-semibold bg-emerald-500/15 text-emerald-300 border border-emerald-500/30">
                            Current
                          </span>
                        )}
                      </li>
                    ))}
                  </ul>
                )}
              </Section>

              <Section title={`Achievements (${achievements.length})`} icon={<Award className="w-3.5 h-3.5 text-amber-400" />}>
                {achievements.length === 0 ? (
                  <p className="text-xs text-slate-600 italic">No achievements added.</p>
                ) : (
                  <ul className="space-y-2.5">
                    {achievements.map((item, index) => (
                      <li key={index} className="text-xs border-b border-slate-800/70 last:border-0 pb-2.5 last:pb-0">
                        {item.kind === 'competition' ? (
                          <>
                            <p className="font-semibold text-white break-words">{text(item.event_name) || 'Competition'}</p>
                            <p className="text-slate-400 break-words">
                              {[text(item.position), text(item.organizer), text(item.year)].filter(Boolean).join(' · ')}
                            </p>
                          </>
                        ) : (
                          <>
                            <p className="font-semibold text-white break-words">{text(item.title) || 'Campus ambassador'}</p>
                            <p className="text-slate-400 break-words">
                              {[text(item.company_name), text(item.year), text(item.experience)].filter(Boolean).join(' · ')}
                            </p>
                          </>
                        )}
                        {text(item.details) && <p className="text-slate-500 mt-0.5 break-words">{text(item.details)}</p>}
                      </li>
                    ))}
                  </ul>
                )}
              </Section>

            </>
          )}
        </div>

        {/* Footer actions */}
        {!editing && (
          <div className="border-t border-slate-800/80 px-4 sm:px-6 py-3 space-y-2.5 bg-[#0F0F11]/75 sm:rounded-b-3xl pb-[max(0.75rem,env(safe-area-inset-bottom))]">
            {actionError && <p className="text-xs text-rose-300">{actionError}</p>}
            {isPending && (
              <input
                type="text"
                value={note}
                onChange={(event) => setNote(event.target.value)}
                placeholder="Note for the record (optional)"
                className="w-full bg-[#141416]/70 border border-slate-800 focus:border-brand-500 rounded-xl px-3.5 py-2.5 text-base sm:text-xs text-white placeholder-slate-500 focus:outline-none"
              />
            )}
            <div className="flex flex-wrap items-center gap-2">
              {profileId && payload && (
                <button
                  type="button"
                  onClick={() => setEditing(true)}
                  disabled={busy}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl text-xs font-semibold bg-brand-600/20 hover:bg-brand-600/30 text-brand-200 border border-brand-500/30 cursor-pointer disabled:opacity-50"
                >
                  <Pencil className="w-3.5 h-3.5" /> Edit
                </button>
              )}
              <button
                type="button"
                onClick={() => void remove()}
                disabled={busy}
                className="inline-flex items-center gap-1.5 px-3 py-2.5 rounded-xl text-xs font-semibold text-slate-400 hover:text-rose-300 cursor-pointer disabled:opacity-50"
                title="Delete this submission"
              >
                <Trash2 className="w-3.5 h-3.5" /> Delete
              </button>
              {isPending && (
                <div className="flex items-center gap-2 ml-auto">
                  <button
                    type="button"
                    onClick={() => void decide('rejected')}
                    disabled={busy}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl text-xs font-semibold border border-red-500/50 hover:bg-red-500/15 text-red-300 cursor-pointer disabled:opacity-50"
                  >
                    <X className="w-3.5 h-3.5" /> Reject
                  </button>
                  <button
                    type="button"
                    onClick={() => void decide('approved')}
                    disabled={busy || !payload}
                    className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl text-xs font-semibold bg-[#059669] hover:bg-[#10B981] text-white shadow-md shadow-emerald-900/30 cursor-pointer disabled:opacity-50"
                  >
                    <Check className="w-4 h-4" /> Verify &amp; approve
                  </button>
                </div>
              )}
            </div>
          </div>
        )}
      </div>
      {confirmDialog}
      {savedOpen && (
        <SavedDialog title="Changes saved" message={`${name}'s profile is up to date.`} onClose={() => setSavedOpen(false)} />
      )}
    </div>
    </ModalPortal>
  );
};
