'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { AppShell } from '@/components/app-shell';
import { DataTable } from '@/components/data-table';
import { FeedbackToast } from '@/components/feedback-toast';
import { apiRequest } from '@/lib/api';
import type { Employee } from '@/lib/types';
import { employeeStatus } from '@/lib/employee-status';
import { EmployeeStatusBadge } from '@/components/employee-status-badge';
import { getPhotoUrl } from '@/lib/image-utils';

export default function EmployeeDirectoryPage() {
  const [query, setQuery] = useState('');
  const [employees, setEmployees] = useState<Employee[]>([]);
  const [status, setStatus] = useState('all');
  const [page, setPage] = useState(1);
  const [sortBy, setSortBy] = useState('fullName');
  const [sortOrder, setSortOrder] = useState<'asc' | 'desc'>('asc');
  const [total, setTotal] = useState(0);
  const [success, setSuccess] = useState('');
  const [missingPhotoOnly, setMissingPhotoOnly] = useState(false);
  const [error, setError] = useState('');
  const [loadingId, setLoadingId] = useState<number | null>(null);

  useEffect(() => {
    let current = true;
    const params = new URLSearchParams({ search: query, status, page: String(page), limit: '10', sortBy, sortOrder });
    if (missingPhotoOnly) params.append('missingPhoto', 'true');
    const timer = setTimeout(() => {
      apiRequest<{ data: Employee[]; meta: { total: number } }>(`/employees?${params}`)
        .then((result) => { if (current) { setEmployees(result.data); setTotal(result.meta.total); } })
        .catch((err) => { if (current) { setEmployees([]); setError(err instanceof Error ? err.message : 'Unable to load employees.'); } });
    }, 200);
    return () => { current = false; clearTimeout(timer); };
  }, [query, status, page, sortBy, sortOrder, missingPhotoOnly]);

  async function setEmployeeActive(employee: Employee, isActive: boolean) {
    setLoadingId(employee.id); setError(''); setSuccess('');
    try {
      await apiRequest(`/employees/${employee.id}/status`, { method: 'PATCH', body: JSON.stringify({ isActive }) });
        setEmployees((current) => current.map((row) => row.id === employee.id ? { ...row, isActive } : row));
        setSuccess(`Employee marked ${isActive ? 'Active' : 'Inactive'}.`);

    } catch (error) { setError(error instanceof Error ? error.message : 'Unable to update employee status.'); }
    finally { setLoadingId(null); }
  }

  return (
    <AppShell>
      <FeedbackToast message={error} onClose={() => setError('')} />
      <FeedbackToast message={success} variant="success" onClose={() => setSuccess('')} />
      <div className="d-flex flex-column flex-lg-row justify-content-between align-items-lg-end gap-3 mb-4">
        <div>
          <h1 className="page-title fw-bold mb-1">Employees</h1>

        </div>
        <div className="d-flex gap-2 align-items-center flex-wrap flex-md-nowrap justify-content-lg-end">
          <input className="form-control form-control-lg" style={{ maxWidth: '280px' }} placeholder="Search employees..." value={query} onChange={(event) => { setQuery(event.target.value); setPage(1); }} />
          <Link href="/employees/new" className="btn btn-dark btn-lg flex-shrink-0 text-nowrap">
            Add Employee
          </Link>
        </div>
      </div>

      <div className="d-flex flex-wrap align-items-start gap-3 mb-3"><select aria-label="Employee status" className="form-select w-auto" value={status} onChange={(event) => { setStatus(event.target.value); setPage(1); }}><option value="all">All employees</option><option value="active">Active</option><option value="inactive">Inactive</option><option value="retired">Retired</option></select>
        <details className="compact-disclosure"><summary>More filters</summary><div className="d-flex flex-wrap gap-2 pt-2"><select aria-label="Sort employees by" className="form-select w-auto" value={sortBy} onChange={(event) => { setSortBy(event.target.value); setPage(1); }}><option value="fullName">Name</option><option value="employeeId">Employee number</option><option value="department">Department</option><option value="faculty">Faculty</option><option value="dateOfAppointment">Join date</option></select><select aria-label="Sort direction" className="form-select w-auto" value={sortOrder} onChange={(event) => { setSortOrder(event.target.value as 'asc' | 'desc'); setPage(1); }}><option value="asc">Ascending</option><option value="desc">Descending</option></select><label className="small d-flex align-items-center gap-2"><input type="checkbox" checked={missingPhotoOnly} onChange={(event) => { setMissingPhotoOnly(event.target.checked); setPage(1); }} />Missing photos</label></div></details>
      </div>
      <DataTable<Employee> rows={employees} columns={[
        { header: 'Employee', render: (employee) => <div className="d-flex align-items-center gap-3">{employee.photoUrl ? <img className="rounded-circle" style={{ width: 32, height: 32, objectFit: 'cover' }} src={getPhotoUrl(employee.photoUrl, employee.fullName || employee.employeeId)} alt="" /> : <span className="directory-initial" aria-hidden="true">{(employee.fullName || employee.employeeId).slice(0, 1).toUpperCase()}</span>}<div><Link href={`/employees/${employee.id}`} className="fw-semibold">{employee.fullName || employee.employeeId}</Link><div className="small text-secondary">{employee.employeeId}</div></div></div> },
        { header: 'Status', render: (employee) => <EmployeeStatusBadge employee={employee} /> },
        { header: 'Department', render: (employee) => employee.department || '-' },
        { header: 'Actions', render: (employee) => <div className="d-flex flex-wrap gap-3 align-items-start"><Link href={`/employees/${employee.id}`} className="btn btn-outline-secondary btn-sm">View</Link><details className="row-more"><summary>More</summary><div className="d-grid gap-2 pt-2"><Link href={`/employees/${employee.id}/edit`} className="btn btn-outline-secondary btn-sm">Edit details</Link>{employeeStatus(employee) === 'Retired' ? <span className="small text-secondary">Retired {employee.dateOfRetirement?.slice(0, 10)}</span> : <select aria-label={`Status for ${employee.employeeId}`} className="form-select form-select-sm" value={employee.isActive === false ? 'inactive' : 'active'} disabled={loadingId === employee.id} onChange={(event) => setEmployeeActive(employee, event.target.value === 'active')}><option value="active">Active</option><option value="inactive">Inactive</option></select>}</div></details></div> },
      ]} />
      <div className="d-flex justify-content-between align-items-center mt-3">
        <button className="btn btn-outline-secondary" disabled={page === 1} onClick={() => setPage(page - 1)} type="button">Previous</button>
        <span className="text-secondary small">{total} {total === 1 ? 'employee' : 'employees'} / Page {page}</span>
        <button className="btn btn-outline-secondary" disabled={page * 10 >= total} onClick={() => setPage(page + 1)} type="button">Next</button>
      </div>
    </AppShell>
  );
}
