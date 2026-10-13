import React, { useState } from 'react';
import { 
  X, 
  MapPin, 
  ArrowRight, 
  Check, 
  RotateCcw, 
  AlertOctagon, 
  Linkedin,
  Building2
} from 'lucide-react';
import { ProfileUpdateRecord } from '../../services/profile-update-service';
import { CompanyLogo } from '../shared/CompanyLogo';

interface ReviewUpdatePanelProps {
  update: ProfileUpdateRecord;
  onClose: () => void;
  onApprove: (id: string, notes: string) => void;
  onRequestChanges: (id: string, notes: string) => void;
  onReject: (id: string, notes: string) => void;
}

export const ReviewUpdatePanel: React.FC<ReviewUpdatePanelProps> = ({
  update,
  onClose,
  onApprove,
  onRequestChanges,
  onReject
}) => {
  const [adminNote, setAdminNote] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const handleApprove = () => {
    setSubmitting(true);
    onApprove(update.id, adminNote);
  };

  const handleRequestChanges = () => {
    setSubmitting(true);
    onRequestChanges(update.id, adminNote);
  };

  const handleReject = () => {
    setSubmitting(true);
    onReject(update.id, adminNote);
  };

  return (
    <div className="bg-[#070D1F]/95 border border-blue-500/25 rounded-2xl p-6 sm:p-7 backdrop-blur-xl shadow-[0_16px_48px_-12px_rgba(0,0,0,0.8)] relative animate-in fade-in duration-200">
      {/* Top Header */}
      <div className="flex items-start justify-between gap-4 mb-6">
        <div>
          <h2 className="text-lg sm:text-xl font-bold text-white tracking-tight">
            Review Update
          </h2>
          <p className="text-xs text-slate-400 mt-0.5">
            Compare the changes and take action.
          </p>
        </div>

        <button
          onClick={onClose}
          className="w-7 h-7 rounded-lg bg-slate-900 border border-slate-800 text-slate-400 hover:text-white flex items-center justify-center transition-colors cursor-pointer"
          title="Close review panel"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      {/* Comparison Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-center mb-6">
        {/* Column 1: Person Identity (4 cols) */}
        <div className="lg:col-span-3 flex flex-col items-center lg:items-start text-center lg:text-left p-4 rounded-xl bg-[#091124]/60 border border-slate-800/80">
          <div className="flex items-center gap-3.5 mb-3">
            {update.person_avatar ? (
              <img
                src={update.person_avatar}
                alt={update.person_name}
                className="w-14 h-14 rounded-full object-cover border border-slate-700/80 shadow-md flex-shrink-0"
              />
            ) : (
              <span className="w-14 h-14 rounded-full bg-slate-800 border border-slate-700 text-white text-lg font-bold flex items-center justify-center flex-shrink-0">
                {update.person_name.charAt(0) || '?'}
              </span>
            )}
            <div className="text-left">
              <h3 className="text-base font-bold text-white tracking-tight">
                {update.person_name}
              </h3>
              <div className="flex items-center gap-2 mt-0.5">
                <span className="text-xs text-slate-400 font-mono font-medium">
                  {update.person_batch}
                </span>
                {update.linkedin_url && (
                  <span className="w-4 h-4 rounded bg-[#0A66C2] text-white flex items-center justify-center text-[10px] font-bold">
                    in
                  </span>
                )}
              </div>
            </div>
          </div>

          <div className="w-full pt-3 border-t border-slate-800/80 space-y-1.5 text-xs text-left">
            <div className="flex items-center gap-2 text-slate-300">
              <div className="w-5 h-5 rounded bg-white p-0.5 flex items-center justify-center flex-shrink-0">
                <CompanyLogo companyName={update.updated.company} size="sm" />
              </div>
              <span className="truncate font-medium">{update.updated.company}</span>
            </div>

            <div className="flex items-center gap-1.5 text-slate-400">
              <MapPin className="w-3.5 h-3.5 text-slate-500 flex-shrink-0" />
              <span className="truncate">{update.updated.location}</span>
            </div>
          </div>
        </div>

        {/* Comparison Section (9 cols): Current -> Arrow -> Updated */}
        <div className="lg:col-span-9 flex flex-col md:flex-row items-center gap-3 sm:gap-4">
          {/* Current Information Card */}
          <div className="w-full md:w-1/2 bg-[#091124] border border-slate-800/90 rounded-xl p-4 sm:p-5">
            <div className="text-xs font-semibold text-slate-300 mb-3.5 tracking-wide">
              Current Information
            </div>

            <div className="space-y-2.5 text-xs">
              <div className="flex items-start justify-between gap-2">
                <span className="text-slate-500 w-24 flex-shrink-0">Company</span>
                <span className="text-slate-300 font-medium text-right truncate">
                  {update.current.company}
                </span>
              </div>

              <div className="flex items-start justify-between gap-2">
                <span className="text-slate-500 w-24 flex-shrink-0">Designation</span>
                <span className="text-slate-300 font-medium text-right truncate">
                  {update.current.designation}
                </span>
              </div>

              <div className="flex items-start justify-between gap-2">
                <span className="text-slate-500 w-24 flex-shrink-0">Industry</span>
                <span className="text-slate-300 font-medium text-right truncate">
                  {update.current.industry}
                </span>
              </div>

              <div className="flex items-start justify-between gap-2">
                <span className="text-slate-500 w-24 flex-shrink-0">Location</span>
                <span className="text-slate-300 font-medium text-right truncate">
                  {update.current.location}
                </span>
              </div>
            </div>
          </div>

          {/* Central Arrow */}
          <div className="hidden md:flex text-slate-500 flex-shrink-0">
            <ArrowRight className="w-5 h-5 stroke-[2]" />
          </div>

          {/* Updated Information Card */}
          <div className="w-full md:w-1/2 bg-[#0A1633] border border-blue-500/30 rounded-xl p-4 sm:p-5 shadow-inner">
            <div className="text-xs font-semibold text-blue-300 mb-3.5 tracking-wide">
              Updated Information
            </div>

            <div className="space-y-2.5 text-xs">
              <div className="flex items-start justify-between gap-2">
                <span className="text-slate-400 w-24 flex-shrink-0">Company</span>
                <span className="text-white font-semibold text-right truncate">
                  {update.updated.company}
                </span>
              </div>

              <div className="flex items-start justify-between gap-2">
                <span className="text-slate-400 w-24 flex-shrink-0">Designation</span>
                <span className="text-white font-semibold text-right truncate">
                  {update.updated.designation}
                </span>
              </div>

              <div className="flex items-start justify-between gap-2">
                <span className="text-slate-400 w-24 flex-shrink-0">Industry</span>
                <span className="text-white font-semibold text-right truncate">
                  {update.updated.industry}
                </span>
              </div>

              <div className="flex items-start justify-between gap-2">
                <span className="text-slate-400 w-24 flex-shrink-0">Location</span>
                <span className="text-white font-semibold text-right truncate">
                  {update.updated.location}
                </span>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Bottom Action Row */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pt-4 border-t border-slate-800/80">
        {/* Comment field */}
        <div className="flex-1 max-w-md">
          <label className="block text-[11px] font-medium text-slate-400 mb-1.5">
            Add a comment (optional)
          </label>
          <input
            type="text"
            placeholder="Write a note..."
            value={adminNote}
            onChange={(e) => setAdminNote(e.target.value)}
            className="w-full bg-[#0A1224] border border-slate-800 focus:border-blue-500 rounded-xl px-3.5 py-2 text-xs text-white placeholder-slate-500 focus:outline-none transition-colors"
          />
        </div>

        {/* Buttons */}
        <div className="flex flex-wrap items-center gap-2.5 pt-2 sm:pt-0">
          {/* Approve */}
          <button
            onClick={handleApprove}
            disabled={submitting}
            className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl font-semibold text-xs bg-[#059669] hover:bg-[#10B981] text-white transition-all shadow-md shadow-emerald-900/30 cursor-pointer disabled:opacity-50"
          >
            <Check className="w-4 h-4 stroke-[2.5]" />
            <span>Approve</span>
          </button>

          {/* Request Changes */}
          <button
            onClick={handleRequestChanges}
            disabled={submitting}
            className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl font-semibold text-xs border border-amber-500/50 hover:bg-amber-500/15 text-amber-300 transition-all cursor-pointer disabled:opacity-50"
          >
            <RotateCcw className="w-3.5 h-3.5 stroke-[2]" />
            <span>Request Changes</span>
          </button>

          {/* Reject */}
          <button
            onClick={handleReject}
            disabled={submitting}
            className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl font-semibold text-xs border border-red-500/50 hover:bg-red-500/15 text-red-400 transition-all cursor-pointer disabled:opacity-50"
          >
            <X className="w-3.5 h-3.5 stroke-[2.5]" />
            <span>Reject</span>
          </button>
        </div>
      </div>
    </div>
  );
};
