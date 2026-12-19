'use client';

import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { getAuthUser, AuthUser } from '@/lib/auth';
import { LogoutButton } from './logout-button';

interface NavItem {
  href: string;
  label: string;
  section: 'overview' | 'admin';
  icon: React.ReactNode;
}

const navItems: NavItem[] = [
  {
    href: '/dashboard',
    label: 'Dashboard',
    section: 'overview',
    icon: (
      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <rect x="3" y="3" width="7" height="9" rx="1" />
        <rect x="14" y="3" width="7" height="5" rx="1" />
        <rect x="14" y="12" width="7" height="9" rx="1" />
        <rect x="3" y="16" width="7" height="5" rx="1" />
      </svg>
    ),
  },
  {
    href: '/employees',
    label: 'Employee Directory',
    section: 'overview',
    icon: (
      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" />
        <circle cx="9" cy="7" r="4" />
        <path d="M22 21v-2a4 4 0 0 0-3-3.87" />
        <path d="M16 3.13a4 4 0 0 1 0 7.75" />
      </svg>
    ),
  },
  {
    href: '/loans',
    label: 'Loans & Grants',
    section: 'overview',
    icon: (
      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <rect x="2" y="5" width="20" height="14" rx="2" />
        <line x1="2" y1="10" x2="22" y2="10" />
      </svg>
    ),
  },
  {
    href: '/loan-repayments',
    label: 'Loan Repayments',
    section: 'overview',
    icon: <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M12 3v12m-4-4 4 4 4-4M4 16v5h16v-5" /></svg>,
  },
  {
    href: '/change-password',
    label: 'Change Password',
    section: 'overview',
    icon: (
      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <rect x="3" y="11" width="18" height="11" rx="2" ry="2" />
        <path d="M7 11V7a5 5 0 0 1 10 0v4" />
      </svg>
    ),
  },
  {
    href: '/loan-management',
    label: 'Loan Management',
    section: 'admin',
    icon: (
      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
        <path d="M4 6h16M4 12h16M4 18h16" /><circle cx="8" cy="6" r="2" /><circle cx="16" cy="12" r="2" /><circle cx="10" cy="18" r="2" />
      </svg>
    ),
  },
  {
    href: '/audit-logs',
    label: 'Change Logs',
    section: 'admin',
    icon: (
      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M5 3h14v18H5zM8 7h8M8 12h8M8 17h5" /></svg>
    ),
  },
  {
    href: '/loan-history',
    label: 'Loan History',
    section: 'admin',
    icon: <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><rect x="3" y="5" width="18" height="14" rx="2" /><path d="M3 10h18M8 14h5" /></svg>,
  },
  {
    href: '/users',
    label: 'System Users',
    section: 'admin',
    icon: (
      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />
      </svg>
    ),
  },
];

function getPageLabel(pathname: string | null): string {
  if (!pathname) return 'Portal';
  if (pathname.startsWith('/dashboard')) return 'Dashboard';
  if (pathname.startsWith('/retirements')) return 'Retiring Employees';
  if (pathname.startsWith('/employees/new')) return 'Add Employee';
  if (pathname.startsWith('/employees')) return 'Employee Directory';
  if (pathname.startsWith('/loan-management')) return 'Loan Management';
  if (pathname.startsWith('/audit-logs')) return 'Change Logs';
  if (pathname.startsWith('/loan-history')) return 'Loan History';
  if (pathname.startsWith('/loan-repayments')) return 'Loan Repayments';
  if (pathname.startsWith('/loans')) return 'Loans & Grants';
  if (pathname.startsWith('/change-password')) return 'Change Password';
  if (pathname.startsWith('/users')) return 'System Users';
  return 'Admin Portal';
}

export function AppShell({ children }: Readonly<{ children: React.ReactNode }>) {
  const pathname = usePathname();
  const router = useRouter();
  const [user, setUser] = useState<AuthUser | null>(null);
  const [isLoaded, setIsLoaded] = useState(false);
  const [mobileNavOpen, setMobileNavOpen] = useState(false);

  useEffect(() => {
    const auth = getAuthUser();
    setUser(auth);
    setIsLoaded(true);
    if (auth?.mustChangePassword && pathname !== '/change-password') {
      router.replace('/change-password');
    }
  }, [pathname, router]);

  // Automatically close mobile drawer when navigating to another page
  useEffect(() => {
    setMobileNavOpen(false);
  }, [pathname]);

  // Close mobile drawer on Escape key
  useEffect(() => {
    if (!mobileNavOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMobileNavOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [mobileNavOpen]);

  const overviewItems = navItems.filter((item) => item.section === 'overview');
  const adminItems = navItems.filter((item) => item.section === 'admin');
  const showAdminSection = isLoaded && user?.role === 'ADMIN';

  return (
    <div className="app-shell d-lg-flex min-vh-100">
      {mobileNavOpen && (
        <div
          className="mobile-nav-backdrop d-lg-none"
          onClick={() => setMobileNavOpen(false)}
          aria-hidden="true"
        />
      )}

      <aside className={`admin-sidebar p-3 ${mobileNavOpen ? 'open' : ''}`} aria-label="Main navigation">
        <div className="d-flex align-items-center justify-content-between gap-2 px-2 py-2 mb-4">
          <div className="d-flex align-items-center gap-3 overflow-hidden">
            <div className="brand-mark brand-mark-lg">
              <img
                src="/assets/university-employees-union-jaffna.jpeg"
                alt="University Employees Union – Jaffna logo"
                onError={(e) => {
                  (e.target as HTMLImageElement).style.display = 'none';
                }}
              />
            </div>
            <div className="overflow-hidden">
              <div className="fw-bold text-white" style={{ fontSize: '0.85rem', lineHeight: 1.3 }}>
                University Employees Union
              </div>
              <div className="text-truncate" style={{ fontSize: '0.73rem', color: '#c4b2a7' }}>
                Jaffna · Employees Portal
              </div>
            </div>
          </div>

          <button
            type="button"
            className="btn btn-sm d-lg-none text-white border-0 p-1"
            style={{ background: 'rgba(255,255,255,0.1)', lineHeight: 1 }}
            aria-label="Close navigation menu"
            onClick={() => setMobileNavOpen(false)}
          >
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <line x1="18" y1="6" x2="6" y2="18" />
              <line x1="6" y1="6" x2="18" y2="18" />
            </svg>
          </button>
        </div>

        <div className="sidebar-section-label">Workspace</div>
        <nav className="nav flex-column gap-1 mb-4">
          {overviewItems.map((item) => {
            const active = pathname?.startsWith(item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                onClick={() => setMobileNavOpen(false)}
                className={`nav-link-admin ${active ? 'active' : ''}`}
              >
                {item.icon}
                <span>{item.label}</span>
              </Link>
            );
          })}
        </nav>

        {showAdminSection && (
          <>
            <div className="sidebar-section-label">Administration</div>
            <nav className="nav flex-column gap-1 mb-4">
              {adminItems.map((item) => {
                const active = pathname?.startsWith(item.href);
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    onClick={() => setMobileNavOpen(false)}
                    className={`nav-link-admin ${active ? 'active' : ''}`}
                  >
                    {item.icon}
                    <span>{item.label}</span>
                  </Link>
                );
              })}
            </nav>
          </>
        )}

        <LogoutButton user={user} />
      </aside>

      <div className="flex-grow-1 d-flex flex-column min-w-0">
        <header className="admin-topbar px-3 px-lg-4 py-2 py-lg-3 d-flex align-items-center justify-content-between gap-2">
          <div className="d-flex align-items-center gap-2 min-w-0">
            <button
              type="button"
              className="btn btn-sm btn-outline-secondary d-lg-none d-inline-flex align-items-center justify-content-center p-2"
              aria-label="Open navigation menu"
              aria-expanded={mobileNavOpen}
              onClick={() => setMobileNavOpen(true)}
            >
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round">
                <line x1="3" y1="6" x2="21" y2="6" />
                <line x1="3" y1="12" x2="21" y2="12" />
                <line x1="3" y1="18" x2="21" y2="18" />
              </svg>
            </button>

            <div className="brand-mark d-lg-none" style={{ width: '32px', height: '32px' }}>
              <img
                src="/assets/university-employees-union-jaffna.jpeg"
                alt="University Employees Union – Jaffna logo"
                onError={(e) => {
                  (e.target as HTMLImageElement).style.display = 'none';
                }}
              />
            </div>

            <span className="text-secondary small fw-medium d-none d-md-inline">Employees Union – Jaffna</span>
            <span className="text-secondary small d-none d-md-inline">/</span>
            <span className="fw-semibold small text-dark text-truncate">{getPageLabel(pathname)}</span>
          </div>

          <div className="d-flex align-items-center gap-2 flex-shrink-0">
            {user && (
              <span
                className="badge rounded-pill px-2 px-sm-3 py-2"
                style={{
                  background: user.role === 'ADMIN' ? '#fdf3eb' : '#f5efea',
                  color: user.role === 'ADMIN' ? '#a15c2a' : '#5c493e',
                  fontSize: '0.7rem',
                  fontWeight: 700,
                }}
              >
                {user.role}
              </span>
            )}
          </div>
        </header>

        <main className="flex-grow-1 p-3 p-lg-4">
          <div className="admin-content fade-in">{children}</div>
        </main>
      </div>
    </div>
  );
}
