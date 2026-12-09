import React, { useEffect, useRef, useState } from 'react';
import { Flag, X } from 'lucide-react';
import { apiFetch, ApiError } from '../services/api';

interface ReportModalProps {
  open: boolean;
  onClose: () => void;
  targetType: 'VIDEO' | 'COMMENT' | 'USER';
  targetId: string;
}

const CATEGORIES = [
  { value: 'INAPPROPRIATE_VIDEO', label: 'Inappropriate video content' },
  { value: 'SPAM', label: 'Spam or misleading' },
  { value: 'IMPERSONATION', label: 'Impersonation / fake account' },
  { value: 'ABUSIVE_COMMENT', label: 'Abusive or hateful comment' },
  { value: 'HARASSMENT', label: 'Harassment or bullying' },
  { value: 'OTHER', label: 'Other policy violation' },
] as const;

export function ReportModal({ open, onClose, targetType, targetId }: ReportModalProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const [category, setCategory] = useState<string>('INAPPROPRIATE_VIDEO');
  const [reason, setReason] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [done, setDone] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (open && !dialog.open) {
      setDone(false);
      setReason('');
      setError(null);
      dialog.showModal();
    } else if (!open && dialog.open) {
      dialog.close();
    }
  }, [open]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      await apiFetch('/api/reports', {
        method: 'POST',
        body: JSON.stringify({ targetType, targetId, category, reason }),
      });
      setDone(true);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Failed to submit report');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <dialog
      ref={dialogRef}
      onCancel={onClose}
      onClick={(e) => {
        if (e.target === dialogRef.current) onClose();
      }}
      className="w-full max-w-md p-4"
    >
      <div className="relative rounded-2xl border border-white/10 bg-[#12121a] p-6 shadow-2xl">
        <button
          type="button"
          onClick={onClose}
          className="absolute right-4 top-4 rounded-full p-1.5 text-zinc-400 hover:bg-white/10 hover:text-white"
        >
          <X className="h-5 w-5" />
        </button>

        <div className="mb-4 flex items-center gap-2.5">
          <Flag className="h-5 w-5 text-[#ff2d55]" />
          <h3 className="font-display text-lg font-bold text-white">Report {targetType.toLowerCase()}</h3>
        </div>

        {done ? (
          <div className="space-y-4">
            <p className="text-sm text-zinc-300">
              Thank you. Your report has been submitted to our moderation team for review.
            </p>
            <button
              type="button"
              onClick={onClose}
              className="w-full rounded-xl bg-white/10 py-2.5 text-sm font-medium text-white hover:bg-white/15"
            >
              Close
            </button>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-4">
            {error && (
              <div className="rounded-xl border border-rose-500/30 bg-rose-500/10 p-3 text-xs text-rose-300">
                {error}
              </div>
            )}
            <div>
              <label className="mb-1.5 block text-xs font-medium text-zinc-300">Category</label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="w-full rounded-xl border border-white/10 bg-[#1a1a24] px-3 py-2.5 text-sm text-white outline-none focus:border-[#ff2d55]"
              >
                {CATEGORIES.map((c) => (
                  <option key={c.value} value={c.value}>
                    {c.label}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="mb-1.5 block text-xs font-medium text-zinc-300">Details</label>
              <textarea
                required
                minLength={5}
                rows={3}
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                placeholder="Describe why this violates community guidelines..."
                className="w-full rounded-xl border border-white/10 bg-[#1a1a24] p-3 text-sm text-white placeholder-zinc-500 outline-none focus:border-[#ff2d55]"
              />
            </div>
            <div className="flex gap-2.5">
              <button
                type="button"
                onClick={onClose}
                className="flex-1 rounded-xl border border-white/10 py-2.5 text-sm font-medium text-zinc-300 hover:bg-white/5"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={submitting}
                className="flex-1 rounded-xl bg-[#ff2d55] py-2.5 text-sm font-semibold text-white hover:brightness-110 disabled:opacity-50"
              >
                {submitting ? 'Submitting...' : 'Submit Report'}
              </button>
            </div>
          </form>
        )}
      </div>
    </dialog>
  );
}
