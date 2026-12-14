import { useEffect, useState } from 'react';
import {
  AlertCircle,
  AlertTriangle,
  Eye,
  EyeOff,
  Lock,
  ShieldAlert,
  Trash2,
  X,
} from 'lucide-react';
import { confirmDeleteAccount, sendDeleteAccountOtp } from '../services/api';

export default function DeleteAccountModal({
  isOpen,
  family,
  onClose,
  onAccountDeleted,
}) {
  const [step, setStep] = useState('password'); // 'password' | 'otp'
  const [currentPassword, setCurrentPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [otp, setOtp] = useState('');
  const [cooldown, setCooldown] = useState(0);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [info, setInfo] = useState('');

  useEffect(() => {
    if (!isOpen) {
      setStep('password');
      setCurrentPassword('');
      setShowPassword(false);
      setOtp('');
      setCooldown(0);
      setSubmitting(false);
      setError('');
      setInfo('');
    }
  }, [isOpen]);

  useEffect(() => {
    if (cooldown <= 0) return;
    const timer = setTimeout(() => setCooldown((c) => Math.max(0, c - 1)), 1000);
    return () => clearTimeout(timer);
  }, [cooldown]);

  useEffect(() => {
    if (!isOpen) return;
    function handleKeyDown(e) {
      if (e.key === 'Escape' && !submitting) onClose();
    }
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, submitting, onClose]);

  if (!isOpen || !family) return null;

  async function handleSendDeletionOtp(e) {
    if (e) e.preventDefault();
    setError('');
    setInfo('');

    if (!currentPassword) {
      setError('Please enter your current family password.');
      return;
    }

    setSubmitting(true);
    try {
      const data = await sendDeleteAccountOtp(currentPassword);
      setInfo(data.message);
      setCooldown(60);
      setStep('otp');
    } catch (err) {
      setError(err.message || 'Unable to verify password or send OTP.');
    } finally {
      setSubmitting(false);
    }
  }

  async function handleConfirmDeletion(e) {
    e.preventDefault();
    setError('');

    if (!/^\d{6}$/.test(otp.trim())) {
      setError('Please enter the 6-digit confirmation OTP.');
      return;
    }

    setSubmitting(true);
    try {
      const data = await confirmDeleteAccount({
        currentPassword,
        otp: otp.trim(),
      });
      onAccountDeleted(data.message);
    } catch (err) {
      setError(err.message || 'Account deletion failed.');
      setSubmitting(false);
    }
  }

  return (
    <div
      className="fixed inset-0 z-[60] flex items-center justify-center overflow-y-auto bg-black/50 p-3 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="delete-account-modal-title"
      onClick={() => {
        if (!submitting) onClose();
      }}
    >
      <div
        className="w-full max-w-[460px] my-auto bg-white rounded-2xl shadow-xl border border-[#F2C6C4] overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between px-5 sm:px-6 py-4 bg-[#FDF2F2] border-b border-[#F2C6C4]">
          <div className="flex items-center gap-2.5">
            <span className="w-8 h-8 rounded-xl bg-[#D94B43]/15 text-[#B83B35] flex items-center justify-center">
              <AlertTriangle className="w-4 h-4" />
            </span>
            <div>
              <h2
                id="delete-account-modal-title"
                className="font-display text-lg sm:text-xl font-bold text-[#9C2B25]"
              >
                Delete Family Account
              </h2>
              <p className="text-[11px] text-[#B83B35]">
                Permanent action · Cannot be undone
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={submitting}
            aria-label="Close delete account modal"
            className="p-1.5 rounded-lg text-[#9C2B25] hover:bg-[#F9DADA] transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-5 sm:p-6 space-y-4">
          {/* Permanent Deletion Warning */}
          <div className="rounded-xl border border-[#F2C6C4] bg-[#FDF7F7] px-3.5 py-3 text-xs text-[#6E2B27] space-y-1">
            <p className="font-semibold">
              Deleting <span className="underline">{family.familyName}</span> ({family.username}) will permanently erase:
            </p>
            <ul className="list-disc list-inside space-y-0.5 text-[11px]">
              <li>All wedding expenses and vendor records</li>
              <li>All payment transactions and settlement history</li>
              <li>All family invitation links and account credentials</li>
            </ul>
          </div>

          {info && (
            <div className="rounded-xl border border-[#CBE7D5] bg-[#EEF9F2] px-3.5 py-2.5 text-xs text-[#1E7A50]">
              {info}
            </div>
          )}

          {error && (
            <div
              role="alert"
              className="flex items-start gap-2 rounded-xl border border-[#F2C6C4] bg-[#FDF2F2] px-3.5 py-2.5 text-xs text-[#B83B35]"
            >
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          {step === 'password' && (
            <form onSubmit={handleSendDeletionOtp} className="space-y-4">
              <div>
                <label
                  htmlFor="del-acc-password"
                  className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-[0.06em] text-[#4A4340] mb-1.5"
                >
                  <Lock className="w-3.5 h-3.5 text-[#5C524B]" />
                  <span>VERIFY FAMILY PASSWORD</span>
                </label>
                <div className="relative">
                  <input
                    id="del-acc-password"
                    type={showPassword ? 'text' : 'password'}
                    required
                    value={currentPassword}
                    onChange={(e) => setCurrentPassword(e.target.value)}
                    placeholder="Enter current family password"
                    className="w-full rounded-xl border border-[#E2DDD5] pl-3.5 pr-10 py-2.5 text-sm focus:outline-none focus:border-[#D94B43] focus:ring-2 focus:ring-[#D94B43]/15"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((v) => !v)}
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-[#7D7470] cursor-pointer"
                  >
                    {showPassword ? (
                      <EyeOff className="w-4 h-4" />
                    ) : (
                      <Eye className="w-4 h-4" />
                    )}
                  </button>
                </div>
                <p className="mt-1.5 text-[11px] text-[#736B68]">
                  After verifying your password, we will send a 6-digit OTP to{' '}
                  <span className="font-medium text-[#261F20]">
                    {family.recoveryEmail}
                  </span>
                  .
                </p>
              </div>

              <div className="flex items-center justify-end gap-3 pt-2 border-t border-[#F0ECE4]">
                <button
                  type="button"
                  onClick={onClose}
                  disabled={submitting}
                  className="px-4 py-2 text-sm font-medium text-[#261F20] hover:text-[#6E2135] cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-[#D94B43] hover:bg-[#B83B35] px-4 py-2.5 text-sm font-semibold text-white shadow-xs transition-colors cursor-pointer disabled:opacity-60"
                >
                  <span>{submitting ? 'Sending OTP...' : 'Send Deletion OTP'}</span>
                </button>
              </div>
            </form>
          )}

          {step === 'otp' && (
            <form onSubmit={handleConfirmDeletion} className="space-y-4">
              <div>
                <label
                  htmlFor="del-acc-otp"
                  className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-[0.06em] text-[#4A4340] mb-1.5"
                >
                  <ShieldAlert className="w-3.5 h-3.5 text-[#B83B35]" />
                  <span>ENTER 6-DIGIT EMAIL OTP</span>
                </label>
                <input
                  id="del-acc-otp"
                  type="text"
                  inputMode="numeric"
                  maxLength={6}
                  required
                  value={otp}
                  onChange={(e) => setOtp(e.target.value.replace(/\D/g, ''))}
                  placeholder="123456"
                  className="w-full rounded-xl border border-[#E2DDD5] px-3.5 py-2.5 text-center text-lg font-bold tracking-[0.35em] text-[#261F20] focus:outline-none focus:border-[#D94B43] focus:ring-2 focus:ring-[#D94B43]/15"
                />
                <div className="flex items-center justify-between text-xs mt-2">
                  <button
                    type="button"
                    onClick={() => {
                      setStep('password');
                      setOtp('');
                      setError('');
                    }}
                    className="text-[#6A615E] hover:text-[#261F20] cursor-pointer"
                  >
                    Back
                  </button>
                  <button
                    type="button"
                    disabled={cooldown > 0 || submitting}
                    onClick={() => handleSendDeletionOtp()}
                    className="font-semibold text-[#822940] disabled:text-[#A39B96] cursor-pointer disabled:cursor-not-allowed"
                  >
                    {cooldown > 0 ? `Resend OTP in ${cooldown}s` : 'Resend OTP'}
                  </button>
                </div>
              </div>

              <div className="flex items-center justify-end gap-3 pt-2 border-t border-[#F0ECE4]">
                <button
                  type="button"
                  onClick={onClose}
                  disabled={submitting}
                  className="px-4 py-2 text-sm font-medium text-[#261F20] hover:text-[#6E2135] cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting || otp.length !== 6}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-[#B83B35] hover:bg-[#9C2B25] px-4 py-2.5 text-sm font-semibold text-white shadow-xs transition-colors cursor-pointer disabled:opacity-60"
                >
                  <Trash2 className="w-4 h-4" />
                  <span>
                    {submitting ? 'Deleting...' : 'Permanently Delete Account'}
                  </span>
                </button>
              </div>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
