'use client';

import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';
import { AppShell } from '@/components/app-shell';
import { ActionMenu } from '@/components/action-menu';
import { FeedbackToast } from '@/components/feedback-toast';
import { apiRequest } from '@/lib/api';
import type { Employee } from '@/lib/types';
import { employeeStatus } from '@/lib/employee-status';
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
  const [loading, setLoading] = useState(true);
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [revision, setRevision] = useState(0);
  const filters = useRef<HTMLDivElement>(null);
  const [loadingId, setLoadingId] = useState<number | null>(null);

  useEffect(() => {
    let current = true; setLoading(true); setError('');
    const params = new URLSearchParams({ search: query, status, page: String(page), limit: '10', sortBy, sortOrder });
    if (missingPhotoOnly) params.append('missingPhoto', 'true');
    const timer = setTimeout(() => {
      apiRequest<{ data: Employee[]; meta: { total: number } }>(`/employees?${params}`)
        .then((result) => { if (current) { setEmployees(result.data); setTotal(result.meta.total); if (page > Math.max(1, Math.ceil(result.meta.total / 10))) setPage(Math.max(1, Math.ceil(result.meta.total / 10))); } })
        .catch((err) => { if (current) { setEmployees([]); setError(err instanceof Error ? err.message : 'Unable to load employees.'); } })
        .finally(() => { if (current) setLoading(false); });
    }, 200);
    return () => { current = false; clearTimeout(timer); };
  }, [query, status, page, sortBy, sortOrder, missingPhotoOnly, revision]);

  async function setEmployeeActive(employee: Employee, isActive: boolean) {
    setLoadingId(employee.id); setError(''); setSuccess('');
    try {
      await apiRequest(`/employees/${employee.id}/status`, { method: 'PATCH', body: JSON.stringify({ isActive }) });
      setEmployees((current) => current.map((row) => row.id === employee.id ? { ...row, isActive } : row));
      setSuccess(`Employee marked ${isActive ? 'Active' : 'Inactive'}.`);
      setRevision((value) => value + 1);
    } catch (err) { setError(err instanceof Error ? err.message : 'Unable to update employee status.'); }
    finally { setLoadingId(null); }
  }

  useEffect(() => {
    if (!filtersOpen) return;
    const dismiss = (event: PointerEvent) => { if (!filters.current?.contains(event.target as Node)) setFiltersOpen(false); };
    const escape = (event: KeyboardEvent) => { if (event.key === 'Escape') { setFiltersOpen(false); filters.current?.querySelector('button')?.focus(); } };
    document.addEventListener('pointerdown', dismiss); document.addEventListener('keydown', escape);
    return () => { document.removeEventListener('pointerdown', dismiss); document.removeEventListener('keydown', escape); };
  }, [filtersOpen]);
  const first = total ? (page - 1) * 10 + 1 : 0;
  const last = Math.min(page * 10, total);
  const filterCount = Number(missingPhotoOnly) + Number(sortBy !== 'fullName' || sortOrder !== 'asc');
  return <AppShell>
    <FeedbackToast message={error} onClose={() => setError('')} />
    <FeedbackToast message={success} variant="success" onClose={() => setSuccess('')} />
    <section className="employee-directory">
      <header className="directory-heading"><div className="directory-title"><h1>Employees</h1><span className="directory-count">{total.toLocaleString()}</span></div>
        <Link href="/employees/new" className="directory-add"><svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true"><path d="M12 5v14M5 12h14" /></svg>Add employee</Link>
      </header>
      <div className="directory-card">
        <div className="directory-toolbar">
          <div className="directory-search"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true"><circle cx="10.5" cy="10.5" r="6.5" /><path d="m16 16 4.5 4.5" /></svg><input aria-label="Search employees" type="search" placeholder="Search name, number or NIC" value={query} onChange={(event) => { setQuery(event.target.value); setPage(1); }} /></div>
          <div className="directory-status-tabs" role="group" aria-label="Employee status">{[['all', 'All employees'], ['active', 'Active'], ['inactive', 'Inactive'], ['retired', 'Retired']].map(([value, label]) => <button key={value} type="button" aria-pressed={status === value} className={status === value ? 'selected' : ''} onClick={() => { setStatus(value); setPage(1); }}>{label}</button>)}</div>
          <div className="directory-filters" ref={filters}><button type="button" className={`directory-filter-button${filtersOpen || filterCount ? ' selected' : ''}`} aria-label="Filters" aria-expanded={filtersOpen} aria-controls={filtersOpen ? 'directory-filter-panel' : undefined} onClick={() => setFiltersOpen(!filtersOpen)}><svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" aria-hidden="true"><path d="M4 7h16M4 17h16" /><circle cx="9" cy="7" r="3" fill="white" /><circle cx="15" cy="17" r="3" fill="white" /></svg><span>Filters</span>{filterCount ? <b>{filterCount}</b> : null}</button>
            {filtersOpen ? <div id="directory-filter-panel" className="directory-filter-panel"><div className="directory-filter-title">Display options<button type="button" onClick={() => { setSortBy('fullName'); setSortOrder('asc'); setMissingPhotoOnly(false); setPage(1); }}>Reset</button></div><label>Sort by<select aria-label="Sort employees by" value={sortBy} onChange={(event) => { setSortBy(event.target.value); setPage(1); }}><option value="fullName">Name</option><option value="employeeId">Employee number</option><option value="department">Department</option><option value="faculty">Faculty</option><option value="dateOfAppointment">Join date</option></select></label><label>Order<select aria-label="Sort direction" value={sortOrder} onChange={(event) => { setSortOrder(event.target.value as 'asc' | 'desc'); setPage(1); }}><option value="asc">A to Z</option><option value="desc">Z to A</option></select></label><label className="directory-photo-filter"><input type="checkbox" checked={missingPhotoOnly} onChange={(event) => { setMissingPhotoOnly(event.target.checked); setPage(1); }} />Missing photos only</label></div> : null}
          </div>
        </div>
        <div className="directory-table-scroll"><table className="directory-table" aria-label="Employees" aria-busy={loading}>
          <thead><tr><th>Employee</th><th className="directory-department">Department</th><th>Status</th><th>Actions</th></tr></thead>
          <tbody>{employees.map((employee) => {
            const currentStatus = employeeStatus(employee);
            const initials = (employee.fullName || employee.employeeId).split(/\s+/).filter(Boolean).map((part) => part[0]).filter(Boolean);
            return <tr key={employee.id}>
              <td><div className="directory-person"><span className={`directory-avatar tone-${employee.id % 4}`} aria-hidden="true">{initials.length > 1 ? initials[0] + initials[initials.length - 1] : initials[0]}{employee.photoUrl ? <img src={getPhotoUrl(employee.photoUrl, employee.fullName || employee.employeeId)} alt="" onError={(event) => { event.currentTarget.style.display = 'none'; }} /> : null}</span><div className="directory-identity"><Link href={`/employees/${employee.id}`}>{employee.fullName || employee.employeeId}</Link><span>#{employee.employeeId}{employee.phoneNumber ? ` / ${employee.phoneNumber}` : ""}</span></div></div></td>
              <td className="directory-department">{employee.department ? <span className="directory-department-name">{employee.department}<small className="d-block text-secondary">{employee.faculty || employee.designation?.replaceAll("_", " ") || ""}</small></span> : <span className="directory-not-set">Not added</span>}</td>
              <td><span className={`directory-status status-${currentStatus.toLowerCase()}`}><i aria-hidden="true" />{currentStatus}</span></td>
              <td className="directory-row-actions"><div className="table-actions"><Link className="btn btn-primary btn-sm" href={`/employees/${employee.id}`}>View profile</Link><Link className="btn btn-outline-secondary btn-sm" href={`/employees/${employee.id}/edit`}>Edit</Link><ActionMenu label={`Actions for ${employee.fullName || employee.employeeId}`} items={[
                { label: 'View profile', href: `/employees/${employee.id}` },
                { label: 'Edit employee', href: `/employees/${employee.id}/edit` },
                ...(currentStatus !== 'Retired' ? [{ label: employee.isActive === false ? 'Set active' : 'Set inactive', disabled: loadingId === employee.id, onSelect: () => setEmployeeActive(employee, employee.isActive === false) }] : []),
              ]} /></div></td>
            </tr>;
          })}{!employees.length ? <tr><td colSpan={4}><div className="directory-empty" role="status"><svg width="36" height="36" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.4" aria-hidden="true"><circle cx="9" cy="8" r="3" /><path d="M3 21v-2a6 6 0 0 1 12 0v2M16 5a3 3 0 0 1 0 6M18 15a5 5 0 0 1 3 4v2" /></svg><strong>{loading ? 'Loading employees...' : 'No employees found'}</strong>{!loading && (query || status !== 'all' || missingPhotoOnly) ? <button type="button" onClick={() => { setQuery(''); setStatus('all'); setMissingPhotoOnly(false); setPage(1); }}>Clear filters</button> : null}</div></td></tr> : null}</tbody>
        </table></div>
        <footer className="directory-footer"><span>{first} - {last} of {total.toLocaleString()} employees</span><div><button type="button" disabled={loading || page <= 1} onClick={() => setPage(page - 1)} aria-label="Previous page"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true"><path d="m14 6-6 6 6 6" /></svg></button><span className="directory-page-number">{page}</span><button type="button" disabled={loading || page * 10 >= total} onClick={() => setPage(page + 1)} aria-label="Next page"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true"><path d="m10 6 6 6-6 6" /></svg></button></div></footer>
      </div>
    </section>
  </AppShell>;
}
