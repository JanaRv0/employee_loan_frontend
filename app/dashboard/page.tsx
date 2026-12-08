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
  medicalLoansCount: number;
  personalLoansCount: number;
  deathLoansCount: number;
  retiringEmployeesCount: number;
  retirementYear: number;
}

export default function DashboardPage() {
  const router = useRouter();
  const [user, setUser] = useState<AuthUser | null>(null);
  const [stats, setStats] = useState({
    employees: 0,
    medicalLoans: 0,
    personalLoans: 0,
    deathLoans: 0,
    retiringEmployees: 0,
    retirementYear: Number(new Intl.DateTimeFormat('en', { timeZone: 'Asia/Colombo', year: 'numeric' }).format(new Date())),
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
          medicalLoans: res.medicalLoansCount ?? 0,
          personalLoans: res.personalLoansCount ?? 0,
          deathLoans: res.deathLoansCount ?? 0,
          retiringEmployees: res.retiringEmployeesCount ?? 0,
          retirementYear: res.retirementYear,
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
              Track university staff records, loan disbursements, repayments, and change history in real time.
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
          <Link href={`/loans?tab=medical&year=${filterYear}`} className="text-decoration-none h-100 d-block">
            <StatCard
              label="Medical Loans"
              value={stats.medicalLoans}
              helper="Medical assistance issued"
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
          <Link href={`/loans?tab=death&year=${filterYear}`} className="text-decoration-none h-100 d-block">
            <StatCard
              label="Death Funds & Funeral Grants"
              value={stats.deathLoans}
              helper="Employee and family benefits"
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
          <Link href={`/loans?tab=personal&year=${filterYear}`} className="text-decoration-none h-100 d-block">
            <StatCard label="Personal Loans" value={stats.personalLoans} helper="Personal loans issued" tone="amber"
              icon={<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><rect x="3" y="7" width="18" height="14" rx="2"/><path d="M8 7V3h8v4M3 12h18"/></svg>} />
          </Link>
        </div>
      </div>

      <div className="mb-3">
        <h2 className="h6 text-uppercase fw-bold text-secondary mb-3" style={{ letterSpacing: '0.06em', fontSize: '0.76rem' }}>
          Quick Actions
        </h2>
        <div className="row g-3">
          <div className="col-md-6 col-lg-4">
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
          <div className="col-md-6 col-lg-4">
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
          <div className="col-md-6 col-lg-4">
            <Link href={`/retirements?year=${stats.retirementYear}`} className="quick-action-card">
              <div className="kpi-icon kpi-icon-amber"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><rect x="3" y="5" width="18" height="16" rx="2"/><path d="M16 3v4M8 3v4M3 11h18M8 16h3"/></svg></div>
              <div><div className="fw-semibold text-dark small">Retiring Employees</div><div className="text-secondary" style={{ fontSize: '.78rem' }}>{stats.retiringEmployees} employees in {stats.retirementYear}</div></div>
            </Link>
          </div>
        </div>
      </div>
    </AppShell>
  );
}
