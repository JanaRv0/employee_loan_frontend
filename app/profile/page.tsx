'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { AppShell } from '@/components/app-shell';
import { FeedbackToast } from '@/components/feedback-toast';
import { OtpInput } from '@/components/otp-input';
import { apiRequest } from '@/lib/api';
import { AuthUser, getAuthUser, updateStoredUser } from '@/lib/auth';

export default function EditProfilePage() {
  const router = useRouter();
  const [user, setUser] = useState<AuthUser | null>(null);
  const [fullName, setFullName] = useState('');
  const [savingName, setSavingName] = useState(false);

  // Verified email change state
  const [newEmail, setNewEmail] = useState('');
  const [emailCodeSent, setEmailCodeSent] = useState(false);
  const [emailCode, setEmailCode] = useState('');
  const [emailCodeError, setEmailCodeError] = useState(false);
  const [emailInlineError, setEmailInlineError] = useState('');
  const [sendingEmailCode, setSendingEmailCode] = useState(false);
  const [verifyingEmail, setVerifyingEmail] = useState(false);
  const [cooldown, setCooldown] = useState(0);

  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  useEffect(() => {
    const authUser = getAuthUser();
    if (!authUser) {
      router.replace('/login');
      return;
    }
    setUser(authUser);
    setFullName(authUser.fullName);
  }, [router]);

  useEffect(() => {
    if (cooldown <= 0) return;
    const timer = window.setTimeout(() => setCooldown((c) => c - 1), 1000);
    return () => window.clearTimeout(timer);
  }, [cooldown]);

  async function handleSaveName(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError('');
    setSuccess('');

    if (fullName.trim().length < 2) {
      setError('Full name must be at least 2 characters long.');
      return;
    }

    setSavingName(true);
    try {
      const res = await apiRequest<{ user: AuthUser }>('/auth/profile', {
        method: 'PATCH',
        body: JSON.stringify({ fullName: fullName.trim() }),
      });
      updateStoredUser({ fullName: res.user.fullName });
      setUser((prev) => (prev ? { ...prev, fullName: res.user.fullName } : res.user));
      setSuccess('Name updated successfully!');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to update profile.');
    } finally {
      setSavingName(false);
    }
  }

  async function handleRequestEmailCode(event?: React.FormEvent) {
    if (event) event.preventDefault();
    setError('');
    setSuccess('');
    setEmailInlineError('');
    setEmailCodeError(false);

    if (!newEmail.trim()) {
      setEmailInlineError('Please enter a new email address.');
      return;
    }

    setSendingEmailCode(true);
    try {
      const res = await apiRequest<{ message: string; emailSent?: boolean }>('/auth/change-email/request-code', {
        method: 'POST',
        body: JSON.stringify({ newEmail: newEmail.trim() }),
      });
      setEmailCode('');
      setEmailCodeSent(true);
      setCooldown(60);
      setSuccess(
        res.emailSent === false
          ? 'Verification code generated (Gmail is not configured yet — check backend server console).'
          : res.message,
      );
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Failed to send verification code.';
      setEmailInlineError(msg);
      setError(msg);
    } finally {
      setSendingEmailCode(false);
    }
  }

  async function handleConfirmEmail(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError('');
    setSuccess('');
    setEmailInlineError('');
    setEmailCodeError(false);

    if (!/^\d{6}$/.test(emailCode)) {
      setEmailCodeError(true);
      setEmailInlineError('Please enter all 6 digits of your verification code.');
      return;
    }

    setVerifyingEmail(true);
    try {
      const res = await apiRequest<{ message: string; user: AuthUser }>('/auth/change-email/confirm', {
        method: 'POST',
        body: JSON.stringify({
          newEmail: newEmail.trim(),
          code: emailCode,
        }),
      });
      updateStoredUser({ email: res.user.email });
      setUser((prev) => (prev ? { ...prev, email: res.user.email } : res.user));
      setNewEmail('');
      setEmailCode('');
      setEmailCodeSent(false);
      setCooldown(0);
      setSuccess(res.message);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Invalid or expired verification code.';
      setEmailCodeError(true);
      setEmailInlineError(msg);
      setError(msg);
    } finally {
      setVerifyingEmail(false);
    }
  }

  if (!user) return null;

  return (
    <AppShell>
      <FeedbackToast message={error} onClose={() => setError('')} />
      <FeedbackToast message={success} variant="success" onClose={() => setSuccess('')} />

      <div className="mx-auto py-2 py-lg-4" style={{ maxWidth: '540px' }}>
        <div className="text-center mb-4">
          <div className="text-uppercase text-secondary small fw-semibold">My Account</div>
          <h1 className="page-title fw-bold mb-1">Edit Profile</h1>
          <p className="text-secondary small mb-0">Manage your display name and verified email address.</p>
        </div>

        {/* Card 1: Profile Details */}
        <div className="panel-card p-4 p-sm-5 mb-4">
          <h2 className="h6 fw-bold text-uppercase text-secondary mb-3" style={{ letterSpacing: '0.06em' }}>
            Profile Details
          </h2>
          <form className="d-grid gap-3" onSubmit={handleSaveName}>
            <div>
              <label className="form-label">Full Name</label>
              <input
                className="form-control"
                required
                minLength={2}
                maxLength={150}
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
              />
            </div>

            <div>
              <label className="form-label">Account Role</label>
              <div>
                <span
                  className="badge rounded-pill px-3 py-2"
                  style={{
                    background: user.role === 'ADMIN' ? '#fdf3eb' : '#f5efea',
                    color: user.role === 'ADMIN' ? '#a15c2a' : '#5c493e',
                    fontWeight: 700,
                  }}
                >
                  {user.role}
                </span>
              </div>
            </div>

            <div className="d-flex flex-wrap gap-2 justify-content-between align-items-center pt-2 border-top mt-1">
              <Link href="/change-password" className="btn btn-outline-secondary btn-sm">
                Change Password
              </Link>
              <button className="btn btn-dark px-4" type="submit" disabled={savingName}>
                {savingName ? 'Saving...' : 'Save Name'}
              </button>
            </div>
          </form>
        </div>

        {/* Card 2: Verified Email Change */}
        <div className="panel-card p-4 p-sm-5">
          <div className="d-flex align-items-center justify-content-between mb-3">
            <h2 className="h6 fw-bold text-uppercase text-secondary mb-0" style={{ letterSpacing: '0.06em' }}>
              Email Address
            </h2>
            <span
              className="badge rounded-pill px-2 py-1 d-inline-flex align-items-center gap-1"
              style={{ background: '#edf7f1', color: '#2f7d4f', fontWeight: 700, fontSize: '0.7rem' }}
            >
              ✓ Verified
            </span>
          </div>

          <div className="rounded-3 px-3 py-2 mb-3 small fw-semibold" style={{ background: '#faf7f4', border: '1px solid #e7dfd8', color: '#231712' }}>
            {user.email}
          </div>

          {!emailCodeSent ? (
            <form className="d-grid gap-3" onSubmit={handleRequestEmailCode}>
              <div>
                <label className="form-label">New Email Address</label>
                <input
                  className="form-control"
                  type="email"
                  required
                  placeholder="new-email@university.local"
                  value={newEmail}
                  onChange={(e) => {
                    setNewEmail(e.target.value);
                    setEmailInlineError('');
                  }}
                />
                <div className="form-text">
                  We&apos;ll send a 6-digit verification code to confirm the new address before updating it.
                </div>
              </div>
              {emailInlineError ? (
                <div className="small fw-medium" style={{ color: '#b83b32' }} role="alert">
                  {emailInlineError}
                </div>
              ) : null}
              <button className="btn btn-outline-dark" type="submit" disabled={sendingEmailCode}>
                {sendingEmailCode ? 'Sending Code...' : 'Send Verification Code'}
              </button>
            </form>
          ) : (
            <form className="text-center fade-in" onSubmit={handleConfirmEmail}>
              <p className="text-secondary small mb-3">
                Enter the 6-digit code sent to <strong className="text-dark">{newEmail}</strong> to confirm the change.
              </p>

              <div className="mb-3">
                <OtpInput
                  value={emailCode}
                  onChange={(next) => {
                    setEmailCode(next);
                    setEmailCodeError(false);
                    setEmailInlineError('');
                  }}
                  disabled={verifyingEmail}
                  hasError={emailCodeError}
                  autoFocus
                />
              </div>

              {emailInlineError ? (
                <div className="small fw-medium mb-3" style={{ color: '#b83b32' }} role="alert">
                  {emailInlineError}
                </div>
              ) : null}

              <button
                className="btn btn-dark btn-lg w-100 mb-3"
                type="submit"
                disabled={verifyingEmail || emailCode.length !== 6}
              >
                {verifyingEmail ? 'Verifying...' : 'Verify & Update Email'}
              </button>

              <div className="d-flex justify-content-between align-items-center small">
                <button
                  type="button"
                  className="btn btn-link btn-sm p-0 text-secondary text-decoration-none"
                  onClick={() => {
                    setEmailCodeSent(false);
                    setEmailCode('');
                    setEmailCodeError(false);
                    setEmailInlineError('');
                  }}
                >
                  Cancel / Change email
                </button>
                <button
                  type="button"
                  className="btn btn-link btn-sm p-0 fw-semibold text-decoration-none"
                  style={{ color: cooldown > 0 ? '#786860' : '#a15c2a' }}
                  disabled={sendingEmailCode || cooldown > 0}
                  onClick={() => handleRequestEmailCode()}
                >
                  {cooldown > 0 ? `Resend in ${cooldown}s` : 'Resend Code'}
                </button>
              </div>
            </form>
          )}
        </div>
      </div>
    </AppShell>
  );
}
