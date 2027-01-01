import { useState } from 'react';
import { AudioLines, Eye, EyeOff, KeyRound, Lock, Mail, ShieldCheck } from 'lucide-react';
import { ALLOWED_EMAIL, isAllowedEmail, supabase } from '../lib/supabase';

interface AuthGateProps {
  blockedNotice?: string;
  recoveryMode?: boolean;
  onRecoveryComplete?: () => void;
}

type AuthTab = 'password' | 'otp';

export function AuthGate({
  blockedNotice,
  recoveryMode = false,
  onRecoveryComplete,
}: AuthGateProps) {
  const [authTab, setAuthTab] = useState<AuthTab>('password');
  const [isSignUp, setIsSignUp] = useState(false);
  const [email, setEmail] = useState(ALLOWED_EMAIL);
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [newPassword, setNewPassword] = useState('');
  const [otpCode, setOtpCode] = useState('');
  const [otpSent, setOtpSent] = useState(false);
  const [busy, setBusy] = useState(false);
  const [errorMsg, setErrorMsg] = useState(blockedNotice ?? '');
  const [infoMsg, setInfoMsg] = useState('');

  const redirectTo =
    typeof window !== 'undefined'
      ? `${window.location.origin}${window.location.pathname}`
      : undefined;

  const validateAllowedEmail = (): string | null => {
    const clean = email.trim().toLowerCase();
    if (!isAllowedEmail(clean)) {
      setErrorMsg(
        `Access denied. This private SpeakFlow space is locked to ${ALLOWED_EMAIL}.`,
      );
      return null;
    }
    return clean;
  };

  const handlePasswordSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    setInfoMsg('');
    const cleanEmail = validateAllowedEmail();
    if (!cleanEmail) return;
    if (password.length < 8) {
      setErrorMsg('Please use a password with at least 8 characters.');
      return;
    }

    setBusy(true);
    try {
      if (isSignUp) {
        const { data, error } = await supabase.auth.signUp({
          email: cleanEmail,
          password,
          options: { emailRedirectTo: redirectTo },
        });
        if (error) {
          setErrorMsg(error.message);
        } else if (!data.session) {
          setInfoMsg(
            `Confirmation link sent to ${cleanEmail}. Open Gmail to confirm your email, then sign in here with your password.`,
          );
          setIsSignUp(false);
        }
      } else {
        const { error } = await supabase.auth.signInWithPassword({
          email: cleanEmail,
          password,
        });
        if (error) {
          if (/invalid login credentials/i.test(error.message)) {
            setErrorMsg(
              'Incorrect password. Try again or tap "Forgot password?" below to reset it via email.',
            );
          } else {
            setErrorMsg(error.message);
          }
        }
      }
    } finally {
      setBusy(false);
    }
  };

  const handleForgotPassword = async () => {
    setErrorMsg('');
    setInfoMsg('');
    const cleanEmail = validateAllowedEmail();
    if (!cleanEmail) return;

    setBusy(true);
    try {
      const { error } = await supabase.auth.resetPasswordForEmail(cleanEmail, {
        redirectTo,
      });
      if (error) {
        setErrorMsg(error.message);
      } else {
        setInfoMsg(
          `Password reset link sent to ${cleanEmail}. Tap it in Gmail to choose a new password.`,
        );
      }
    } finally {
      setBusy(false);
    }
  };

  const handleSetNewPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    if (newPassword.length < 8) {
      setErrorMsg('Please choose a new password with at least 8 characters.');
      return;
    }
    setBusy(true);
    try {
      const { error } = await supabase.auth.updateUser({ password: newPassword });
      if (error) {
        setErrorMsg(error.message);
      } else {
        onRecoveryComplete?.();
      }
    } finally {
      setBusy(false);
    }
  };

  const handleSendOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    setInfoMsg('');
    const cleanEmail = validateAllowedEmail();
    if (!cleanEmail) return;

    setBusy(true);
    try {
      const { error } = await supabase.auth.signInWithOtp({
        email: cleanEmail,
        options: {
          shouldCreateUser: true,
          emailRedirectTo: redirectTo,
        },
      });
      if (error) {
        setErrorMsg(error.message);
      } else {
        setOtpSent(true);
        setInfoMsg(
          `Sign-in email sent to ${cleanEmail}. Enter the 6-digit code below or tap the link in your inbox.`,
        );
      }
    } finally {
      setBusy(false);
    }
  };

  const handleVerifyOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    const cleanEmail = validateAllowedEmail();
    if (!cleanEmail) return;
    if (otpCode.trim().length < 6) {
      setErrorMsg('Please enter the 6-digit code from your email.');
      return;
    }

    setBusy(true);
    try {
      const { error } = await supabase.auth.verifyOtp({
        email: cleanEmail,
        token: otpCode.trim(),
        type: 'email',
      });
      if (error) {
        setErrorMsg(error.message);
      }
    } finally {
      setBusy(false);
    }
  };

  if (recoveryMode) {
    return (
      <div className="auth-stage">
        <div className="auth-card">
          <div className="auth-header">
            <div className="brand-badge" style={{ width: 44, height: 44, borderRadius: 14 }}>
              <AudioLines size={22} />
            </div>
            <h1 className="auth-title">Set New Password</h1>
            <p className="auth-sub">Choose a new password for {ALLOWED_EMAIL}.</p>
          </div>

          {errorMsg && (
            <div className="error-banner" role="alert">
              <span>{errorMsg}</span>
            </div>
          )}

          <form className="auth-form" onSubmit={handleSetNewPassword}>
            <div>
              <label htmlFor="auth-new-password" className="setting-label" style={{ display: 'block', marginBottom: 6 }}>
                New Password (min 8 characters)
              </label>
              <input
                id="auth-new-password"
                type="password"
                className="text-input"
                style={{ width: '100%' }}
                placeholder="Enter a new password"
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                autoComplete="new-password"
                required
              />
            </div>
            <button
              id="btn-save-new-password"
              type="submit"
              className="pill-btn primary"
              style={{ width: '100%', padding: '12px 16px' }}
              disabled={busy}
            >
              <Lock size={15} />
              {busy ? 'Saving…' : 'Save New Password'}
            </button>
          </form>
        </div>
      </div>
    );
  }

  return (
    <div className="auth-stage">
      <div className="auth-card">
        <div className="auth-header">
          <div className="brand-badge" style={{ width: 44, height: 44, borderRadius: 14 }}>
            <AudioLines size={22} />
          </div>
          <h1 className="auth-title">SpeakFlow</h1>
          <p className="auth-sub">
            Sign in to access your private English practice history and phrasebook.
          </p>
        </div>

        <div className="auth-owner-pill">
          <ShieldCheck size={14} />
          <span>Private account · {ALLOWED_EMAIL}</span>
        </div>

        <div className="segmented" style={{ width: '100%', justifyContent: 'center' }}>
          <button
            id="auth-tab-password"
            type="button"
            className={`seg-btn ${authTab === 'password' ? 'active' : ''}`}
            style={{ flex: 1, justifyContent: 'center' }}
            onClick={() => {
              setAuthTab('password');
              setErrorMsg('');
              setInfoMsg('');
            }}
          >
            <KeyRound size={14} />
            Password
          </button>
          <button
            id="auth-tab-otp"
            type="button"
            className={`seg-btn ${authTab === 'otp' ? 'active' : ''}`}
            style={{ flex: 1, justifyContent: 'center' }}
            onClick={() => {
              setAuthTab('otp');
              setErrorMsg('');
              setInfoMsg('');
            }}
          >
            <Mail size={14} />
            Email Link / Code
          </button>
        </div>

        {errorMsg && (
          <div className="error-banner" role="alert">
            <span>{errorMsg}</span>
          </div>
        )}

        {infoMsg && (
          <div className="success-banner" role="status">
            {infoMsg}
          </div>
        )}

        {authTab === 'password' ? (
          <form className="auth-form" onSubmit={handlePasswordSubmit}>
            <div>
              <label htmlFor="auth-email" className="setting-label" style={{ display: 'block', marginBottom: 6 }}>
                Account Email
              </label>
              <input
                id="auth-email"
                type="email"
                className="text-input"
                style={{ width: '100%' }}
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                autoComplete="email"
                required
              />
            </div>

            <div>
              <label htmlFor="auth-password" className="setting-label" style={{ display: 'block', marginBottom: 6 }}>
                {isSignUp ? 'Choose a Password (min 8 characters)' : 'Password'}
              </label>
              <div style={{ display: 'flex', gap: 8 }}>
                <input
                  id="auth-password"
                  type={showPassword ? 'text' : 'password'}
                  className="text-input"
                  placeholder={isSignUp ? 'Create your SpeakFlow password' : 'Enter your password'}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  autoComplete={isSignUp ? 'new-password' : 'current-password'}
                  required
                />
                <button
                  type="button"
                  className="icon-btn"
                  onClick={() => setShowPassword((s) => !s)}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                >
                  {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                </button>
              </div>
            </div>

            <button
              id="btn-auth-submit"
              type="submit"
              className="pill-btn primary"
              style={{ width: '100%', padding: '12px 16px' }}
              disabled={busy}
            >
              <Lock size={15} />
              {busy
                ? 'Please wait…'
                : isSignUp
                  ? 'Create Private Account'
                  : 'Sign In'}
            </button>

            {!isSignUp && (
              <button
                id="btn-forgot-password"
                type="button"
                className="auth-link-btn"
                disabled={busy}
                onClick={handleForgotPassword}
              >
                Forgot password? Reset via email
              </button>
            )}

            <button
              id="btn-toggle-signup"
              type="button"
              className="auth-link-btn"
              onClick={() => {
                setIsSignUp((prev) => !prev);
                setErrorMsg('');
                setInfoMsg('');
              }}
            >
              {isSignUp
                ? 'Already set a password? Sign in instead'
                : 'First time here? Set a password for your email'}
            </button>
          </form>
        ) : !otpSent ? (
          <form className="auth-form" onSubmit={handleSendOtp}>
            <div>
              <label htmlFor="auth-otp-email" className="setting-label" style={{ display: 'block', marginBottom: 6 }}>
                Account Email
              </label>
              <input
                id="auth-otp-email"
                type="email"
                className="text-input"
                style={{ width: '100%' }}
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                autoComplete="email"
                required
              />
            </div>
            <button
              id="btn-send-otp"
              type="submit"
              className="pill-btn primary"
              style={{ width: '100%', padding: '12px 16px' }}
              disabled={busy}
            >
              <Mail size={15} />
              {busy ? 'Sending…' : 'Send Sign-In Email'}
            </button>
          </form>
        ) : (
          <form className="auth-form" onSubmit={handleVerifyOtp}>
            <div>
              <label htmlFor="auth-otp-code" className="setting-label" style={{ display: 'block', marginBottom: 6 }}>
                6-Digit Code from Email
              </label>
              <input
                id="auth-otp-code"
                type="text"
                inputMode="numeric"
                autoComplete="one-time-code"
                className="text-input"
                style={{ width: '100%', letterSpacing: '0.18em', fontWeight: 700, textAlign: 'center' }}
                placeholder="123456"
                value={otpCode}
                onChange={(e) => setOtpCode(e.target.value)}
                maxLength={8}
              />
            </div>
            <button
              id="btn-verify-otp"
              type="submit"
              className="pill-btn primary"
              style={{ width: '100%', padding: '12px 16px' }}
              disabled={busy}
            >
              {busy ? 'Verifying…' : 'Verify & Sign In'}
            </button>
            <button
              type="button"
              className="auth-link-btn"
              onClick={() => {
                setOtpSent(false);
                setOtpCode('');
                setInfoMsg('');
              }}
            >
              Send a new email
            </button>
          </form>
        )}
      </div>
    </div>
  );
}
