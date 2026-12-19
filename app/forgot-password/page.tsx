'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { FeedbackToast } from '@/components/feedback-toast';
import { apiRequest } from '@/lib/api';

export default function ForgotPasswordPage() {
  const router = useRouter();
  const [step, setStep] = useState<'request' | 'reset'>('request');
  const [email, setEmail] = useState('');
  const [code, setCode] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [cooldown, setCooldown] = useState(0);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  useEffect(() => {
    if (cooldown <= 0) return;
    const timer = window.setTimeout(() => setCooldown((c) => c - 1), 1000);
    return () => window.clearTimeout(timer);
  }, [cooldown]);

  async function handleRequestCode(event?: React.FormEvent) {
    if (event) event.preventDefault();
    setError('');
    setSuccess('');
    setLoading(true);
    try {
      const res = await apiRequest<{ message: string }>('/auth/forgot-password/request-code', {
        method: 'POST',
        body: JSON.stringify({ email: email.trim() }),
      });
      setStep('reset');
      setCooldown(60);
      setSuccess(res.message);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to send verification code.');
    } finally {
      setLoading(false);
    }
  }

  async function handleResetPassword(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError('');
    setSuccess('');

    if (!/^\d{6}$/.test(code.trim())) {
      setError('Please enter the 6-digit verification code sent to your email.');
      return;
    }
    if (newPassword.length < 8) {
      setError('New password must be at least 8 characters long.');
      return;
    }
    if (newPassword !== confirmPassword) {
      setError('New password and confirmation do not match.');
      return;
    }

    setLoading(true);
    try {
      const res = await apiRequest<{ message: string }>('/auth/forgot-password/reset', {
        method: 'POST',
        body: JSON.stringify({
          email: email.trim(),
          code: code.trim(),
          newPassword,
        }),
      });
      setSuccess(res.message);
      window.setTimeout(() => {
        router.push('/login');
      }, 1500);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to reset password.');
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="auth-wrap">
      <FeedbackToast message={error} onClose={() => setError('')} />
      <FeedbackToast message={success} variant="success" onClose={() => setSuccess('')} />

      <div className="auth-panel p-4 p-sm-5 fade-in">
        <div className="text-center mb-4">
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
          <h1 className="fw-bold page-title mt-1 mb-2" style={{ fontSize: '1.55rem' }}>
            Reset Password
          </h1>
          <p className="text-secondary small mb-0">
            {step === 'request'
              ? 'Enter your account email to receive a 6-digit verification code.'
              : `Enter the 6-digit code sent to ${email} and choose a new password.`}
          </p>
        </div>

        {step === 'request' ? (
          <form className="d-grid gap-3" onSubmit={handleRequestCode}>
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
        ) : (
          <form className="d-grid gap-3" onSubmit={handleResetPassword}>
            <div>
              <label className="form-label">6-Digit Verification Code</label>
              <input
                className="form-control"
                placeholder="123456"
                inputMode="numeric"
                maxLength={6}
                required
                value={code}
                onChange={(e) => setCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
              />
            </div>
            <div>
              <label className="form-label">New Password (min 8 chars)</label>
              <input
                className="form-control"
                type="password"
                required
                minLength={8}
                autoComplete="new-password"
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
              />
            </div>
            <div>
              <label className="form-label">Confirm New Password</label>
              <input
                className="form-control"
                type="password"
                required
                minLength={8}
                autoComplete="new-password"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
              />
            </div>
            <button className="btn btn-dark btn-lg mt-1" disabled={loading} type="submit">
              {loading ? 'Resetting Password...' : 'Verify Code & Reset Password'}
            </button>
            <button
              type="button"
              className="btn btn-outline-secondary btn-sm"
              disabled={loading || cooldown > 0}
              onClick={() => handleRequestCode()}
            >
              {cooldown > 0 ? `Resend code in ${cooldown}s` : 'Resend verification code'}
            </button>
          </form>
        )}

        <div className="text-center mt-4">
          <Link href="/login" className="small fw-semibold" style={{ color: '#a15c2a' }}>
            Back to Sign In
          </Link>
        </div>
      </div>
    </div>
  );
}
