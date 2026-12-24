'use client';

import Link from 'next/link';
import Script from 'next/script';
import { useRouter } from 'next/navigation';
import { useCallback, useEffect, useRef, useState } from 'react';
import { login, loginWithGoogle } from '@/lib/api';
import { FeedbackToast } from '@/components/feedback-toast';

declare global {
  interface Window {
    google?: {
      accounts: {
        id: {
          initialize: (options: {
            client_id: string;
            callback: (response: { credential?: string }) => void;
            hosted_domain?: string;
            auto_select?: boolean;
          }) => void;
          renderButton: (
            parent: HTMLElement,
            options: {
              theme?: 'outline' | 'filled_blue' | 'filled_black';
              size?: 'large' | 'medium' | 'small';
              text?: 'signin_with' | 'signup_with' | 'continue_with' | 'signin';
              shape?: 'rectangular' | 'pill' | 'circle' | 'square';
              width?: number;
            },
          ) => void;
        };
      };
    };
  }
}

const GOOGLE_CLIENT_ID = process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID ?? '';

export default function LoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [googleLoading, setGoogleLoading] = useState(false);
  const [gsiReady, setGsiReady] = useState(false);
  const googleButtonRef = useRef<HTMLDivElement | null>(null);

  const finishLogin = useCallback(
    (
      result: {
        accessToken: string;
        mustChangePassword?: boolean;
        user: { id: number; email: string; role: string; fullName: string; mustChangePassword?: boolean };
      },
      fallbackEmail = '',
    ) => {
      localStorage.setItem('authToken', result.accessToken);

      const mustChangePassword = Boolean(result.user?.mustChangePassword || result.mustChangePassword);
      const authenticatedUser = {
        id: result.user?.id || Date.now(),
        fullName: result.user?.fullName || 'Staff Member',
        email: result.user?.email || fallbackEmail,
        role: result.user?.role || 'USER',
        mustChangePassword,
      };

      localStorage.setItem('authUser', JSON.stringify(authenticatedUser));
      localStorage.setItem('authRole', authenticatedUser.role);

      router.push(mustChangePassword ? '/change-password' : '/dashboard');
    },
    [router],
  );

  const handleGoogleCredential = useCallback(
    async (credential?: string) => {
      if (!credential) {
        setError('Google sign-in did not return a valid token. Please try again.');
        return;
      }
      setGoogleLoading(true);
      setError('');
      try {
        const result = await loginWithGoogle(credential);
        finishLogin(result);
      } catch (googleError) {
        setError(googleError instanceof Error ? googleError.message : 'Google sign-in failed');
      } finally {
        setGoogleLoading(false);
      }
    },
    [finishLogin],
  );

  useEffect(() => {
    if (!GOOGLE_CLIENT_ID || !gsiReady || !googleButtonRef.current || !window.google?.accounts?.id) {
      return;
    }

    googleButtonRef.current.innerHTML = '';
    window.google.accounts.id.initialize({
      client_id: GOOGLE_CLIENT_ID,
      hosted_domain: 'univ.jfn.ac.lk',
      callback: (response) => {
        void handleGoogleCredential(response.credential);
      },
    });
    window.google.accounts.id.renderButton(googleButtonRef.current, {
      theme: 'outline',
      size: 'large',
      text: 'continue_with',
      shape: 'rectangular',
      width: Math.min(360, googleButtonRef.current.offsetWidth || 320),
    });
  }, [gsiReady, handleGoogleCredential]);

  useEffect(() => {
    if (typeof window !== 'undefined' && window.google?.accounts?.id) {
      setGsiReady(true);
    }
  }, []);

  async function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setLoading(true);
    setError('');
    try {
      const result = await login(email, password);
      finishLogin(result, email);
    } catch (loginError) {
      setError(loginError instanceof Error ? loginError.message : 'Login failed');
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="auth-wrap">
      {GOOGLE_CLIENT_ID ? (
        <Script
          src="https://accounts.google.com/gsi/client"
          strategy="afterInteractive"
          onLoad={() => setGsiReady(true)}
        />
      ) : null}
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
          <div
            className="text-uppercase fw-bold small"
            style={{ color: '#a15c2a', letterSpacing: '0.09em', fontSize: '0.72rem' }}
          >
            University Employees Union – Jaffna
          </div>
          <h1 className="fw-bold page-title mt-1 mb-2" style={{ fontSize: '1.65rem' }}>
            Employees Portal
          </h1>
          <p className="text-secondary small mb-0">
            Sign in with your <strong>@univ.jfn.ac.lk</strong> Google account or password.
          </p>
        </div>

        {GOOGLE_CLIENT_ID ? (
          <div className="mb-3">
            <div className="d-flex justify-content-center" ref={googleButtonRef} />
            {googleLoading ? (
              <div className="text-center small text-secondary mt-2">Verifying Google account...</div>
            ) : null}
            <div className="d-flex align-items-center gap-2 my-3 text-secondary small">
              <hr className="flex-grow-1 m-0" />
              <span>OR</span>
              <hr className="flex-grow-1 m-0" />
            </div>
          </div>
        ) : null}

        <form className="d-grid gap-3" onSubmit={onSubmit}>
          <div>
            <label className="form-label">Work Email</label>
            <input
              className="form-control"
              placeholder="name@univ.jfn.ac.lk"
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
          <button className="btn btn-dark btn-lg mt-1" disabled={loading || googleLoading} type="submit">
            {loading ? 'Signing in...' : 'Sign In'}
          </button>
        </form>
      </div>
    </div>
  );
}
