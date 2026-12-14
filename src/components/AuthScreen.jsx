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
  const [fieldErrors, setFieldErrors] = useState({});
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
    setFieldErrors({});
    setSuccess('');
  }

  function clearFieldError(field) {
    if (error) setError('');
    if (fieldErrors[field]) {
      setFieldErrors((prev) => {
        const next = { ...prev };
        delete next[field];
        return next;
      });
    }
  }

  function inputClass(hasError, extra = '') {
    return `w-full rounded-xl border bg-white text-sm text-[#261F20] placeholder:text-[#A39B96] focus:outline-none transition-colors ${
      hasError
        ? 'border-[#D94B43] bg-[#FFFBFB] focus:border-[#B83B35] focus:ring-2 focus:ring-[#D94B43]/15'
        : 'border-[#E2DDD5] focus:border-[#822940] focus:ring-2 focus:ring-[#822940]/15'
    } ${extra}`;
  }

  async function handleLoginSubmit(e) {
    e.preventDefault();
    setError('');
    setSuccess('');

    const username = loginForm.username.trim();
    const password = loginForm.password;
    const nextFieldErrors = {};

    if (!username) nextFieldErrors.loginUsername = true;
    if (!password) nextFieldErrors.loginPassword = true;

    if (Object.keys(nextFieldErrors).length > 0) {
      setFieldErrors(nextFieldErrors);
      setError(
        !username && !password
          ? 'Please enter your family username and password.'
          : !username
            ? 'Please enter your family username.'
            : 'Please enter your family password.'
      );
      return;
    }

    setFieldErrors({});
    setSubmitting(true);
    try {
      const data = await loginFamily({ username, password });
      onAuthenticated(data.family);
    } catch (err) {
      if (err?.status === 401) {
        setFieldErrors({ loginUsername: true, loginPassword: true });
        setError(
          'Incorrect family username or password. Please check your credentials or use Forgot Password.'
        );
      } else {
        setError(
          err?.message ||
            'Unable to sign in right now. Please check your connection and try again.'
        );
      }
    } finally {
      setSubmitting(false);
    }
  }

  async function handleRegisterSubmit(e) {
    e.preventDefault();
    setError('');
    setSuccess('');

    const familyName = regForm.familyName.trim();
    const username = regForm.username.trim().toLowerCase();
    const email = regForm.recoveryEmail.trim().toLowerCase();
    const password = regForm.password;
    const confirmPassword = regForm.confirmPassword;

    if (familyName.length < 2) {
      setFieldErrors({ familyName: true });
      setError('Family name must be at least 2 characters.');
      return;
    }
    if (!/^[a-z0-9._-]{3,30}$/.test(username)) {
      setFieldErrors({ regUsername: true });
      setError(
        'Username must be 3–30 characters using letters, numbers, dots (.), underscores (_), or hyphens (-).'
      );
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      setFieldErrors({ regEmail: true });
      setError('Please enter a valid recovery email address.');
      return;
    }
    if (password.length < 8) {
      setFieldErrors({ regPassword: true });
      setError('Password must be at least 8 characters long.');
      return;
    }
    if (password !== confirmPassword) {
      setFieldErrors({ regPassword: true, regConfirmPassword: true });
      setError('Passwords do not match.');
      return;
    }

    setFieldErrors({});
    setSubmitting(true);
    try {
      const data = await registerFamily({
        familyName,
        username,
        recoveryEmail: email,
        password,
        confirmPassword,
      });
      onAuthenticated(data.family);
    } catch (err) {
      const msg = err?.message || 'Registration failed.';
      if (msg.toLowerCase().includes('username')) {
        setFieldErrors({ regUsername: true });
      } else if (msg.toLowerCase().includes('email')) {
        setFieldErrors({ regEmail: true });
      }
      setError(msg);
    } finally {
      setSubmitting(false);
    }
  }

  async function handleSendOtp(e) {
    if (e) e.preventDefault();
    setError('');
    setSuccess('');
    const email = recoveryEmail.trim();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      setFieldErrors({ forgotEmail: true });
      setError('Please enter a valid recovery email address.');
      return;
    }
    setFieldErrors({});
    setSubmitting(true);
    try {
      const data = await sendForgotPasswordOtp(email);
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
    if (!/^\d{6}$/.test(otp.trim())) {
      setFieldErrors({ forgotOtp: true });
      setError('Please enter the 6-digit verification code.');
      return;
    }
    setFieldErrors({});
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
      setFieldErrors({ forgotOtp: true });
      setError(err.message || 'OTP verification failed.');
    } finally {
      setSubmitting(false);
    }
  }

  async function handleResetPassword(e) {
    e.preventDefault();
    setError('');
    setSuccess('');

    if (resetPwForm.newPassword.length < 8) {
      setFieldErrors({ resetPassword: true });
      setError('New password must be at least 8 characters long.');
      return;
    }
    if (resetPwForm.newPassword !== resetPwForm.confirmNewPassword) {
      setFieldErrors({ resetPassword: true, resetConfirm: true });
      setError('Passwords do not match.');
      return;
    }

    setFieldErrors({});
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

  const isPrimaryAuth = mode === 'login' || mode === 'register';

  return (
    <div className="h-dvh overflow-hidden bg-gradient-to-b from-[#FAF8F4] via-[#FAF8F4] to-[#F3EDE2] text-[#261F20] flex flex-col justify-center px-3.5 sm:px-6 py-3 sm:py-6">
      <div className="w-full max-w-[440px] mx-auto space-y-2.5 sm:space-y-4">
        {/* Compact Brand Header */}
        <div className="text-center">
          <div className="inline-flex items-center justify-center gap-2">
            <img
              src="/favicon.png"
              alt="VivahBook"
              className="w-7 h-7 sm:w-8 sm:h-8 rounded-full shadow-xs"
            />
            <h1 className="font-display text-[26px] sm:text-[34px] leading-none font-bold text-[#261F20]">
              VivahBook
            </h1>
          </div>
          <p className="mt-1 text-[10px] sm:text-[11px] font-semibold uppercase tracking-[0.14em] text-[#8A2D46]">
            WEDDING BUDGET &amp; VENDOR LEDGER
          </p>
        </div>

        {/* Invitation Banner */}
        {inviteInfo && mode === 'login' && (
          <div className="rounded-xl border border-[#EBD5DC] bg-[#FAF3F5] px-3.5 py-2 text-xs text-[#261F20]">
            <span className="font-semibold text-[#822940]">
              Invited to {inviteInfo.familyName}:
            </span>{' '}
            <span className="text-[#5C524B]">
              Sign in with your shared family credentials.
            </span>
          </div>
        )}

        {inviteError && (
          <div className="flex items-center gap-2 rounded-xl border border-[#F2C6C4] bg-[#FDF2F2] px-3.5 py-2 text-xs text-[#B83B35]">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{inviteError}</span>
          </div>
        )}

        {/* Modern Auth Card */}
        <div className="bg-white/95 backdrop-blur-xs border border-[#EDE7DD] rounded-2xl shadow-[0_10px_30px_rgba(38,31,32,0.07)] p-4 sm:p-6 space-y-3.5 sm:space-y-4">
          {/* Segmented Mode Switcher for Login / Register */}
          {isPrimaryAuth ? (
            <div
              role="tablist"
              aria-label="Account mode"
              className="grid grid-cols-2 rounded-xl bg-[#F3EEE6] p-1 border border-[#EAE3D7]"
            >
              <button
                type="button"
                role="tab"
                aria-selected={mode === 'login'}
                onClick={() => switchMode('login')}
                className={`py-2 rounded-lg text-xs sm:text-sm font-semibold transition-all cursor-pointer ${
                  mode === 'login'
                    ? 'bg-[#822940] text-white shadow-xs'
                    : 'text-[#6A615E] hover:text-[#261F20]'
                }`}
              >
                Family Login
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={mode === 'register'}
                onClick={() => switchMode('register')}
                className={`py-2 rounded-lg text-xs sm:text-sm font-semibold transition-all cursor-pointer ${
                  mode === 'register'
                    ? 'bg-[#822940] text-white shadow-xs'
                    : 'text-[#6A615E] hover:text-[#261F20]'
                }`}
              >
                Create Account
              </button>
            </div>
          ) : (
            <div>
              <h2 className="font-display text-xl sm:text-2xl font-bold text-[#261F20]">
                {mode === 'forgot-email' && 'Forgot Password'}
                {mode === 'forgot-otp' && 'Verify Email OTP'}
                {mode === 'forgot-reset' && 'Reset Family Password'}
              </h2>
              <p className="mt-0.5 text-xs text-[#736B68]">
                {mode === 'forgot-email' &&
                  'Enter your registered recovery email to receive a 6-digit OTP.'}
                {mode === 'forgot-otp' &&
                  `Enter the 6-digit code sent to ${recoveryEmail}. Expires in 5 minutes.`}
                {mode === 'forgot-reset' &&
                  'Choose a strong new shared password (minimum 8 characters).'}
              </p>
            </div>
          )}

          {success && (
            <div
              role="status"
              className="flex items-start gap-2 rounded-xl border border-[#CBE7D5] bg-[#EEF9F2] px-3 py-2 text-xs text-[#1E7A50]"
            >
              <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{success}</span>
            </div>
          )}

          {error && (
            <div
              role="alert"
              className="flex items-start gap-2 rounded-xl border border-[#F2C6C4] bg-[#FDF2F2] px-3 py-2 text-xs text-[#B83B35]"
            >
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          {/* LOGIN FORM */}
          {mode === 'login' && (
            <form onSubmit={handleLoginSubmit} noValidate className="space-y-3 sm:space-y-3.5">
              <div>
                <label
                  htmlFor="login-username"
                  className="flex items-center gap-1.5 text-[10px] sm:text-[11px] font-semibold uppercase tracking-[0.06em] text-[#4A4340] mb-1"
                >
                  <User className="w-3.5 h-3.5 text-[#822940]" />
                  <span>FAMILY USERNAME</span>
                </label>
                <input
                  id="login-username"
                  type="text"
                  autoComplete="username"
                  value={loginForm.username}
                  onChange={(e) => {
                    clearFieldError('loginUsername');
                    setLoginForm((prev) => ({
                      ...prev,
                      username: e.target.value,
                    }));
                  }}
                  placeholder="e.g. patel.family"
                  className={inputClass(
                    fieldErrors.loginUsername,
                    'px-3.5 py-2.5'
                  )}
                />
              </div>

              <div>
                <div className="flex items-center justify-between mb-1">
                  <label
                    htmlFor="login-password"
                    className="flex items-center gap-1.5 text-[10px] sm:text-[11px] font-semibold uppercase tracking-[0.06em] text-[#4A4340]"
                  >
                    <Lock className="w-3.5 h-3.5 text-[#822940]" />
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
                    autoComplete="current-password"
                    value={loginForm.password}
                    onChange={(e) => {
                      clearFieldError('loginPassword');
                      setLoginForm((prev) => ({
                        ...prev,
                        password: e.target.value,
                      }));
                    }}
                    placeholder="Enter family password"
                    className={inputClass(
                      fieldErrors.loginPassword,
                      'pl-3.5 pr-10 py-2.5'
                    )}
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

              <p className="text-center text-[11px] text-[#736B68]">
                One shared login gives all family members access to your ledger.
              </p>
            </form>
          )}

          {/* REGISTRATION FORM (Compact 2-col grid on mobile so zero scroll) */}
          {mode === 'register' && (
            <form onSubmit={handleRegisterSubmit} noValidate className="space-y-2.5 sm:space-y-3">
              <div className="grid grid-cols-2 gap-2.5 sm:gap-3">
                <div>
                  <label
                    htmlFor="reg-family-name"
                    className="flex items-center gap-1 text-[10px] sm:text-[11px] font-semibold uppercase tracking-[0.05em] text-[#4A4340] mb-1"
                  >
                    <Users className="w-3 h-3 text-[#822940]" />
                    <span>FAMILY NAME</span>
                  </label>
                  <input
                    id="reg-family-name"
                    type="text"
                    value={regForm.familyName}
                    onChange={(e) => {
                      clearFieldError('familyName');
                      setRegForm((p) => ({ ...p, familyName: e.target.value }));
                    }}
                    placeholder="Patel Family"
                    className={inputClass(
                      fieldErrors.familyName,
                      'px-3 py-2 text-xs sm:text-sm'
                    )}
                  />
                </div>

                <div>
                  <label
                    htmlFor="reg-username"
                    className="flex items-center gap-1 text-[10px] sm:text-[11px] font-semibold uppercase tracking-[0.05em] text-[#4A4340] mb-1"
                  >
                    <User className="w-3 h-3 text-[#822940]" />
                    <span>USERNAME</span>
                  </label>
                  <input
                    id="reg-username"
                    type="text"
                    value={regForm.username}
                    onChange={(e) => {
                      clearFieldError('regUsername');
                      setRegForm((p) => ({
                        ...p,
                        username: e.target.value.toLowerCase(),
                      }));
                    }}
                    placeholder="patel.2027"
                    className={inputClass(
                      fieldErrors.regUsername,
                      'px-3 py-2 text-xs sm:text-sm'
                    )}
                  />
                </div>
              </div>

              <div>
                <label
                  htmlFor="reg-email"
                  className="flex items-center gap-1.5 text-[10px] sm:text-[11px] font-semibold uppercase tracking-[0.05em] text-[#4A4340] mb-1"
                >
                  <Mail className="w-3 h-3 text-[#822940]" />
                  <span>RECOVERY EMAIL</span>
                </label>
                <input
                  id="reg-email"
                  type="email"
                  value={regForm.recoveryEmail}
                  onChange={(e) => {
                    clearFieldError('regEmail');
                    setRegForm((p) => ({ ...p, recoveryEmail: e.target.value }));
                  }}
                  placeholder="family.email@example.com"
                  className={inputClass(
                    fieldErrors.regEmail,
                    'px-3 py-2 text-xs sm:text-sm'
                  )}
                />
              </div>

              <div className="grid grid-cols-2 gap-2.5 sm:gap-3">
                <div>
                  <label
                    htmlFor="reg-password"
                    className="block text-[10px] sm:text-[11px] font-semibold uppercase tracking-[0.05em] text-[#4A4340] mb-1"
                  >
                    PASSWORD
                  </label>
                  <div className="relative">
                    <input
                      id="reg-password"
                      type={showRegPw ? 'text' : 'password'}
                      value={regForm.password}
                      onChange={(e) => {
                        clearFieldError('regPassword');
                        setRegForm((p) => ({ ...p, password: e.target.value }));
                      }}
                      placeholder="Min 8 chars"
                      className={inputClass(
                        fieldErrors.regPassword,
                        'pl-3 pr-8 py-2 text-xs sm:text-sm'
                      )}
                    />
                    <button
                      type="button"
                      onClick={() => setShowRegPw((v) => !v)}
                      aria-label={showRegPw ? 'Hide password' : 'Show password'}
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[#7D7470] cursor-pointer"
                    >
                      {showRegPw ? (
                        <EyeOff className="w-3.5 h-3.5" />
                      ) : (
                        <Eye className="w-3.5 h-3.5" />
                      )}
                    </button>
                  </div>
                </div>

                <div>
                  <label
                    htmlFor="reg-confirm-password"
                    className="block text-[10px] sm:text-[11px] font-semibold uppercase tracking-[0.05em] text-[#4A4340] mb-1"
                  >
                    CONFIRM
                  </label>
                  <input
                    id="reg-confirm-password"
                    type={showRegPw ? 'text' : 'password'}
                    value={regForm.confirmPassword}
                    onChange={(e) => {
                      clearFieldError('regConfirmPassword');
                      setRegForm((p) => ({
                        ...p,
                        confirmPassword: e.target.value,
                      }));
                    }}
                    placeholder="Re-enter"
                    className={inputClass(
                      fieldErrors.regConfirmPassword,
                      'px-3 py-2 text-xs sm:text-sm'
                    )}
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
            </form>
          )}

          {/* FORGOT PASSWORD STEP 1: EMAIL */}
          {mode === 'forgot-email' && (
            <form onSubmit={handleSendOtp} noValidate className="space-y-3.5">
              <div>
                <label
                  htmlFor="forgot-email"
                  className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-[0.06em] text-[#4A4340] mb-1.5"
                >
                  <Mail className="w-3.5 h-3.5 text-[#822940]" />
                  <span>REGISTERED RECOVERY EMAIL</span>
                </label>
                <input
                  id="forgot-email"
                  type="email"
                  value={recoveryEmail}
                  onChange={(e) => {
                    clearFieldError('forgotEmail');
                    setRecoveryEmail(e.target.value);
                  }}
                  placeholder="family.email@example.com"
                  className={inputClass(
                    fieldErrors.forgotEmail,
                    'px-3.5 py-2.5'
                  )}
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
            <form onSubmit={handleVerifyOtp} noValidate className="space-y-3.5">
              <div>
                <label
                  htmlFor="forgot-otp"
                  className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-[0.06em] text-[#4A4340] mb-1.5"
                >
                  <ShieldCheck className="w-3.5 h-3.5 text-[#822940]" />
                  <span>6-DIGIT OTP CODE</span>
                </label>
                <input
                  id="forgot-otp"
                  type="text"
                  inputMode="numeric"
                  maxLength={6}
                  value={otp}
                  onChange={(e) => {
                    clearFieldError('forgotOtp');
                    setOtp(e.target.value.replace(/\D/g, ''));
                  }}
                  placeholder="123456"
                  className={inputClass(
                    fieldErrors.forgotOtp,
                    'px-3.5 py-2.5 text-center text-lg font-bold tracking-[0.35em]'
                  )}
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
            <form onSubmit={handleResetPassword} noValidate className="space-y-3.5">
              <div>
                <label
                  htmlFor="reset-new-password"
                  className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-[0.06em] text-[#4A4340] mb-1.5"
                >
                  <KeyRound className="w-3.5 h-3.5 text-[#822940]" />
                  <span>NEW PASSWORD</span>
                </label>
                <div className="relative">
                  <input
                    id="reset-new-password"
                    type={showResetPw ? 'text' : 'password'}
                    value={resetPwForm.newPassword}
                    onChange={(e) => {
                      clearFieldError('resetPassword');
                      setResetPwForm((p) => ({
                        ...p,
                        newPassword: e.target.value,
                      }));
                    }}
                    placeholder="Minimum 8 characters"
                    className={inputClass(
                      fieldErrors.resetPassword,
                      'pl-3.5 pr-10 py-2.5'
                    )}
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
                  value={resetPwForm.confirmNewPassword}
                  onChange={(e) => {
                    clearFieldError('resetConfirm');
                    setResetPwForm((p) => ({
                      ...p,
                      confirmNewPassword: e.target.value,
                    }));
                  }}
                  placeholder="Re-enter new password"
                  className={inputClass(
                    fieldErrors.resetConfirm,
                    'px-3.5 py-2.5'
                  )}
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
