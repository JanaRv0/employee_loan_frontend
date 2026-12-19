'use client';

import { useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { AuthUser, getAuthUser, clearAuth } from '@/lib/auth';

export function LogoutButton({
  user: propUser,
  onNavigate,
}: Readonly<{
  user?: AuthUser | null;
  onNavigate?: () => void;
}>) {
  const router = useRouter();
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [localUser, setLocalUser] = useState<AuthUser | null>(null);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (!propUser) setLocalUser(getAuthUser());
  }, [propUser]);

  useEffect(() => {
    if (!open) return;

    const handleClickOutside = (event: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setOpen(false);
      }
    };

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setOpen(false);
      }
    };

    document.addEventListener('mousedown', handleClickOutside);
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [open]);

  const user = propUser || localUser;

  if (!user) return null;

  const initials = user.fullName
    .split(' ')
    .map((part) => part[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();

  function navigateTo(path: string) {
    setOpen(false);
    onNavigate?.();
    router.push(path);
  }

  function handleSignOut() {
    setOpen(false);
    onNavigate?.();
    clearAuth();
    router.replace('/login');
  }

  return (
    <div ref={containerRef} className="mt-auto position-relative">
      {open && (
        <div
          role="menu"
          className="position-absolute bottom-100 start-0 end-0 mb-2 rounded-3 p-1 shadow-lg fade-in"
          style={{
            background: '#231814',
            border: '1px solid rgba(255, 255, 255, 0.14)',
            zIndex: 1060,
          }}
        >
          <button
            type="button"
            role="menuitem"
            className="btn btn-sm w-100 d-flex align-items-center gap-2 text-start px-3 py-2 rounded-2"
            style={{ color: '#f5efea', background: 'transparent', border: 'none', fontSize: '0.84rem' }}
            onClick={() => navigateTo('/profile')}
          >
            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2" />
              <circle cx="12" cy="7" r="4" />
            </svg>
            Edit Profile
          </button>

          <button
            type="button"
            role="menuitem"
            className="btn btn-sm w-100 d-flex align-items-center gap-2 text-start px-3 py-2 rounded-2"
            style={{ color: '#f5efea', background: 'transparent', border: 'none', fontSize: '0.84rem' }}
            onClick={() => navigateTo('/change-password')}
          >
            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <rect x="3" y="11" width="18" height="11" rx="2" ry="2" />
              <path d="M7 11V7a5 5 0 0 1 10 0v4" />
            </svg>
            Change Password
          </button>

          <div className="my-1" style={{ borderTop: '1px solid rgba(255, 255, 255, 0.1)' }} />

          <button
            type="button"
            role="menuitem"
            className="btn btn-sm w-100 d-flex align-items-center gap-2 text-start px-3 py-2 rounded-2"
            style={{ color: '#fca5a5', background: 'transparent', border: 'none', fontSize: '0.84rem' }}
            onClick={handleSignOut}
          >
            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" />
              <polyline points="16 17 21 12 16 7" />
              <line x1="21" y1="12" x2="9" y2="12" />
            </svg>
            Sign out
          </button>
        </div>
      )}

      <button
        type="button"
        aria-expanded={open}
        aria-haspopup="menu"
        onClick={() => setOpen((prev) => !prev)}
        className="w-100 text-start p-3 rounded-3 d-flex align-items-center gap-2"
        style={{
          background: open ? 'rgba(255, 255, 255, 0.1)' : 'rgba(255, 255, 255, 0.05)',
          border: '1px solid rgba(148, 163, 184, 0.14)',
          cursor: 'pointer',
          transition: 'background 0.15s ease',
        }}
      >
        <div
          className="rounded-circle d-inline-flex align-items-center justify-content-center fw-bold flex-shrink-0"
          style={{
            width: '36px',
            height: '36px',
            background: 'linear-gradient(135deg, #a15c2a, #c07237)',
            color: '#ffffff',
            fontSize: '0.8rem',
          }}
        >
          {initials}
        </div>
        <div className="flex-grow-1 overflow-hidden">
          <div className="fw-semibold text-white text-truncate" style={{ fontSize: '0.86rem', lineHeight: 1.2 }}>
            {user.fullName}
          </div>
          <div className="text-truncate" style={{ fontSize: '0.72rem', color: '#c4b2a7' }}>
            {user.email}
          </div>
        </div>
        <svg
          width="16"
          height="16"
          viewBox="0 0 24 24"
          fill="none"
          stroke="#c4b2a7"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
          style={{
            flexShrink: 0,
            transform: open ? 'rotate(180deg)' : 'rotate(0deg)',
            transition: 'transform 0.18s ease',
          }}
        >
          <polyline points="18 15 12 9 6 15" />
        </svg>
      </button>
    </div>
  );
}
