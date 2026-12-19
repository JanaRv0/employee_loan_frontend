'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { login } from '@/lib/api';
import { FeedbackToast } from '@/components/feedback-toast';

export default function LoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  async function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setLoading(true);
    setError('');
    try {
      const result = await login(email, password);

      localStorage.setItem('authToken', result.accessToken);

      const mustChangePassword = Boolean(result.user?.mustChangePassword || result.mustChangePassword);
      const authenticatedUser = {
        id: (result.user as any)?.id || Date.now(),
        fullName: result.user?.fullName || 'Staff Member',
        email: (result.user as any)?.email || email,
        role: (result.user as any)?.role || 'USER',
        mustChangePassword,
      };

      localStorage.setItem('authUser', JSON.stringify(authenticatedUser));
      localStorage.setItem('authRole', authenticatedUser.role);

      router.push(mustChangePassword ? '/change-password' : '/dashboard');
    } catch (loginError) {
      setError(loginError instanceof Error ? loginError.message : 'Login failed');
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="auth-wrap">
      <FeedbackToast message={error} onClose={() => setError('')} />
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
          <h1 className="fw-bold page-title mt-1 mb-2" style={{ fontSize: '1.65rem' }}>
            Employees Portal
          </h1>
          <p className="text-secondary small mb-0">
            Sign in to access your employee portal.
          </p>
        </div>

        <form className="d-grid gap-3" onSubmit={onSubmit}>
          <div>
            <label className="form-label">Work Email</label>
            <input
              className="form-control"
              placeholder="name@university.local"
              required
              autoComplete="email"
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              type="email"
            />
          </div>
          <div>
            <label className="form-label">Password</label>
            <input
              className="form-control"
              placeholder="Enter your password"
              required
              autoComplete="current-password"
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              type="password"
            />
            <div className="d-flex justify-content-end mt-2">
              <Link href="/forgot-password" className="small fw-semibold" style={{ color: '#a15c2a' }}>
                Forgot password?
              </Link>
            </div>
          </div>
          {error ? <div className="alert alert-danger py-2 small mb-0">{error}</div> : null}
          <button className="btn btn-dark btn-lg mt-1" disabled={loading} type="submit">
            {loading ? 'Signing in...' : 'Sign In'}
          </button>
        </form>
      </div>
    </div>
  );
}
