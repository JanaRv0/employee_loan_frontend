'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { AppShell } from '@/components/app-shell';
import { FeedbackToast } from '@/components/feedback-toast';
import { apiRequest } from '@/lib/api';
import { AuthUser, getAuthUser, updateStoredUser } from '@/lib/auth';

export default function EditProfilePage() {
  const router = useRouter();
  const [user, setUser] = useState<AuthUser | null>(null);
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [saving, setSaving] = useState(false);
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
    setEmail(authUser.email);
  }, [router]);

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError('');
    setSuccess('');

    if (fullName.trim().length < 2) {
      setError('Full name must be at least 2 characters long.');
      return;
    }

    setSaving(true);
    try {
      const res = await apiRequest<{ user: AuthUser }>('/auth/profile', {
        method: 'PATCH',
        body: JSON.stringify({
          fullName: fullName.trim(),
          email: email.trim(),
        }),
      });
      updateStoredUser({ fullName: res.user.fullName, email: res.user.email });
      setUser((prev) => (prev ? { ...prev, fullName: res.user.fullName, email: res.user.email } : res.user));
      setSuccess('Profile updated successfully!');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to update profile.');
    } finally {
      setSaving(false);
    }
  }

  if (!user) return null;

  return (
    <AppShell>
      <FeedbackToast message={error} onClose={() => setError('')} />
      <FeedbackToast message={success} variant="success" onClose={() => setSuccess('')} />

      <div className="mb-4">
        <div className="text-uppercase text-secondary small fw-semibold">My Account</div>
        <h1 className="page-title fw-bold mb-1">Edit Profile</h1>
        <p className="text-secondary mb-0">Update your display name and email address.</p>
      </div>

      <div className="panel-card p-4" style={{ maxWidth: '580px' }}>
        <form className="d-grid gap-3" onSubmit={handleSubmit}>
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
            <label className="form-label">Email Address</label>
            <input
              className="form-control"
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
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

          <div className="d-flex flex-wrap gap-2 justify-content-between align-items-center pt-2 border-top mt-2">
            <Link href="/change-password" className="btn btn-outline-secondary">
              Change Password
            </Link>
            <button className="btn btn-dark px-4" type="submit" disabled={saving}>
              {saving ? 'Saving...' : 'Save Changes'}
            </button>
          </div>
        </form>
      </div>
    </AppShell>
  );
}
