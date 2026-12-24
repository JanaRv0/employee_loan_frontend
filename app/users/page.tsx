'use client';

import { useEffect, useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import { AppShell } from '@/components/app-shell';
import { ActionMenu } from '@/components/action-menu';
import { DataTable } from '@/components/data-table';
import { FeedbackToast } from '@/components/feedback-toast';
import { apiRequest } from '@/lib/api';
import { getAuthUser } from '@/lib/auth';

interface User {
  id: number;
  fullName: string;
  email: string;
  role: 'ADMIN' | 'USER';
  isActive: boolean;
}

export default function SystemUsersPage() {
  const router = useRouter();
  const [users, setUsers] = useState<User[]>([]);
  const [statusFilter, setStatusFilter] = useState<'all' | 'active' | 'inactive'>('all');
  const [search, setSearch] = useState('');
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [togglingId, setTogglingId] = useState<number | null>(null);
  const [isAdding, setIsAdding] = useState(false);
  const [showConfirmModal, setShowConfirmModal] = useState(false);
  const [creating, setCreating] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [form, setForm] = useState({ fullName: '', email: '', password: '', role: 'USER' });

  const currentUserId = getAuthUser()?.id;

  useEffect(() => {
    const currentUser = getAuthUser();
    if (currentUser?.role !== 'ADMIN') {
      router.replace('/dashboard');
      return;
    }
    loadUsers();
  }, [router]);

  useEffect(() => {
    if (!showConfirmModal || creating) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setShowConfirmModal(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [showConfirmModal, creating]);

  async function loadUsers() {
    try {
      const data = await apiRequest<User[]>('/users');
      setUsers(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load user list.');
    }
  }

  const counts = useMemo(() => {
    const active = users.filter((u) => u.isActive).length;
    return {
      all: users.length,
      active,
      inactive: users.length - active,
    };
  }, [users]);

  const filteredUsers = useMemo(() => {
    const q = search.trim().toLowerCase();
    return users.filter((u) => {
      if (statusFilter === 'active' && !u.isActive) return false;
      if (statusFilter === 'inactive' && u.isActive) return false;
      if (q && !u.fullName.toLowerCase().includes(q) && !u.email.toLowerCase().includes(q)) {
        return false;
      }
      return true;
    });
  }, [users, statusFilter, search]);

  async function handleToggleStatus(user: User) {
    const nextActive = !user.isActive;
    const actionLabel = nextActive ? 'activate' : 'deactivate';
    setTogglingId(user.id);
    setError('');
    setSuccess('');
    try {
      const updated = await apiRequest<User>(`/users/${user.id}/status`, {
        method: 'PATCH',
        body: JSON.stringify({ isActive: nextActive }),
      });
      setUsers((prev) => prev.map((u) => (u.id === user.id ? { ...u, isActive: updated.isActive } : u)));
      setSuccess(
        updated.isActive
          ? `${user.fullName}'s account is now Active.`
          : `${user.fullName}'s account is now Inactive.`,
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : `Failed to ${actionLabel} account.`);
    } finally {
      setTogglingId(null);
    }
  }

  function handleCreateUser(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    setSuccess('');

    const normalizedEmail = form.email.trim().toLowerCase();
    const isUniversityEmail = normalizedEmail.endsWith('@univ.jfn.ac.lk');

    if (form.fullName.trim().length < 2) {
      setError('Full name must be at least 2 characters long.');
      return;
    }
    if (!normalizedEmail) {
      setError('Email address is required.');
      return;
    }
    if (!form.password && !isUniversityEmail) {
      setError('Initial password is required for non-@univ.jfn.ac.lk accounts.');
      return;
    }
    if (form.password && form.password.length < 8) {
      setError('Initial password must be at least 8 characters long.');
      return;
    }

    setShowConfirmModal(true);
  }

  async function handleConfirmCreateUser() {
    setError('');
    setCreating(true);
    try {
      const payload: {
        fullName: string;
        email: string;
        password?: string;
        role: string;
      } = {
        fullName: form.fullName.trim(),
        email: form.email.trim(),
        role: form.role,
      };
      if (form.password.trim()) {
        payload.password = form.password;
      }
      const newUser = await apiRequest<User>('/users', {
        method: 'POST',
        body: JSON.stringify(payload),
      });
      setUsers((prev) => [...prev, newUser]);
      setSuccess(
        payload.password
          ? `User created! Share the initial password with ${newUser.fullName} for their first login.`
          : `User created! ${newUser.fullName} can now click "Sign in with Google" using ${newUser.email}.`,
      );
      setShowConfirmModal(false);
      setIsAdding(false);
      setShowPassword(false);
      setForm({ fullName: '', email: '', password: '', role: 'USER' });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to create user account.');
      setShowConfirmModal(false);
    } finally {
      setCreating(false);
    }
  }

  return (
    <AppShell>
      <FeedbackToast message={error} onClose={() => setError('')} />
      <FeedbackToast message={success} variant="success" onClose={() => setSuccess('')} />

      <div className="d-flex flex-column flex-lg-row justify-content-between align-items-lg-end gap-3 mb-4">
        <div>
          <h1 className="page-title fw-bold mb-1">System Users</h1>
        </div>
        <button
          className="btn btn-dark btn-lg"
          onClick={() => setIsAdding(!isAdding)}
          type="button"
        >
          {isAdding ? 'Cancel' : '+ Add New User'}
        </button>
      </div>

      {isAdding && (
        <div className="panel-card p-4 mb-4 fade-in">
          <h2 className="h5 fw-bold mb-3">New User Account</h2>
          <form onSubmit={handleCreateUser} className="row g-3">
            <div className="col-md-3">
              <label className="form-label">Full Name</label>
              <input
                className="form-control"
                required
                minLength={2}
                value={form.fullName}
                onChange={(e) => setForm({ ...form, fullName: e.target.value })}
              />
            </div>
            <div className="col-md-3">
              <label className="form-label">Email Address</label>
              <input
                className="form-control"
                type="email"
                required
                value={form.email}
                onChange={(e) => setForm({ ...form, email: e.target.value })}
              />
            </div>
            <div className="col-md-3">
              <label className="form-label">
                Initial Password{' '}
                <span className="text-secondary fw-normal small">(optional for @univ.jfn.ac.lk)</span>
              </label>
              <div className="input-group">
                <input
                  className="form-control"
                  type={showPassword ? 'text' : 'password'}
                  required={!form.email.trim().toLowerCase().endsWith('@univ.jfn.ac.lk')}
                  minLength={form.password ? 8 : undefined}
                  autoComplete="new-password"
                  placeholder={
                    form.email.trim().toLowerCase().endsWith('@univ.jfn.ac.lk')
                      ? 'Leave blank for Google Sign-In'
                      : 'Min 8 characters'
                  }
                  value={form.password}
                  onChange={(e) => setForm({ ...form, password: e.target.value })}
                />
                <button
                  type="button"
                  className="btn btn-outline-secondary"
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  onClick={() => setShowPassword((v) => !v)}
                >
                  {showPassword ? 'Hide' : 'Show'}
                </button>
              </div>
            </div>
            <div className="col-md-2">
              <label className="form-label">System Role</label>
              <select
                className="form-select"
                value={form.role}
                onChange={(e) => setForm({ ...form, role: e.target.value as 'ADMIN' | 'USER' })}
              >
                <option value="USER">User (Standard)</option>
                <option value="ADMIN">Admin (Full Access)</option>
              </select>
            </div>
            <div className="col-md-1 d-flex align-items-end">
              <button className="btn btn-dark w-100" type="submit">
                Create
              </button>
            </div>
            <div className="col-12">
              <div className="small text-secondary">
                <strong>@univ.jfn.ac.lk</strong> users can leave the password blank and sign in directly with{' '}
                <strong>Sign in with Google</strong>. If an initial password is provided, they must change it on first
                password login.
              </div>
            </div>
          </form>
        </div>
      )}

      <div className="panel-card p-3 mb-3 d-flex flex-column flex-md-row justify-content-between align-items-md-center gap-3">
        <div className="nav nav-pills gap-2">
          {(
            [
              { key: 'all', label: `All (${counts.all})` },
              { key: 'active', label: `Active (${counts.active})` },
              { key: 'inactive', label: `Inactive (${counts.inactive})` },
            ] as const
          ).map((tab) => (
            <button
              key={tab.key}
              type="button"
              onClick={() => setStatusFilter(tab.key)}
              className={`nav-link px-3 py-2 ${statusFilter === tab.key ? 'bg-dark text-white' : 'bg-white border text-secondary'}`}
            >
              {tab.label}
            </button>
          ))}
        </div>
        <input
          className="form-control"
          style={{ maxWidth: '280px' }}
          placeholder="Search name or email..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
      </div>

      <DataTable<User>
        rows={filteredUsers}
        emptyMessage="No matching users."
        columns={[
          {
            header: 'User',
            render: (user) => (
              <div>
                <strong>{user.fullName}</strong>
                <div className="small text-secondary">{user.email}</div>
              </div>
            ),
          },
          { header: 'Role', render: (user) => (user.role === 'ADMIN' ? 'Admin' : 'User') },
          {
            header: 'Status',
            render: (user) => (
              <span
                className={`badge ${user.isActive ? 'bg-success-subtle text-success' : 'bg-secondary-subtle text-secondary'}`}
              >
                {user.isActive ? 'Active' : 'Inactive'}
              </span>
            ),
          },
          {
            header: 'Actions',
            render: (user) => (
              <ActionMenu
                label={`Actions for ${user.fullName}`}
                items={[
                  {
                    label: user.isActive ? 'Set inactive' : 'Set active',
                    disabled: currentUserId === user.id || togglingId === user.id,
                    onSelect: () => handleToggleStatus(user),
                  },
                ]}
              />
            ),
          },
        ]}
      />

      {showConfirmModal && (
        <div
          className="position-fixed top-0 start-0 w-100 h-100 d-flex align-items-center justify-content-center p-3 fade-in"
          style={{ background: 'rgba(28, 20, 17, 0.55)', zIndex: 1090 }}
          role="dialog"
          aria-modal="true"
          aria-labelledby="confirm-create-user-title"
          onClick={() => {
            if (!creating) setShowConfirmModal(false);
          }}
        >
          <div
            className="panel-card p-4 shadow-lg w-100"
            style={{ maxWidth: '460px' }}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="d-flex align-items-start justify-content-between gap-2 mb-3">
              <div>
                <div className="text-uppercase small fw-bold" style={{ color: '#a15c2a', letterSpacing: '0.07em', fontSize: '0.7rem' }}>
                  Confirm Account Creation
                </div>
                <h2 id="confirm-create-user-title" className="h5 fw-bold mb-0 mt-1">
                  Create User Account?
                </h2>
              </div>
              <button
                type="button"
                className="btn-close"
                aria-label="Close"
                disabled={creating}
                onClick={() => setShowConfirmModal(false)}
              />
            </div>

            <div className="rounded-3 p-3 mb-3" style={{ background: '#faf7f4', border: '1px solid #e7dfd8' }}>
              <div className="d-grid gap-2 small">
                <div className="d-flex justify-content-between gap-3">
                  <span className="text-secondary">Full Name</span>
                  <strong className="text-end text-break">{form.fullName.trim()}</strong>
                </div>
                <div className="d-flex justify-content-between gap-3">
                  <span className="text-secondary">Email Address</span>
                  <strong className="text-end text-break">{form.email.trim()}</strong>
                </div>
                <div className="d-flex justify-content-between gap-3 align-items-center">
                  <span className="text-secondary">System Role</span>
                  <span
                    className="badge rounded-pill px-2 py-1"
                    style={{
                      background: form.role === 'ADMIN' ? '#fdf3eb' : '#f5efea',
                      color: form.role === 'ADMIN' ? '#a15c2a' : '#5c493e',
                      fontWeight: 700,
                    }}
                  >
                    {form.role === 'ADMIN' ? 'Admin (Full Access)' : 'User (Standard)'}
                  </span>
                </div>
              </div>
            </div>

            <p className="small text-secondary mb-4">
              {form.password.trim()
                ? 'The user will sign in using the initial password you set and will be prompted to change it on their first login.'
                : 'No password will be set. The user will sign in directly using their @univ.jfn.ac.lk Google Workspace account.'}
            </p>

            <div className="d-flex justify-content-end gap-2">
              <button
                type="button"
                className="btn btn-outline-secondary"
                disabled={creating}
                onClick={() => setShowConfirmModal(false)}
              >
                Cancel / Edit
              </button>
              <button
                type="button"
                className="btn btn-dark px-4"
                disabled={creating}
                onClick={handleConfirmCreateUser}
              >
                {creating ? 'Creating...' : 'Confirm & Create User'}
              </button>
            </div>
          </div>
        </div>
      )}
    </AppShell>
  );
}
