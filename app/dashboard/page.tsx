'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { AppShell } from '@/components/app-shell';
import { StatCard } from '@/components/stat-card';
import { getAuthUser, AuthUser } from '@/lib/auth';
import { apiRequest } from '@/lib/api';

interface DashboardStatsResponse {
  year: number | 'all';
  years: number[];
  totalMembers: number;
  activeGeneralLoansCount: number;
  deathLoansCount: number;
  pendingRequestsCount: number;
}

export default function DashboardPage() {
  const router = useRouter();
  const [user, setUser] = useState<AuthUser | null>(null);
  const [stats, setStats] = useState({
    employees: 0,
    generalLoans: 0,
    deathLoans: 0,
    requests: 0,
  });
  const [availableYears, setAvailableYears] = useState<string[]>([]);
  const [filterYear, setFilterYear] = useState('all');

  useEffect(() => {
    const authUser = getAuthUser();
    if (!authUser) {
      router.replace('/login');
      return;
    }
    setUser(authUser);

    const loadDashboardData = async () => {
      try {
        const query = filterYear !== 'all' ? `?year=${encodeURIComponent(filterYear)}` : '';
        const res = await apiRequest<DashboardStatsResponse>(`/dashboard/stats${query}`);

        setAvailableYears((res.years ?? []).map((y) => String(y)));
        setStats({
          employees: res.totalMembers ?? 0,
          generalLoans: res.activeGeneralLoansCount ?? 0,
          deathLoans: res.deathLoansCount ?? 0,
          requests: res.pendingRequestsCount ?? 0,
        });
      } catch {
        // Handled globally by apiRequest error popup + console diagnostics
      }
    };

    loadDashboardData();
  }, [router, filterYear]);

  if (!user) return null;

  return (
    <AppShell>
      <div className="hero-banner p-4 p-lg-5 mb-4">
        <div className="d-flex flex-column flex-md-row justify-content-between align-items-md-center gap-3 position-relative" style={{ zIndex: 1 }}>
          <div>
            <div className="text-uppercase small fw-bold mb-1" style={{ color: '#e6b88a', letterSpacing: '0.08em' }}>
              Administrative Overview
            </div>
            <h1 className="fw-bold mb-1 text-white hero-title">
              Welcome back, {user.fullName.split(' ')[0]}
            </h1>
            <p className="mb-0" style={{ color: 'rgba(226, 232, 240, 0.85)', fontSize: '0.95rem' }}>
              Track university staff records, loan disbursements, and approval workflows in real time.
            </p>
          </div>
          <div
            className="d-flex align-items-center gap-2 px-3 py-2 rounded-3"
            style={{ background: 'rgba(255, 255, 255, 0.1)', border: '1px solid rgba(255, 255, 255, 0.16)' }}
          >
            <label className="small fw-semibold mb-0 text-white-50">Fiscal Year</label>
            <select
              className="form-select form-select-sm w-auto border-0 fw-bold"
              style={{ background: '#ffffff', color: '#0f172a' }}
              value={filterYear}
              onChange={(e) => setFilterYear(e.target.value)}
            >
              <option value="all">All Years</option>
              {availableYears.map((year) => (
                <option key={year} value={year}>
                  {year}
                </option>
              ))}
            </select>
          </div>
        </div>
      </div>

      <div className="row g-3 g-lg-4 mb-4">
        <div className="col-sm-6 col-xl-3">
          <Link href="/employees" className="text-decoration-none h-100 d-block">
            <StatCard
              label="Total Employees"
              value={stats.employees}
              helper="Registered university staff"
              tone="indigo"
              icon={
                <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" />
                  <circle cx="9" cy="7" r="4" />
                  <path d="M22 21v-2a4 4 0 0 0-3-3.87" />
                  <path d="M16 3.13a4 4 0 0 1 0 7.75" />
                </svg>
              }
            />
          </Link>
        </div>
        <div className="col-sm-6 col-xl-3">
          <Link href={`/loans?year=${filterYear}`} className="text-decoration-none h-100 d-block">
            <StatCard
              label="General Loans"
              value={stats.generalLoans}
              helper="Medical, personal & education"
              tone="emerald"
              icon={
                <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <rect x="2" y="5" width="20" height="14" rx="2" />
                  <line x1="2" y1="10" x2="22" y2="10" />
                </svg>
              }
            />
          </Link>
        </div>
        <div className="col-sm-6 col-xl-3">
          <Link href={`/loans?year=${filterYear}`} className="text-decoration-none h-100 d-block">
            <StatCard
              label="Death & Funeral Grants"
              value={stats.deathLoans}
              helper="Disbursed family assistance"
              tone="rose"
              icon={
                <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z" />
                </svg>
              }
            />
          </Link>
        </div>
        <div className="col-sm-6 col-xl-3">
          <Link
            href={user.role === 'ADMIN' ? '/requests' : '/employees'}
            className="text-decoration-none h-100 d-block"
          >
            <StatCard
              label="Pending Approvals"
              value={stats.requests}
              helper={user.role === 'ADMIN' ? 'Awaiting admin review' : 'Queued change requests'}
              tone="amber"
              icon={
                <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <circle cx="12" cy="12" r="10" />
                  <polyline points="12 6 12 12 16 14" />
                </svg>
              }
            />
          </Link>
        </div>
      </div>

      <div className="mb-3">
        <h2 className="h6 text-uppercase fw-bold text-secondary mb-3" style={{ letterSpacing: '0.06em', fontSize: '0.76rem' }}>
          Quick Actions
        </h2>
        <div className="row g-3">
          <div className="col-md-6 col-lg-3">
            <Link href="/employees/new" className="quick-action-card">
              <div className="kpi-icon kpi-icon-indigo">
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <path d="M16 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2" />
                  <circle cx="8.5" cy="7" r="4" />
                  <line x1="20" y1="8" x2="20" y2="14" />
                  <line x1="23" y1="11" x2="17" y2="11" />
                </svg>
              </div>
              <div>
                <div className="fw-semibold text-dark small">Add Employee</div>
                <div className="text-secondary" style={{ fontSize: '0.78rem' }}>Single entry or Excel import</div>
              </div>
            </Link>
          </div>
          <div className="col-md-6 col-lg-3">
            <Link href="/loans" className="quick-action-card">
              <div className="kpi-icon kpi-icon-emerald">
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <line x1="12" y1="1" x2="12" y2="23" />
                  <path d="M17 5H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6" />
                </svg>
              </div>
              <div>
                <div className="fw-semibold text-dark small">Issue New Loan</div>
                <div className="text-secondary" style={{ fontSize: '0.78rem' }}>Medical, personal or death grant</div>
              </div>
            </Link>
          </div>
          {user.role === 'ADMIN' && (
            <>
              <div className="col-md-6 col-lg-3">
                <Link href="/requests" className="quick-action-card">
                  <div className="kpi-icon kpi-icon-amber">
                    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                      <path d="M9 11l3 3L22 4" />
                      <path d="M21 12v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11" />
                    </svg>
                  </div>
                  <div>
                    <div className="fw-semibold text-dark small">Review Approvals</div>
                    <div className="text-secondary" style={{ fontSize: '0.78rem' }}>Approve or reject staff updates</div>
                  </div>
                </Link>
              </div>
              <div className="col-md-6 col-lg-3">
                <Link href="/users" className="quick-action-card">
                  <div className="kpi-icon kpi-icon-rose">
                    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                      <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />
                    </svg>
                  </div>
                  <div>
                    <div className="fw-semibold text-dark small">Manage Users</div>
                    <div className="text-secondary" style={{ fontSize: '0.78rem' }}>Roles &amp; password controls</div>
                  </div>
                </Link>
              </div>
            </>
          )}
        </div>
      </div>
    </AppShell>
  );
}
