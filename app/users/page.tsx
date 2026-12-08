'use client';

import { useEffect, useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import { AppShell } from '@/components/app-shell';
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
  const [isUpdating, setIsUpdating] = useState(false);
  const [isChangingPassword, setIsChangingPassword] = useState(false);
  const [selectedUser, setSelectedUser] = useState<User | null>(null);
  const [newPassword, setNewPassword] = useState('');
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

  async function handleCreateUser(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    try {
      const newUser = await apiRequest<User>('/users', {
        method: 'POST',
        body: JSON.stringify(form),
      });
      setUsers((prev) => [...prev, newUser]);
      setSuccess('User created successfully!');
      setIsAdding(false);
      setForm({ fullName: '', email: '', password: '', role: 'USER' });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to create user account.');
    }
  }

  async function handleUpdatePassword(e: React.FormEvent) {
    e.preventDefault();
    if (!selectedUser) return;
    setError('');
    setIsUpdating(true);
    try {
      await apiRequest('/users/update-admin-password', {
        method: 'PATCH',
        body: JSON.stringify({
          userId: Number(selectedUser.id),
          newPassword,
        }),
      });
      setSuccess(`Password for ${selectedUser.fullName} updated successfully!`);
      setIsChangingPassword(false);
      setNewPassword('');
    } catch (err: any) {
      setError(err.message || 'Failed to update password.');
    } finally {
      setIsUpdating(false);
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
          onClick={() => {
            setIsAdding(!isAdding);
            setIsChangingPassword(false);
          }}
          type="button"
        >
          {isAdding || isChangingPassword ? 'Cancel' : '+ Add New User'}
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
              <label className="form-label">Temporary Password (min 8 chars)</label>
              <input
                className="form-control"
                type="password"
                minLength={8}
                required
                value={form.password}
                onChange={(e) => setForm({ ...form, password: e.target.value })}
              />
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
          </form>
        </div>
      )}

      {isChangingPassword && (
        <div className="panel-card p-4 mb-4 fade-in">
          <h2 className="h5 fw-bold mb-3">Update Password for {selectedUser?.fullName}</h2>
          <form onSubmit={handleUpdatePassword} className="row g-3 align-items-end">
            <div className="col-md-6">
              <label className="form-label">New Password (min 8 chars)</label>
              <input
                className="form-control"
                type="password"
                required
                minLength={8}
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
              />
            </div>
            <div className="col-md-2">
              <button className="btn btn-primary w-100" type="submit" disabled={isUpdating}>
                {isUpdating ? 'Updating...' : 'Update'}
              </button>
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

      <DataTable<User> rows={filteredUsers} emptyMessage="No matching users." columns={[
        { header: 'User', render: (user) => <div><strong>{user.fullName}</strong><div className="small text-secondary">{user.email}</div></div> },
        { header: 'Role', render: (user) => user.role === 'ADMIN' ? 'Admin' : 'User' },
        { header: 'Status', render: (user) => <span className={`badge ${user.isActive ? 'bg-success-subtle text-success' : 'bg-secondary-subtle text-secondary'}`}>{user.isActive ? 'Active' : 'Inactive'}</span> },
        { header: 'Actions', render: (user) => <details className="row-more"><summary>Manage</summary><div className="d-grid gap-2 pt-2"><select aria-label={`Status for ${user.fullName}`} className="form-select form-select-sm" value={user.isActive ? 'active' : 'inactive'} disabled={currentUserId === user.id || togglingId === user.id} title={currentUserId === user.id ? 'You cannot deactivate your own account' : undefined} onChange={() => handleToggleStatus(user)}><option value="active">Active</option><option value="inactive">Inactive</option></select><button type="button" className="btn btn-outline-secondary btn-sm" onClick={() => { setSelectedUser(user); setNewPassword(''); setIsChangingPassword(true); setIsAdding(false); }}>Change password</button></div></details> },
      ]} />
    </AppShell>
  );
}
