'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { AppShell } from '@/components/app-shell';
import { getAuthUser } from '@/lib/auth';
import { DataTable } from '@/components/data-table';
import { FeedbackToast } from '@/components/feedback-toast';
import { apiRequest } from '@/lib/api';
import type { Employee } from '@/lib/types';
import { getPhotoUrl } from '@/lib/image-utils';

export default function EmployeeDirectoryPage() {
  const router = useRouter();
  const [currentUserRole, setCurrentUserRole] = useState<string | null>(null);
  const [query, setQuery] = useState('');
  const [employees, setEmployees] = useState<Employee[]>([]);
  const [page, setPage] = useState(1);
  const [sortBy, setSortBy] = useState('fullName');
  const [sortOrder, setSortOrder] = useState<'asc' | 'desc'>('asc');
  const [total, setTotal] = useState(0);
  const [success, setSuccess] = useState('');
  const [missingPhotoOnly, setMissingPhotoOnly] = useState(false);
  const [error, setError] = useState('');
  const [loadingId, setLoadingId] = useState<number | null>(null);

  useEffect(() => {
    // Get current user role for UI protection
    const user = getAuthUser();
    if (user) {
      setCurrentUserRole(user.role);
    }

    const params = new URLSearchParams({ search: query, page: String(page), limit: '10', sortBy, sortOrder });
    if (missingPhotoOnly) params.append('missingPhoto', 'true');

    apiRequest<{ data: Employee[]; meta: { total: number } }>(`/employees?${params.toString()}`)
      .then((result) => {
        setEmployees(result.data);
        setTotal(result.meta.total);
      })
      .catch((err) => {
        console.error('[EmployeeDirectory] Fetch Error:', err);
        setEmployees([]);
        let msg = 'Failed to load employees.';
        if (err instanceof Error) {
          try {
            const parsed = JSON.parse(err.message);
            if (parsed.statusCode === 403) {
              msg = `Access Denied (403): ${parsed.message || 'You do not have permission to view employee records.'}`;
            } else {
              msg = parsed.message || msg;
            }
            
            if (parsed.statusCode === 403) {
               console.warn('DEBUG: 403 Forbidden. Current Local Role:', localStorage.getItem('authRole'), 'Check backend EmployeesController @Roles.');
            }
          } catch {
            msg = err.message;
          }
        }
        setError(msg);
      });
  }, [query, page, sortBy, sortOrder, missingPhotoOnly]);

  async function removeEmployee(employeeId: number) {
    const isAdmin = currentUserRole === 'ADMIN';
    const confirmed = window.confirm(
      isAdmin 
        ? 'Delete this employee record? This cannot be undone.' 
        : 'Request to delete this employee? This will be sent to the administrator for approval.'
    );
    if (!confirmed) return;

    setLoadingId(employeeId);
    setError('');
    setSuccess('');
    try {
      if (isAdmin) {
        await apiRequest(`/employees/${employeeId}`, { method: 'DELETE' });
        setEmployees((current) => current.filter((employee) => employee.id !== employeeId));
        setTotal((current) => Math.max(0, current - 1));
        setSuccess('Employee removed successfully.');
      } else {
        await apiRequest(`/employees/${employeeId}`, { method: 'DELETE' });
        setSuccess('Delete request submitted to Admin for approval.');
      }
    } catch (err) {
      let msg = 'Failed to delete employee.';
      if (err instanceof Error) {
        try {
          const parsed = JSON.parse(err.message);
          msg = parsed.message || msg;
          if (parsed.statusCode === 403) msg = 'Access Denied: You do not have permission to delete employee records.';
        } catch {
          msg = err.message;
        }
      }
      setError(msg);
    } finally {
      setLoadingId(null);
    }
  }

  return (
    <AppShell>
      <FeedbackToast message={error} onClose={() => setError('')} />
      <FeedbackToast message={success} variant="success" onClose={() => setSuccess('')} />
      <div className="d-flex flex-column flex-lg-row justify-content-between align-items-lg-end gap-3 mb-4">
        <div>
          <div className="text-uppercase text-secondary small fw-semibold">Employee Directory</div>
          <h1 className="page-title fw-bold mb-1">Detailed Profiles</h1>
          <p className="text-secondary mb-0">Search, add, edit, or remove employee records from one table.</p>
        </div>
        <div className="d-flex gap-2 align-items-center flex-wrap justify-content-lg-end">
          <input className="form-control form-control-lg" style={{ maxWidth: '280px' }} placeholder="Search employees..." value={query} onChange={(event) => setQuery(event.target.value)} />
          <Link href="/employees/new" className="btn btn-dark btn-lg">
            Add Employee
          </Link>
        </div>
      </div>

      <div className="d-flex flex-column flex-md-row gap-2 justify-content-between align-items-md-center mb-3">
        <div className="d-flex gap-2">
          <select className="form-select" value={sortBy} onChange={(event) => setSortBy(event.target.value)}>
            <option value="fullName">Sort by Name</option>
            <option value="employeeId">Sort by Employee ID</option>
            <option value="department">Sort by Department</option>
            <option value="faculty">Sort by Faculty</option>
            <option value="dateOfAppointment">Sort by Join Date</option>
          </select>
          <select className="form-select" value={sortOrder} onChange={(event) => setSortOrder(event.target.value as 'asc' | 'desc')}>
            <option value="asc">Ascending</option>
            <option value="desc">Descending</option>
          </select>
        </div>
        <div className="form-check form-switch ms-md-auto mb-0">
          <input 
            className="form-check-input" 
            type="checkbox" 
            id="filterMissingPhoto" 
            checked={missingPhotoOnly} 
            onChange={(e) => { setMissingPhotoOnly(e.target.checked); setPage(1); }} 
          />
          <label className="form-check-label text-secondary small" htmlFor="filterMissingPhoto">
            Missing Photos Only
          </label>
        </div>
        <div className="text-secondary small">{total} total records</div>
      </div>

      <DataTable<Employee>
        rows={employees}
        columns={[
          {
            header: '',
            render: (employee) => (
              <div className="d-flex align-items-center">
                <img
                  src={getPhotoUrl(employee.photoUrl ?? undefined, employee.fullName || employee.employeeId)}
                  alt={employee.fullName || employee.employeeId}
                  className="rounded-circle border shadow-sm"
                  style={{ width: '40px', height: '40px', objectFit: 'cover' }}
                  // Fallback if the saved file path is broken
                  onError={(e) => { (e.target as HTMLImageElement).src = getPhotoUrl(undefined, employee.fullName || employee.employeeId); }}
                />
              </div>
            ),
          },
          {
            header: 'Full Name',
            render: (employee) => (
              <Link href={`/employees/${employee.id}`} className="fw-semibold">
                {employee.fullName || employee.employeeId}
              </Link>
            ),
          },
          { header: 'Employee ID', render: (employee) => employee.employeeId },
          { header: 'NIC', render: (employee) => employee.nicNumber },
          { header: 'Department', render: (employee) => employee.department },
          { header: 'Faculty', render: (employee) => employee.faculty },
          { header: 'Joined', render: (employee) => employee.dateOfAppointment?.slice(0, 4) },
          {
            header: 'Loans',
            render: (employee) => {
              const hasLoans = (employee.loanEmployees?.length ?? 0) > 0 || (employee.deathLoanEmployees?.length ?? 0) > 0;
              return (
                <span className={`badge ${hasLoans ? 'bg-info' : 'bg-light text-secondary'}`}>
                  {hasLoans ? 'Yes' : 'No'}
                </span>
              );
            },
          },
          {
            header: 'Actions',
            render: (employee) => (
              <div className="d-flex gap-2 flex-wrap">
                <Link href={`/employees/${employee.id}`} className="btn btn-sm btn-outline-secondary">
                  View
                </Link>
                <Link href={`/employees/${employee.id}/edit`} className="btn btn-sm btn-outline-dark">
                  Edit
                </Link>
                <button className="btn btn-sm btn-outline-danger" disabled={loadingId === employee.id} onClick={() => removeEmployee(employee.id)} type="button">
                  {loadingId === employee.id ? 'Deleting...' : 'Delete'}
                </button>
              </div>
            ),
          },
        ]}
      />
      <div className="d-flex justify-content-between align-items-center mt-3">
        <button className="btn btn-outline-secondary" disabled={page === 1} onClick={() => setPage(page - 1)} type="button">Previous</button>
        <span className="text-secondary small">Page {page}</span>
        <button className="btn btn-outline-secondary" disabled={page * 10 >= total} onClick={() => setPage(page + 1)} type="button">Next</button>
      </div>
    </AppShell>
  );
}
