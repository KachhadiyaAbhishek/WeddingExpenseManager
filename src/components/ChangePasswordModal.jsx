import { useEffect, useState } from 'react';
import {
  AlertCircle,
  Check,
  CheckCircle2,
  Eye,
  EyeOff,
  KeyRound,
  X,
} from 'lucide-react';
import { changePassword } from '../services/api';

export default function ChangePasswordModal({ isOpen, onClose, onSuccess }) {
  const [form, setForm] = useState({
    currentPassword: '',
    newPassword: '',
    confirmNewPassword: '',
  });
  const [showPasswords, setShowPasswords] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  useEffect(() => {
    if (!isOpen) {
      setForm({ currentPassword: '', newPassword: '', confirmNewPassword: '' });
      setError('');
      setSuccess('');
      setSubmitting(false);
      setShowPasswords(false);
    }
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen) return;
    function handleKeyDown(e) {
      if (e.key === 'Escape' && !submitting) onClose();
    }
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, submitting, onClose]);

  if (!isOpen) return null;

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');
    setSuccess('');

    if (!form.currentPassword) {
      setError('Current password is required.');
      return;
    }
    if (form.newPassword.length < 8) {
      setError('New password must be at least 8 characters long.');
      return;
    }
    if (form.newPassword !== form.confirmNewPassword) {
      setError('New passwords do not match.');
      return;
    }

    setSubmitting(true);
    try {
      const data = await changePassword(form);
      setSuccess(data.message);
      setForm({ currentPassword: '', newPassword: '', confirmNewPassword: '' });
      if (onSuccess) onSuccess(data.message);
    } catch (err) {
      setError(err.message || 'Failed to update password.');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div
      className="fixed inset-0 z-[60] flex items-center justify-center overflow-y-auto bg-black/45 p-3 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="change-pw-modal-title"
      onClick={() => {
        if (!submitting) onClose();
      }}
    >
      <div
        className="w-full max-w-[440px] my-auto bg-white rounded-2xl shadow-xl border border-[#EDE7DD] overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between px-5 sm:px-6 py-4 border-b border-[#F0ECE4]">
          <div className="flex items-center gap-2.5">
            <span className="w-8 h-8 rounded-xl bg-[#FAF3F5] text-[#822940] flex items-center justify-center">
              <KeyRound className="w-4 h-4" />
            </span>
            <div>
              <h2
                id="change-pw-modal-title"
                className="font-display text-lg sm:text-xl font-bold text-[#261F20]"
              >
                Change Password
              </h2>
              <p className="text-[11px] text-[#736B68]">
                Other signed-in devices will be logged out
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={submitting}
            aria-label="Close change password dialog"
            className="p-1.5 rounded-lg text-[#5C524B] hover:text-[#261F20] hover:bg-[#F4EFE4] transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-5 sm:p-6 space-y-4">
          {success && (
            <div
              role="status"
              className="flex items-start gap-2 rounded-xl border border-[#CBE7D5] bg-[#EEF9F2] px-3.5 py-2.5 text-xs sm:text-sm text-[#1E7A50]"
            >
              <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{success}</span>
            </div>
          )}

          {error && (
            <div
              role="alert"
              className="flex items-start gap-2 rounded-xl border border-[#F2C6C4] bg-[#FDF2F2] px-3.5 py-2.5 text-xs sm:text-sm text-[#B83B35]"
            >
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label
                htmlFor="modal-cp-current"
                className="block text-[11px] font-semibold uppercase tracking-[0.06em] text-[#4A4340]"
              >
                CURRENT PASSWORD
              </label>
              <button
                type="button"
                onClick={() => setShowPasswords((v) => !v)}
                className="inline-flex items-center gap-1 text-xs text-[#6A615E] hover:text-[#261F20] cursor-pointer"
              >
                {showPasswords ? (
                  <>
                    <EyeOff className="w-3.5 h-3.5" />
                    <span>Hide</span>
                  </>
                ) : (
                  <>
                    <Eye className="w-3.5 h-3.5" />
                    <span>Show</span>
                  </>
                )}
              </button>
            </div>
            <input
              id="modal-cp-current"
              type={showPasswords ? 'text' : 'password'}
              required
              value={form.currentPassword}
              onChange={(e) =>
                setForm((p) => ({ ...p, currentPassword: e.target.value }))
              }
              placeholder="Enter current password"
              className="w-full rounded-xl border border-[#E2DDD5] px-3.5 py-2.5 text-sm focus:outline-none focus:border-[#822940] focus:ring-2 focus:ring-[#822940]/15"
            />
          </div>

          <div>
            <label
              htmlFor="modal-cp-new"
              className="block text-[11px] font-semibold uppercase tracking-[0.06em] text-[#4A4340] mb-1.5"
            >
              NEW PASSWORD
            </label>
            <input
              id="modal-cp-new"
              type={showPasswords ? 'text' : 'password'}
              required
              minLength={8}
              value={form.newPassword}
              onChange={(e) =>
                setForm((p) => ({ ...p, newPassword: e.target.value }))
              }
              placeholder="Minimum 8 characters"
              className="w-full rounded-xl border border-[#E2DDD5] px-3.5 py-2.5 text-sm focus:outline-none focus:border-[#822940] focus:ring-2 focus:ring-[#822940]/15"
            />
          </div>

          <div>
            <label
              htmlFor="modal-cp-confirm"
              className="block text-[11px] font-semibold uppercase tracking-[0.06em] text-[#4A4340] mb-1.5"
            >
              CONFIRM NEW PASSWORD
            </label>
            <input
              id="modal-cp-confirm"
              type={showPasswords ? 'text' : 'password'}
              required
              minLength={8}
              value={form.confirmNewPassword}
              onChange={(e) =>
                setForm((p) => ({ ...p, confirmNewPassword: e.target.value }))
              }
              placeholder="Re-enter new password"
              className="w-full rounded-xl border border-[#E2DDD5] px-3.5 py-2.5 text-sm focus:outline-none focus:border-[#822940] focus:ring-2 focus:ring-[#822940]/15"
            />
          </div>

          <div className="flex items-center justify-end gap-3 pt-2 border-t border-[#F0ECE4]">
            <button
              type="button"
              onClick={onClose}
              disabled={submitting}
              className="px-4 py-2 text-sm font-medium text-[#261F20] hover:text-[#6E2135] transition-colors cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#822940] hover:bg-[#6E2135] px-5 py-2.5 text-sm font-semibold text-white shadow-xs transition-colors cursor-pointer disabled:opacity-60"
            >
              <Check className="w-4 h-4" />
              <span>{submitting ? 'Updating...' : 'Update Password'}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
