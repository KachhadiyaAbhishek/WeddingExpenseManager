import { useEffect, useState } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  CheckCircle2,
  Eye,
  EyeOff,
  KeyRound,
  Lock,
  Mail,
  ShieldCheck,
  User,
  Users,
} from 'lucide-react';
import {
  loginFamily,
  registerFamily,
  resetForgotPassword,
  sendForgotPasswordOtp,
  validateInviteToken,
  verifyForgotPasswordOtp,
} from '../services/api';

export default function AuthScreen({ inviteToken, sessionNotice, onAuthenticated }) {
  const [mode, setMode] = useState('login'); // 'login' | 'register' | 'forgot-email' | 'forgot-otp' | 'forgot-reset'
  const [inviteInfo, setInviteInfo] = useState(null);
  const [inviteError, setInviteError] = useState('');

  const [error, setError] = useState('');
  const [success, setSuccess] = useState(sessionNotice || '');
  const [submitting, setSubmitting] = useState(false);

  // Login state
  const [loginForm, setLoginForm] = useState({ username: '', password: '' });
  const [showLoginPw, setShowLoginPw] = useState(false);

  // Register state
  const [regForm, setRegForm] = useState({
    familyName: '',
    username: '',
    recoveryEmail: '',
    password: '',
    confirmPassword: '',
  });
  const [showRegPw, setShowRegPw] = useState(false);

  // Forgot password / OTP state
  const [recoveryEmail, setRecoveryEmail] = useState('');
  const [otp, setOtp] = useState('');
  const [resetToken, setResetToken] = useState('');
  const [resetPwForm, setResetPwForm] = useState({
    newPassword: '',
    confirmNewPassword: '',
  });
  const [showResetPw, setShowResetPw] = useState(false);
  const [cooldown, setCooldown] = useState(0);

  useEffect(() => {
    if (sessionNotice) setSuccess(sessionNotice);
  }, [sessionNotice]);

  useEffect(() => {
    if (!inviteToken) return;
    let cancelled = false;
    validateInviteToken(inviteToken)
      .then((data) => {
        if (!cancelled && data?.valid) {
          setInviteInfo(data);
          setInviteError('');
          setMode('login');
        }
      })
      .catch((err) => {
        if (!cancelled) {
          setInviteInfo(null);
          setInviteError(
            err.message || 'This invitation link is invalid, expired, or revoked.'
          );
        }
      });
    return () => {
      cancelled = true;
    };
  }, [inviteToken]);

  useEffect(() => {
    if (cooldown <= 0) return;
    const timer = setTimeout(() => setCooldown((c) => Math.max(0, c - 1)), 1000);
    return () => clearTimeout(timer);
  }, [cooldown]);

  function switchMode(nextMode) {
    setMode(nextMode);
    setError('');
    setSuccess('');
  }

  async function handleLoginSubmit(e) {
    e.preventDefault();
    setError('');
    setSuccess('');
    setSubmitting(true);
    try {
      const data = await loginFamily({
        username: loginForm.username.trim(),
        password: loginForm.password,
      });
      onAuthenticated(data.family);
    } catch (err) {
      setError(err.message || 'Unable to sign in.');
    } finally {
      setSubmitting(false);
    }
  }

  async function handleRegisterSubmit(e) {
    e.preventDefault();
    setError('');
    setSuccess('');

    if (regForm.password !== regForm.confirmPassword) {
      setError('Passwords do not match.');
      return;
    }

    setSubmitting(true);
    try {
      const data = await registerFamily({
        familyName: regForm.familyName.trim(),
        username: regForm.username.trim(),
        recoveryEmail: regForm.recoveryEmail.trim(),
        password: regForm.password,
        confirmPassword: regForm.confirmPassword,
      });
      onAuthenticated(data.family);
    } catch (err) {
      setError(err.message || 'Registration failed.');
    } finally {
      setSubmitting(false);
    }
  }

  async function handleSendOtp(e) {
    if (e) e.preventDefault();
    setError('');
    setSuccess('');
    setSubmitting(true);
    try {
      const data = await sendForgotPasswordOtp(recoveryEmail.trim());
      setSuccess(data.message);
      setCooldown(60);
      setMode('forgot-otp');
    } catch (err) {
      setError(err.message || 'Unable to send OTP.');
    } finally {
      setSubmitting(false);
    }
  }

  async function handleVerifyOtp(e) {
    e.preventDefault();
    setError('');
    setSuccess('');
    setSubmitting(true);
    try {
      const data = await verifyForgotPasswordOtp({
        recoveryEmail: recoveryEmail.trim(),
        otp: otp.trim(),
      });
      setResetToken(data.resetToken);
      setSuccess(data.message);
      setMode('forgot-reset');
    } catch (err) {
      setError(err.message || 'OTP verification failed.');
    } finally {
      setSubmitting(false);
    }
  }

  async function handleResetPassword(e) {
    e.preventDefault();
    setError('');
    setSuccess('');

    if (resetPwForm.newPassword !== resetPwForm.confirmNewPassword) {
      setError('Passwords do not match.');
      return;
    }

    setSubmitting(true);
    try {
      const data = await resetForgotPassword({
        recoveryEmail: recoveryEmail.trim(),
        resetToken,
        newPassword: resetPwForm.newPassword,
        confirmNewPassword: resetPwForm.confirmNewPassword,
      });
      setOtp('');
      setResetToken('');
      setResetPwForm({ newPassword: '', confirmNewPassword: '' });
      setLoginForm((prev) => ({ ...prev, password: '' }));
      setMode('login');
      setSuccess(data.message);
    } catch (err) {
      setError(err.message || 'Failed to reset password.');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="min-h-screen bg-[#FAF8F4] text-[#261F20] flex flex-col justify-center px-4 py-8">
      <div className="w-full max-w-[440px] mx-auto space-y-5">
        {/* Brand Header */}
        <div className="text-center">
          <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[#8A2D46]">
            WEDDING BUDGET &amp; VENDOR LEDGER
          </p>
          <h1 className="mt-1 font-display text-[32px] sm:text-[36px] font-bold text-[#261F20]">
            VivahBook
          </h1>
          <p className="mt-1 text-xs sm:text-sm text-[#6A615E]">
            Shared family ledger for wedding expenses, advances &amp; settlements
          </p>
        </div>

        {/* Invitation Banner */}
        {inviteInfo && mode === 'login' && (
          <div className="rounded-2xl border border-[#EBD5DC] bg-[#FAF3F5] px-4 py-3.5 text-xs sm:text-sm text-[#261F20]">
            <p className="font-semibold text-[#822940]">
              Invitation for {inviteInfo.familyName}
            </p>
            <p className="mt-0.5 text-[#5C524B]">
              Sign in with your family username and shared password to access the
              family dashboard.
            </p>
          </div>
        )}

        {inviteError && (
          <div className="flex items-start gap-2.5 rounded-xl border border-[#F2C6C4] bg-[#FDF2F2] px-4 py-3 text-xs sm:text-sm text-[#B83B35]">
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
            <span>{inviteError}</span>
          </div>
        )}

        {/* Auth Card */}
        <div className="bg-white border border-[#EDE7DD] rounded-2xl shadow-[0_2px_10px_rgba(38,31,32,0.05)] p-6 sm:p-7 space-y-5">
          {/* Card Heading */}
          <div>
            <h2 className="font-display text-2xl font-bold text-[#261F20]">
              {mode === 'login' && 'Family Login'}
              {mode === 'register' && 'Create Family Account'}
              {mode === 'forgot-email' && 'Forgot Password'}
              {mode === 'forgot-otp' && 'Verify Email OTP'}
              {mode === 'forgot-reset' && 'Reset Family Password'}
            </h2>
            <p className="mt-1 text-xs text-[#736B68]">
              {mode === 'login' &&
                'All family members sign in using the same shared family credentials.'}
              {mode === 'register' &&
                'Set up one shared account for your entire family.'}
              {mode === 'forgot-email' &&
                'Enter your registered recovery email to receive a 6-digit OTP.'}
              {mode === 'forgot-otp' &&
                `Enter the 6-digit code sent to ${recoveryEmail}. Expires in 5 minutes.`}
              {mode === 'forgot-reset' &&
                'Choose a strong new shared password (minimum 8 characters).'}
            </p>
          </div>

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

          {/* LOGIN FORM */}
          {mode === 'login' && (
            <form onSubmit={handleLoginSubmit} className="space-y-4">
              <div>
                <label
                  htmlFor="login-username"
                  className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-[0.06em] text-[#4A4340] mb-1.5"
                >
                  <User className="w-3.5 h-3.5 text-[#5C524B]" />
                  <span>FAMILY USERNAME</span>
                </label>
                <input
                  id="login-username"
                  type="text"
                  required
                  autoComplete="username"
                  value={loginForm.username}
                  onChange={(e) =>
                    setLoginForm((prev) => ({
                      ...prev,
                      username: e.target.value,
                    }))
                  }
                  placeholder="e.g. patel.family"
                  className="w-full rounded-xl border border-[#E2DDD5] bg-white px-3.5 py-2.5 text-sm text-[#261F20] placeholder:text-[#A39B96] focus:outline-none focus:border-[#822940] focus:ring-2 focus:ring-[#822940]/15"
                />
              </div>

              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label
                    htmlFor="login-password"
                    className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-[0.06em] text-[#4A4340]"
                  >
                    <Lock className="w-3.5 h-3.5 text-[#5C524B]" />
                    <span>PASSWORD</span>
                  </label>
                  <button
                    type="button"
                    onClick={() => switchMode('forgot-email')}
                    className="text-xs font-medium text-[#822940] hover:underline cursor-pointer"
                  >
                    Forgot Password?
                  </button>
                </div>
                <div className="relative">
                  <input
                    id="login-password"
                    type={showLoginPw ? 'text' : 'password'}
                    required
                    autoComplete="current-password"
                    value={loginForm.password}
                    onChange={(e) =>
                      setLoginForm((prev) => ({
                        ...prev,
                        password: e.target.value,
                      }))
                    }
                    placeholder="Enter family password"
                    className="w-full rounded-xl border border-[#E2DDD5] bg-white pl-3.5 pr-10 py-2.5 text-sm text-[#261F20] placeholder:text-[#A39B96] focus:outline-none focus:border-[#822940] focus:ring-2 focus:ring-[#822940]/15"
                  />
                  <button
                    type="button"
                    onClick={() => setShowLoginPw((v) => !v)}
                    aria-label={showLoginPw ? 'Hide password' : 'Show password'}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-[#7D7470] hover:text-[#261F20] cursor-pointer"
                  >
                    {showLoginPw ? (
                      <EyeOff className="w-4 h-4" />
                    ) : (
                      <Eye className="w-4 h-4" />
                    )}
                  </button>
                </div>
              </div>

              <button
                type="submit"
                disabled={submitting}
                className="w-full rounded-xl bg-[#822940] hover:bg-[#6E2135] py-2.5 text-sm font-semibold text-white shadow-sm transition-colors cursor-pointer disabled:opacity-60"
              >
                {submitting ? 'Signing in...' : 'Sign In to Family Dashboard'}
              </button>

              <p className="text-center text-xs text-[#6A615E] pt-1">
                New to VivahBook?{' '}
                <button
                  type="button"
                  onClick={() => switchMode('register')}
                  className="font-semibold text-[#822940] hover:underline cursor-pointer"
                >
                  Create Family Account
                </button>
              </p>
            </form>
          )}

          {/* REGISTRATION FORM */}
          {mode === 'register' && (
            <form onSubmit={handleRegisterSubmit} className="space-y-3.5">
              <div>
                <label
                  htmlFor="reg-family-name"
                  className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-[0.06em] text-[#4A4340] mb-1"
                >
                  <Users className="w-3.5 h-3.5 text-[#5C524B]" />
                  <span>FAMILY NAME</span>
                </label>
                <input
                  id="reg-family-name"
                  type="text"
                  required
                  value={regForm.familyName}
                  onChange={(e) =>
                    setRegForm((p) => ({ ...p, familyName: e.target.value }))
                  }
                  placeholder="e.g. Patel Family"
                  className="w-full rounded-xl border border-[#E2DDD5] px-3.5 py-2 text-sm focus:outline-none focus:border-[#822940] focus:ring-2 focus:ring-[#822940]/15"
                />
              </div>

              <div>
                <label
                  htmlFor="reg-username"
                  className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-[0.06em] text-[#4A4340] mb-1"
                >
                  <User className="w-3.5 h-3.5 text-[#5C524B]" />
                  <span>UNIQUE FAMILY USERNAME</span>
                </label>
                <input
                  id="reg-username"
                  type="text"
                  required
                  value={regForm.username}
                  onChange={(e) =>
                    setRegForm((p) => ({
                      ...p,
                      username: e.target.value.toLowerCase(),
                    }))
                  }
                  placeholder="e.g. patel.wedding"
                  className="w-full rounded-xl border border-[#E2DDD5] px-3.5 py-2 text-sm focus:outline-none focus:border-[#822940] focus:ring-2 focus:ring-[#822940]/15"
                />
              </div>

              <div>
                <label
                  htmlFor="reg-email"
                  className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-[0.06em] text-[#4A4340] mb-1"
                >
                  <Mail className="w-3.5 h-3.5 text-[#5C524B]" />
                  <span>RECOVERY EMAIL</span>
                </label>
                <input
                  id="reg-email"
                  type="email"
                  required
                  value={regForm.recoveryEmail}
                  onChange={(e) =>
                    setRegForm((p) => ({ ...p, recoveryEmail: e.target.value }))
                  }
                  placeholder="family.email@example.com"
                  className="w-full rounded-xl border border-[#E2DDD5] px-3.5 py-2 text-sm focus:outline-none focus:border-[#822940] focus:ring-2 focus:ring-[#822940]/15"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label
                    htmlFor="reg-password"
                    className="block text-[11px] font-semibold uppercase tracking-[0.06em] text-[#4A4340] mb-1"
                  >
                    PASSWORD
                  </label>
                  <div className="relative">
                    <input
                      id="reg-password"
                      type={showRegPw ? 'text' : 'password'}
                      required
                      minLength={8}
                      value={regForm.password}
                      onChange={(e) =>
                        setRegForm((p) => ({ ...p, password: e.target.value }))
                      }
                      placeholder="Min 8 chars"
                      className="w-full rounded-xl border border-[#E2DDD5] pl-3 pr-9 py-2 text-sm focus:outline-none focus:border-[#822940] focus:ring-2 focus:ring-[#822940]/15"
                    />
                    <button
                      type="button"
                      onClick={() => setShowRegPw((v) => !v)}
                      aria-label={showRegPw ? 'Hide password' : 'Show password'}
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[#7D7470] cursor-pointer"
                    >
                      {showRegPw ? (
                        <EyeOff className="w-4 h-4" />
                      ) : (
                        <Eye className="w-4 h-4" />
                      )}
                    </button>
                  </div>
                </div>

                <div>
                  <label
                    htmlFor="reg-confirm-password"
                    className="block text-[11px] font-semibold uppercase tracking-[0.06em] text-[#4A4340] mb-1"
                  >
                    CONFIRM PASSWORD
                  </label>
                  <input
                    id="reg-confirm-password"
                    type={showRegPw ? 'text' : 'password'}
                    required
                    minLength={8}
                    value={regForm.confirmPassword}
                    onChange={(e) =>
                      setRegForm((p) => ({
                        ...p,
                        confirmPassword: e.target.value,
                      }))
                    }
                    placeholder="Re-enter password"
                    className="w-full rounded-xl border border-[#E2DDD5] px-3 py-2 text-sm focus:outline-none focus:border-[#822940] focus:ring-2 focus:ring-[#822940]/15"
                  />
                </div>
              </div>

              <button
                type="submit"
                disabled={submitting}
                className="w-full rounded-xl bg-[#822940] hover:bg-[#6E2135] py-2.5 text-sm font-semibold text-white shadow-sm transition-colors cursor-pointer disabled:opacity-60"
              >
                {submitting ? 'Creating Account...' : 'Create Family Account'}
              </button>

              <p className="text-center text-xs text-[#6A615E] pt-1">
                Already have a family account?{' '}
                <button
                  type="button"
                  onClick={() => switchMode('login')}
                  className="font-semibold text-[#822940] hover:underline cursor-pointer"
                >
                  Sign In
                </button>
              </p>
            </form>
          )}

          {/* FORGOT PASSWORD STEP 1: EMAIL */}
          {mode === 'forgot-email' && (
            <form onSubmit={handleSendOtp} className="space-y-4">
              <div>
                <label
                  htmlFor="forgot-email"
                  className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-[0.06em] text-[#4A4340] mb-1.5"
                >
                  <Mail className="w-3.5 h-3.5 text-[#5C524B]" />
                  <span>REGISTERED RECOVERY EMAIL</span>
                </label>
                <input
                  id="forgot-email"
                  type="email"
                  required
                  value={recoveryEmail}
                  onChange={(e) => setRecoveryEmail(e.target.value)}
                  placeholder="family.email@example.com"
                  className="w-full rounded-xl border border-[#E2DDD5] px-3.5 py-2.5 text-sm focus:outline-none focus:border-[#822940] focus:ring-2 focus:ring-[#822940]/15"
                />
              </div>

              <button
                type="submit"
                disabled={submitting}
                className="w-full rounded-xl bg-[#822940] hover:bg-[#6E2135] py-2.5 text-sm font-semibold text-white shadow-sm transition-colors cursor-pointer disabled:opacity-60"
              >
                {submitting ? 'Sending OTP...' : 'Send 6-Digit OTP'}
              </button>

              <button
                type="button"
                onClick={() => switchMode('login')}
                className="w-full inline-flex items-center justify-center gap-1.5 text-xs font-medium text-[#6A615E] hover:text-[#261F20] cursor-pointer"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                <span>Back to Family Login</span>
              </button>
            </form>
          )}

          {/* FORGOT PASSWORD STEP 2: VERIFY OTP */}
          {mode === 'forgot-otp' && (
            <form onSubmit={handleVerifyOtp} className="space-y-4">
              <div>
                <label
                  htmlFor="forgot-otp"
                  className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-[0.06em] text-[#4A4340] mb-1.5"
                >
                  <ShieldCheck className="w-3.5 h-3.5 text-[#5C524B]" />
                  <span>6-DIGIT OTP CODE</span>
                </label>
                <input
                  id="forgot-otp"
                  type="text"
                  inputMode="numeric"
                  maxLength={6}
                  required
                  value={otp}
                  onChange={(e) => setOtp(e.target.value.replace(/\D/g, ''))}
                  placeholder="123456"
                  className="w-full rounded-xl border border-[#E2DDD5] px-3.5 py-2.5 text-center text-lg font-bold tracking-[0.35em] text-[#261F20] focus:outline-none focus:border-[#822940] focus:ring-2 focus:ring-[#822940]/15"
                />
              </div>

              <button
                type="submit"
                disabled={submitting || otp.length !== 6}
                className="w-full rounded-xl bg-[#822940] hover:bg-[#6E2135] py-2.5 text-sm font-semibold text-white shadow-sm transition-colors cursor-pointer disabled:opacity-60"
              >
                {submitting ? 'Verifying...' : 'Verify OTP'}
              </button>

              <div className="flex items-center justify-between text-xs">
                <button
                  type="button"
                  onClick={() => switchMode('forgot-email')}
                  className="text-[#6A615E] hover:text-[#261F20] cursor-pointer"
                >
                  Change Email
                </button>
                <button
                  type="button"
                  disabled={cooldown > 0 || submitting}
                  onClick={() => handleSendOtp()}
                  className="font-semibold text-[#822940] disabled:text-[#A39B96] cursor-pointer disabled:cursor-not-allowed"
                >
                  {cooldown > 0 ? `Resend OTP in ${cooldown}s` : 'Resend OTP'}
                </button>
              </div>
            </form>
          )}

          {/* FORGOT PASSWORD STEP 3: RESET PASSWORD */}
          {mode === 'forgot-reset' && (
            <form onSubmit={handleResetPassword} className="space-y-4">
              <div>
                <label
                  htmlFor="reset-new-password"
                  className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-[0.06em] text-[#4A4340] mb-1.5"
                >
                  <KeyRound className="w-3.5 h-3.5 text-[#5C524B]" />
                  <span>NEW PASSWORD</span>
                </label>
                <div className="relative">
                  <input
                    id="reset-new-password"
                    type={showResetPw ? 'text' : 'password'}
                    required
                    minLength={8}
                    value={resetPwForm.newPassword}
                    onChange={(e) =>
                      setResetPwForm((p) => ({
                        ...p,
                        newPassword: e.target.value,
                      }))
                    }
                    placeholder="Minimum 8 characters"
                    className="w-full rounded-xl border border-[#E2DDD5] pl-3.5 pr-10 py-2.5 text-sm focus:outline-none focus:border-[#822940] focus:ring-2 focus:ring-[#822940]/15"
                  />
                  <button
                    type="button"
                    onClick={() => setShowResetPw((v) => !v)}
                    aria-label={showResetPw ? 'Hide password' : 'Show password'}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-[#7D7470] cursor-pointer"
                  >
                    {showResetPw ? (
                      <EyeOff className="w-4 h-4" />
                    ) : (
                      <Eye className="w-4 h-4" />
                    )}
                  </button>
                </div>
              </div>

              <div>
                <label
                  htmlFor="reset-confirm-password"
                  className="block text-[11px] font-semibold uppercase tracking-[0.06em] text-[#4A4340] mb-1.5"
                >
                  CONFIRM NEW PASSWORD
                </label>
                <input
                  id="reset-confirm-password"
                  type={showResetPw ? 'text' : 'password'}
                  required
                  minLength={8}
                  value={resetPwForm.confirmNewPassword}
                  onChange={(e) =>
                    setResetPwForm((p) => ({
                      ...p,
                      confirmNewPassword: e.target.value,
                    }))
                  }
                  placeholder="Re-enter new password"
                  className="w-full rounded-xl border border-[#E2DDD5] px-3.5 py-2.5 text-sm focus:outline-none focus:border-[#822940] focus:ring-2 focus:ring-[#822940]/15"
                />
              </div>

              <button
                type="submit"
                disabled={submitting}
                className="w-full rounded-xl bg-[#822940] hover:bg-[#6E2135] py-2.5 text-sm font-semibold text-white shadow-sm transition-colors cursor-pointer disabled:opacity-60"
              >
                {submitting ? 'Resetting Password...' : 'Save New Password'}
              </button>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
