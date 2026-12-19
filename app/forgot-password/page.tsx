'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { FeedbackToast } from '@/components/feedback-toast';
import { OtpInput } from '@/components/otp-input';
import { apiRequest } from '@/lib/api';

type ForgotStep = 'email' | 'verify' | 'reset' | 'done';

function EyeIcon({ visible }: Readonly<{ visible: boolean }>) {
  return visible ? (
    <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94" />
      <path d="M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19" />
      <line x1="1" y1="1" x2="23" y2="23" />
    </svg>
  ) : (
    <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z" />
      <circle cx="12" cy="12" r="3" />
    </svg>
  );
}

export default function ForgotPasswordPage() {
  const router = useRouter();
  const [step, setStep] = useState<ForgotStep>('email');
  const [email, setEmail] = useState('');
  const [code, setCode] = useState('');
  const [codeError, setCodeError] = useState(false);
  const [inlineError, setInlineError] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showNewPassword, setShowNewPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [cooldown, setCooldown] = useState(0);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  useEffect(() => {
    if (cooldown <= 0) return;
    const timer = window.setTimeout(() => setCooldown((c) => c - 1), 1000);
    return () => window.clearTimeout(timer);
  }, [cooldown]);

  useEffect(() => {
    if (step !== 'done') return;
    const timer = window.setTimeout(() => {
      router.push('/login');
    }, 2500);
    return () => window.clearTimeout(timer);
  }, [step, router]);

  async function handleRequestCode(event?: React.FormEvent) {
    if (event) event.preventDefault();
    setError('');
    setSuccess('');
    setInlineError('');
    setCodeError(false);
    setLoading(true);
    try {
      const res = await apiRequest<{ message: string }>('/auth/forgot-password/request-code', {
        method: 'POST',
        body: JSON.stringify({ email: email.trim() }),
      });
      setCode('');
      setStep('verify');
      setCooldown(60);
      setSuccess(res.message);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to send verification code.');
    } finally {
      setLoading(false);
    }
  }

  async function handleVerifyCode(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError('');
    setInlineError('');
    setCodeError(false);

    if (!/^\d{6}$/.test(code)) {
      setCodeError(true);
      setInlineError('Please enter all 6 digits of your verification code.');
      return;
    }

    setLoading(true);
    try {
      await apiRequest<{ verified: boolean }>('/auth/forgot-password/verify-code', {
        method: 'POST',
        body: JSON.stringify({ email: email.trim(), code }),
      });
      setStep('reset');
      setSuccess('Code verified! Choose your new password.');
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Invalid or expired code. Please try again.';
      setCodeError(true);
      setInlineError(msg);
      setError(msg);
    } finally {
      setLoading(false);
    }
  }

  const hasMinLen = newPassword.length >= 8;
  const hasUpper = /[A-Z]/.test(newPassword);
  const hasNumOrSymbol = /[\d!@#$%^&*()_+\-=[\]{};':"\\|,.<>/?]/.test(newPassword);
  const matchesConfirm = confirmPassword.length > 0 && newPassword === confirmPassword;

  async function handleResetPassword(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError('');
    setSuccess('');

    if (!hasMinLen) {
      setError('New password must be at least 8 characters long.');
      return;
    }
    if (newPassword !== confirmPassword) {
      setError('New password and confirmation do not match.');
      return;
    }

    setLoading(true);
    try {
      await apiRequest<{ message: string }>('/auth/forgot-password/reset', {
        method: 'POST',
        body: JSON.stringify({
          email: email.trim(),
          code,
          newPassword,
        }),
      });
      setStep('done');
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Failed to reset password.';
      setError(msg);
      if (msg.toLowerCase().includes('verification code')) {
        setStep('verify');
        setCodeError(true);
        setInlineError(msg);
      }
    } finally {
      setLoading(false);
    }
  }

  const stepOrder: Record<ForgotStep, number> = { email: 0, verify: 1, reset: 2, done: 3 };
  const currentIdx = stepOrder[step];

  return (
    <div className="auth-wrap">
      <FeedbackToast message={error} onClose={() => setError('')} />
      <FeedbackToast message={success} variant="success" onClose={() => setSuccess('')} />

      <div className="auth-panel p-4 p-sm-5 fade-in">
        <div className="text-center mb-3">
          <div className="brand-mark brand-mark-xl mx-auto mb-3">
            <img
              src="/assets/university-employees-union-jaffna.jpeg"
              className="brand-logo"
              alt="University Employees Union – Jaffna logo"
              onError={(e) => {
                (e.target as HTMLImageElement).style.display = 'none';
              }}
            />
          </div>
          <div className="text-uppercase fw-bold small" style={{ color: '#a15c2a', letterSpacing: '0.09em', fontSize: '0.72rem' }}>
            University Employees Union – Jaffna
          </div>
          <h1 className="fw-bold page-title mt-1 mb-1" style={{ fontSize: '1.5rem' }}>
            {step === 'email' && 'Reset Password'}
            {step === 'verify' && 'Verify Email Code'}
            {step === 'reset' && 'Set New Password'}
            {step === 'done' && 'Password Reset'}
          </h1>
        </div>

        {/* Compact step dots */}
        <div className="d-flex justify-content-center align-items-center gap-2 mb-4">
          {[0, 1, 2].map((idx) => (
            <div
              key={idx}
              style={{
                width: idx === currentIdx ? '24px' : '8px',
                height: '8px',
                borderRadius: '99px',
                background: idx < currentIdx || step === 'done' ? '#2f7d4f' : idx === currentIdx ? '#a15c2a' : '#e7dfd8',
                transition: 'all 180ms ease',
              }}
            />
          ))}
        </div>

        {step === 'email' && (
          <form className="d-grid gap-3" onSubmit={handleRequestCode}>
            <p className="text-secondary small text-center mb-1">
              Enter your account email and we&apos;ll send you a 6-digit verification code.
            </p>
            <div>
              <label className="form-label">Work Email</label>
              <input
                className="form-control"
                placeholder="name@university.local"
                required
                autoComplete="email"
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
              />
            </div>
            <button className="btn btn-dark btn-lg mt-1" disabled={loading} type="submit">
              {loading ? 'Sending Code...' : 'Send Verification Code'}
            </button>
          </form>
        )}

        {step === 'verify' && (
          <form className="text-center" onSubmit={handleVerifyCode}>
            <p className="text-secondary small mb-4">
              If an active account exists for <strong className="text-dark">{email}</strong>, we sent a 6-digit code. Enter it below to continue.
            </p>
            <div className="mb-3">
              <OtpInput
                value={code}
                onChange={(next) => {
                  setCode(next);
                  setCodeError(false);
                  setInlineError('');
                }}
                disabled={loading}
                hasError={codeError}
                autoFocus
              />
            </div>
            {inlineError ? (
              <div className="small fw-medium mb-3" style={{ color: '#b83b32' }} role="alert">
                {inlineError}
              </div>
            ) : null}
            <button className="btn btn-dark btn-lg w-100 mb-3" disabled={loading || code.length !== 6} type="submit">
              {loading ? 'Verifying...' : 'Verify Code & Continue'}
            </button>
            <div className="d-flex justify-content-between align-items-center small">
              <button
                type="button"
                className="btn btn-link btn-sm p-0 text-secondary text-decoration-none"
                onClick={() => setStep('email')}
              >
                Change email
              </button>
              <button
                type="button"
                className="btn btn-link btn-sm p-0 fw-semibold text-decoration-none"
                style={{ color: cooldown > 0 ? '#786860' : '#a15c2a' }}
                disabled={loading || cooldown > 0}
                onClick={() => handleRequestCode()}
              >
                {cooldown > 0 ? `Resend in ${cooldown}s` : 'Resend Code'}
              </button>
            </div>
          </form>
        )}

        {step === 'reset' && (
          <form className="d-grid gap-3 fade-in" onSubmit={handleResetPassword}>
            <div className="text-center">
              <span
                className="badge rounded-pill px-3 py-2 d-inline-flex align-items-center gap-1"
                style={{ background: '#edf7f1', color: '#2f7d4f', fontWeight: 700, fontSize: '0.75rem' }}
              >
                <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">
                  <polyline points="20 6 9 17 4 12" />
                </svg>
                Code Verified
              </span>
            </div>
            <div>
              <label className="form-label">New Password</label>
              <div className="input-group">
                <input
                  className="form-control"
                  type={showNewPassword ? 'text' : 'password'}
                  required
                  minLength={8}
                  autoComplete="new-password"
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                />
                <button
                  type="button"
                  className="btn btn-outline-secondary"
                  aria-label={showNewPassword ? 'Hide new password' : 'Show new password'}
                  onClick={() => setShowNewPassword((v) => !v)}
                >
                  <EyeIcon visible={showNewPassword} />
                </button>
              </div>
            </div>
            <div>
              <label className="form-label">Confirm New Password</label>
              <div className="input-group">
                <input
                  className="form-control"
                  type={showConfirmPassword ? 'text' : 'password'}
                  required
                  minLength={8}
                  autoComplete="new-password"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                />
                <button
                  type="button"
                  className="btn btn-outline-secondary"
                  aria-label={showConfirmPassword ? 'Hide confirmation password' : 'Show confirmation password'}
                  onClick={() => setShowConfirmPassword((v) => !v)}
                >
                  <EyeIcon visible={showConfirmPassword} />
                </button>
              </div>
            </div>
            <div className="rounded-3 p-3" style={{ background: '#faf7f4', border: '1px solid #e7dfd8' }}>
              <div className="d-grid gap-1 small">
                {[
                  { ok: hasMinLen, text: 'At least 8 characters' },
                  { ok: hasUpper, text: 'At least one uppercase letter (recommended)' },
                  { ok: hasNumOrSymbol, text: 'At least one number or symbol (recommended)' },
                  { ok: matchesConfirm, text: 'Passwords match' },
                ].map((rule) => (
                  <div key={rule.text} className="d-flex align-items-center gap-2" style={{ color: rule.ok ? '#2f7d4f' : '#786860' }}>
                    <span style={{ fontWeight: 700 }}>{rule.ok ? '✓' : '○'}</span>
                    <span>{rule.text}</span>
                  </div>
                ))}
              </div>
            </div>
            <button
              className="btn btn-dark btn-lg mt-1"
              disabled={loading || !hasMinLen || !matchesConfirm}
              type="submit"
            >
              {loading ? 'Resetting Password...' : 'Reset Password'}
            </button>
          </form>
        )}

        {step === 'done' && (
          <div className="text-center py-2 fade-in">
            <div
              className="rounded-circle d-inline-flex align-items-center justify-content-center mb-3"
              style={{ width: '60px', height: '60px', background: '#edf7f1', color: '#2f7d4f' }}
            >
              <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                <polyline points="20 6 9 17 4 12" />
              </svg>
            </div>
            <p className="text-secondary small mb-4">
              Your password has been reset. Redirecting you to sign in...
            </p>
            <Link href="/login" className="btn btn-dark px-4">
              Sign In Now
            </Link>
          </div>
        )}

        {step !== 'done' && (
          <div className="text-center mt-4">
            <Link href="/login" className="small fw-semibold" style={{ color: '#a15c2a' }}>
              Back to Sign In
            </Link>
          </div>
        )}
      </div>
    </div>
  );
}
