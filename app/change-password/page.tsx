'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { AppShell } from '@/components/app-shell';
import { FeedbackToast } from '@/components/feedback-toast';
import { OtpInput } from '@/components/otp-input';
import { apiRequest } from '@/lib/api';
import { AuthUser, getAuthUser, updateStoredUser } from '@/lib/auth';

type WizardStep = 'verify' | 'password' | 'done';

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

function StepTracker({ step }: Readonly<{ step: WizardStep }>) {
  const items = [
    { key: 'verify', label: '1. Verify Email' },
    { key: 'password', label: '2. New Password' },
    { key: 'done', label: '3. Done' },
  ] as const;

  const order: Record<WizardStep, number> = { verify: 0, password: 1, done: 2 };
  const activeIdx = order[step];

  return (
    <div className="d-flex align-items-center justify-content-between gap-2 mb-4 pb-3 border-bottom">
      {items.map((item, idx) => {
        const isCompleted = idx < activeIdx || step === 'done';
        const isCurrent = idx === activeIdx && step !== 'done';
        return (
          <div key={item.key} className={`d-flex align-items-center gap-2 ${idx < items.length - 1 ? 'flex-grow-1' : 'flex-grow-0'}`}>
            <span
              className="rounded-circle d-inline-flex align-items-center justify-content-center fw-bold flex-shrink-0"
              style={{
                width: '26px',
                height: '26px',
                fontSize: '0.75rem',
                background: isCompleted ? '#2f7d4f' : isCurrent ? '#a15c2a' : '#efe9e2',
                color: isCompleted || isCurrent ? '#ffffff' : '#786860',
              }}
            >
              {isCompleted ? (
                <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">
                  <polyline points="20 6 9 17 4 12" />
                </svg>
              ) : (
                idx + 1
              )}
            </span>
            <span
              className="small fw-semibold d-none d-sm-inline"
              style={{ color: isCompleted ? '#2f7d4f' : isCurrent ? '#231712' : '#786860' }}
            >
              {item.label.replace(/^\d+\.\s*/, '')}
            </span>
            {idx < items.length - 1 && (
              <div
                className="flex-grow-1"
                style={{
                  height: '2px',
                  background: idx < activeIdx ? '#2f7d4f' : '#e7dfd8',
                  borderRadius: '2px',
                }}
              />
            )}
          </div>
        );
      })}
    </div>
  );
}

export default function ChangePasswordPage() {
  const router = useRouter();
  const [user, setUser] = useState<AuthUser | null>(null);
  const [step, setStep] = useState<WizardStep>('verify');
  const [codeSent, setCodeSent] = useState(false);
  const [sendingCode, setSendingCode] = useState(false);
  const [verifyingCode, setVerifyingCode] = useState(false);
  const [cooldown, setCooldown] = useState(0);
  const [submitting, setSubmitting] = useState(false);

  const [code, setCode] = useState('');
  const [codeError, setCodeError] = useState(false);
  const [inlineError, setInlineError] = useState('');

  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showCurrentPassword, setShowCurrentPassword] = useState(false);
  const [showNewPassword, setShowNewPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);

  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  useEffect(() => {
    const authUser = getAuthUser();
    if (!authUser) {
      router.replace('/login');
      return;
    }
    setUser(authUser);
  }, [router]);

  useEffect(() => {
    if (cooldown <= 0) return;
    const timer = window.setTimeout(() => setCooldown((c) => c - 1), 1000);
    return () => window.clearTimeout(timer);
  }, [cooldown]);

  useEffect(() => {
    if (step !== 'done') return;
    const timer = window.setTimeout(() => {
      router.replace('/dashboard');
    }, 2500);
    return () => window.clearTimeout(timer);
  }, [step, router]);

  async function handleRequestCode() {
    setError('');
    setSuccess('');
    setInlineError('');
    setCodeError(false);
    setSendingCode(true);
    try {
      const res = await apiRequest<{ message: string; emailSent?: boolean }>('/auth/change-password/request-code', {
        method: 'POST',
      });
      setCode('');
      setCodeSent(true);
      setCooldown(60);
      setSuccess(
        res.emailSent === false
          ? 'Verification code generated (Gmail is not configured yet — check backend server console).'
          : res.message,
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to send verification code.');
    } finally {
      setSendingCode(false);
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

    setVerifyingCode(true);
    try {
      await apiRequest<{ verified: boolean }>('/auth/change-password/verify-code', {
        method: 'POST',
        body: JSON.stringify({ code }),
      });
      setStep('password');
      setSuccess('Email verified! You can now set your new password.');
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Invalid or expired code. Please try again.';
      setCodeError(true);
      setInlineError(msg);
      setError(msg);
    } finally {
      setVerifyingCode(false);
    }
  }

  const hasMinLen = newPassword.length >= 8;
  const hasUpper = /[A-Z]/.test(newPassword);
  const hasNumOrSymbol = /[\d!@#$%^&*()_+\-=[\]{};':"\\|,.<>/?]/.test(newPassword);
  const matchesConfirm = confirmPassword.length > 0 && newPassword === confirmPassword;

  async function handleUpdatePassword(event: React.FormEvent<HTMLFormElement>) {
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
    if (newPassword === currentPassword) {
      setError('New password must be different from your current password.');
      return;
    }

    setSubmitting(true);
    try {
      await apiRequest<{ message: string }>('/auth/change-password/confirm', {
        method: 'POST',
        body: JSON.stringify({
          currentPassword,
          code,
          newPassword,
        }),
      });
      updateStoredUser({ mustChangePassword: false });
      setUser((prev) => (prev ? { ...prev, mustChangePassword: false } : prev));
      setStep('done');
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Failed to update password.';
      setError(msg);
      if (msg.toLowerCase().includes('verification code')) {
        setStep('verify');
        setCodeError(true);
        setInlineError(msg);
      }
    } finally {
      setSubmitting(false);
    }
  }

  if (!user) return null;

  return (
    <AppShell>
      <FeedbackToast message={error} onClose={() => setError('')} />
      <FeedbackToast message={success} variant="success" onClose={() => setSuccess('')} />

      <div className="mx-auto py-2 py-lg-4" style={{ maxWidth: '540px' }}>
        <div className="text-center mb-4">
          <div className="text-uppercase text-secondary small fw-semibold">Account Security</div>
          <h1 className="page-title fw-bold mb-1">Change Password</h1>
        </div>

        {user.mustChangePassword && step !== 'done' && (
          <div className="alert alert-warning border-0 shadow-sm mb-4">
            <strong>First-Time Sign In:</strong> Verify your email with a 6-digit code and set a new password to continue.
          </div>
        )}

        <div className="panel-card p-4 p-sm-5 fade-in">
        <StepTracker step={step} />

        {step === 'verify' && (
          <div className="text-center">
            <div
              className="rounded-circle d-inline-flex align-items-center justify-content-center mb-3"
              style={{ width: '56px', height: '56px', background: '#fdf3eb', color: '#a15c2a' }}
            >
              <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <rect x="2" y="4" width="20" height="16" rx="2" />
                <path d="m22 7-8.97 5.7a1.94 1.94 0 0 1-2.06 0L2 7" />
              </svg>
            </div>

            {!codeSent ? (
              <>
                <h2 className="h5 fw-bold mb-2">Verify your email first</h2>
                <p className="text-secondary small mb-4">
                  Before changing your password, we&apos;ll send a 6-digit verification code (valid for 10 minutes) to{' '}
                  <strong className="text-dark">{user.email}</strong>.
                </p>
                <button
                  type="button"
                  className="btn btn-dark btn-lg w-100"
                  disabled={sendingCode}
                  onClick={handleRequestCode}
                >
                  {sendingCode ? 'Sending Code...' : 'Send Verification Code'}
                </button>
              </>
            ) : (
              <form onSubmit={handleVerifyCode}>
                <h2 className="h5 fw-bold mb-2">Enter verification code</h2>
                <p className="text-secondary small mb-4">
                  We sent a 6-digit code to <strong className="text-dark">{user.email}</strong>. Enter it below to unlock password settings.
                </p>

                <div className="mb-3">
                  <OtpInput
                    value={code}
                    onChange={(next) => {
                      setCode(next);
                      setCodeError(false);
                      setInlineError('');
                    }}
                    disabled={verifyingCode}
                    hasError={codeError}
                    autoFocus
                  />
                </div>

                {inlineError ? (
                  <div className="small fw-medium mb-3" style={{ color: '#b83b32' }} role="alert">
                    {inlineError}
                  </div>
                ) : null}

                <button
                  type="submit"
                  className="btn btn-dark btn-lg w-100 mb-3"
                  disabled={verifyingCode || code.length !== 6}
                >
                  {verifyingCode ? 'Verifying...' : 'Verify Code & Continue'}
                </button>

                <div className="small text-secondary">
                  Didn&apos;t receive the code?{' '}
                  <button
                    type="button"
                    className="btn btn-link btn-sm p-0 fw-semibold align-baseline"
                    style={{ color: cooldown > 0 ? '#786860' : '#a15c2a', textDecoration: 'none' }}
                    disabled={sendingCode || cooldown > 0}
                    onClick={handleRequestCode}
                  >
                    {sendingCode
                      ? 'Sending...'
                      : cooldown > 0
                        ? `Resend in ${cooldown}s`
                        : 'Resend Code'}
                  </button>
                </div>
              </form>
            )}
          </div>
        )}

        {step === 'password' && (
          <form className="d-grid gap-3 fade-in" onSubmit={handleUpdatePassword}>
            <div className="d-flex align-items-center justify-content-between mb-1">
              <span
                className="badge rounded-pill px-3 py-2 d-inline-flex align-items-center gap-1"
                style={{ background: '#edf7f1', color: '#2f7d4f', fontWeight: 700, fontSize: '0.75rem' }}
              >
                <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">
                  <polyline points="20 6 9 17 4 12" />
                </svg>
                Email Verified
              </span>
              <button
                type="button"
                className="btn btn-link btn-sm p-0 text-secondary text-decoration-none"
                onClick={() => setStep('verify')}
              >
                Back
              </button>
            </div>

            <div>
              <h2 className="h5 fw-bold mb-1">Create a new password</h2>
              <p className="text-secondary small mb-0">
                Enter your current password and choose a strong new password.
              </p>
            </div>

            <div>
              <label className="form-label">Current / Temporary Password</label>
              <div className="input-group">
                <input
                  className="form-control"
                  type={showCurrentPassword ? 'text' : 'password'}
                  required
                  autoComplete="current-password"
                  value={currentPassword}
                  onChange={(e) => setCurrentPassword(e.target.value)}
                />
                <button
                  type="button"
                  className="btn btn-outline-secondary"
                  aria-label={showCurrentPassword ? 'Hide current password' : 'Show current password'}
                  onClick={() => setShowCurrentPassword((v) => !v)}
                >
                  <EyeIcon visible={showCurrentPassword} />
                </button>
              </div>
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
              <div className="small fw-semibold mb-2" style={{ color: '#4a372c' }}>Password checklist</div>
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
              type="submit"
              disabled={submitting || !hasMinLen || !matchesConfirm}
            >
              {submitting ? 'Updating Password...' : 'Update Password'}
            </button>
          </form>
        )}

        {step === 'done' && (
          <div className="text-center py-3 fade-in">
            <div
              className="rounded-circle d-inline-flex align-items-center justify-content-center mb-3"
              style={{ width: '64px', height: '64px', background: '#edf7f1', color: '#2f7d4f' }}
            >
              <svg width="30" height="30" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                <polyline points="20 6 9 17 4 12" />
              </svg>
            </div>
            <h2 className="h5 fw-bold mb-2">Password updated successfully!</h2>
            <p className="text-secondary small mb-4">
              Your account is now secured with your new password. Redirecting you to the dashboard...
            </p>
            <button
              type="button"
              className="btn btn-dark px-4"
              onClick={() => router.replace('/dashboard')}
            >
              Continue to Dashboard
            </button>
          </div>
        )}
        </div>
      </div>
    </AppShell>
  );
}
