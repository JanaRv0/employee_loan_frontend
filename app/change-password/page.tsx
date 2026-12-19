'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { AppShell } from '@/components/app-shell';
import { FeedbackToast } from '@/components/feedback-toast';
import { apiRequest } from '@/lib/api';
import { AuthUser, getAuthUser, updateStoredUser } from '@/lib/auth';

export default function ChangePasswordPage() {
  const router = useRouter();
  const [user, setUser] = useState<AuthUser | null>(null);
  const [codeSent, setCodeSent] = useState(false);
  const [sendingCode, setSendingCode] = useState(false);
  const [cooldown, setCooldown] = useState(0);
  const [submitting, setSubmitting] = useState(false);
  const [code, setCode] = useState('');
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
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

  async function handleRequestCode() {
    setError('');
    setSuccess('');
    setSendingCode(true);
    try {
      const res = await apiRequest<{ message: string; emailSent?: boolean }>('/auth/change-password/request-code', {
        method: 'POST',
      });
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

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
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
          code: code.trim(),
          newPassword,
        }),
      });
      updateStoredUser({ mustChangePassword: false });
      setSuccess('Password updated successfully! Redirecting to dashboard...');
      window.setTimeout(() => {
        router.replace('/dashboard');
      }, 1000);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to update password.');
    } finally {
      setSubmitting(false);
    }
  }

  if (!user) return null;

  return (
    <AppShell>
      <FeedbackToast message={error} onClose={() => setError('')} />
      <FeedbackToast message={success} variant="success" onClose={() => setSuccess('')} />

      <div className="mb-4">
        <div className="text-uppercase text-secondary small fw-semibold">Account Security</div>
        <h1 className="page-title fw-bold mb-1">Change Password</h1>
        <p className="text-secondary mb-0">
          For security, changing your password requires a 6-digit verification code sent to <strong>{user.email}</strong>.
        </p>
      </div>

      {user.mustChangePassword && (
        <div className="alert alert-warning border-0 shadow-sm mb-4">
          <strong>First-Time Sign In:</strong> Please verify your email with a 6-digit code and set a new password to continue using the portal.
        </div>
      )}

      <div className="panel-card p-4" style={{ maxWidth: '580px' }}>
        <div className="mb-4 pb-3 border-bottom">
          <div className="fw-semibold mb-2">Step 1: Email Verification Code</div>
          <p className="text-secondary small mb-3">
            We will email a 6-digit code (valid for 10 minutes) to <strong>{user.email}</strong>.
          </p>
          <button
            type="button"
            className="btn btn-outline-dark"
            disabled={sendingCode || cooldown > 0}
            onClick={handleRequestCode}
          >
            {sendingCode
              ? 'Sending code...'
              : cooldown > 0
                ? `Resend code in ${cooldown}s`
                : codeSent
                  ? 'Resend 6-Digit Verification Code'
                  : 'Send 6-Digit Verification Code'}
          </button>
        </div>

        <form className="d-grid gap-3" onSubmit={handleSubmit}>
          <div className="fw-semibold">Step 2: Enter Code &amp; New Password</div>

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
            <label className="form-label">Current / Temporary Password</label>
            <input
              className="form-control"
              type="password"
              required
              autoComplete="current-password"
              value={currentPassword}
              onChange={(e) => setCurrentPassword(e.target.value)}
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

          <button className="btn btn-dark btn-lg mt-2" type="submit" disabled={submitting}>
            {submitting ? 'Updating Password...' : 'Verify & Update Password'}
          </button>
        </form>
      </div>
    </AppShell>
  );
}
