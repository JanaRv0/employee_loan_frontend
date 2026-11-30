'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { AuthUser, getAuthUser, clearAuth } from '@/lib/auth';

export function LogoutButton({ user: propUser }: Readonly<{ user?: AuthUser | null }>) {
  const router = useRouter();
  const [localUser, setLocalUser] = useState<AuthUser | null>(null);

  useEffect(() => {
    if (!propUser) setLocalUser(getAuthUser());
  }, [propUser]);

  const user = propUser || localUser;

  if (!user) return null;

  const initials = user.fullName
    .split(' ')
    .map((part) => part[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();

  return (
    <div
      className="mt-auto p-3 rounded-3"
      style={{
        background: 'rgba(255, 255, 255, 0.05)',
        border: '1px solid rgba(148, 163, 184, 0.14)',
      }}
    >
      <div className="d-flex align-items-center gap-2 mb-2">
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
      </div>
      <button
        className="btn btn-sm w-100 d-flex align-items-center justify-content-center gap-2"
        style={{
          background: 'rgba(239, 68, 68, 0.14)',
          color: '#fca5a5',
          border: '1px solid rgba(239, 68, 68, 0.25)',
          fontSize: '0.8rem',
        }}
        onClick={() => {
          clearAuth();
          router.replace('/login');
        }}
        type="button"
      >
        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" />
          <polyline points="16 17 21 12 16 7" />
          <line x1="21" y1="12" x2="9" y2="12" />
        </svg>
        Sign out
      </button>
    </div>
  );
}
