'use client';

import Link from 'next/link';
import { Suspense, useEffect, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import { AppShell } from '@/components/app-shell';
import { apiRequest } from '@/lib/api';
import type { Employee } from '@/lib/types';

function RetirementsContent() {
  const params = useSearchParams();
  const currentYear = new Intl.DateTimeFormat('en', { timeZone: 'Asia/Colombo', year: 'numeric' }).format(new Date());
  const [year, setYear] = useState(params.get('year') || currentYear);
  const [inputYear, setInputYear] = useState(year);
  const [page, setPage] = useState(1);
  const [employees, setEmployees] = useState<Employee[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  useEffect(() => {
    let active = true; setLoading(true); setError('');
    apiRequest<{ data: Employee[]; meta: { total: number } }>(`/dashboard/retirements?year=${encodeURIComponent(year)}&page=${page}`)
      .then((result) => { if (active) { setEmployees(result.data); setTotal(result.meta.total); } })
      .catch((error) => { if (active) setError(error instanceof Error ? error.message : 'Unable to load retiring employees.'); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [year, page]);
  return <AppShell>
    <div className="d-flex flex-wrap justify-content-between align-items-center gap-3 mb-4"><div><h1 className="page-title fw-bold mb-1">Retiring Employees</h1><p className="text-secondary mb-0">{total} employees retiring in {year}</p></div><Link href="/dashboard" className="btn btn-outline-secondary">Back to dashboard</Link></div>
    <form className="d-flex align-items-end gap-2 mb-4" onSubmit={(event) => { event.preventDefault(); setYear(inputYear); setPage(1); }}><div><label className="form-label" htmlFor="retirement-year">Retirement year</label><input id="retirement-year" className="form-control" style={{ width: 140 }} type="number" min="1900" max="9998" required value={inputYear} onChange={(event) => setInputYear(event.target.value)} /></div><button className="btn btn-dark" type="submit" disabled={loading}>View</button></form>
    {error ? <p className="text-danger" role="alert">{error}</p> : null}
    <div className="panel-card p-3 table-responsive"><table className="table align-middle mb-0"><thead><tr><th>Employee Number</th><th>Name</th><th>Retirement Date</th><th>Faculty</th><th>Department</th></tr></thead><tbody>
      {employees.map((employee) => <tr key={employee.id}><td><Link href={`/employees/${employee.id}`} className="fw-semibold">{employee.employeeId}</Link></td><td>{employee.fullName || 'Not recorded'}</td><td>{employee.dateOfRetirement?.slice(0, 10)}</td><td>{employee.faculty || 'Not recorded'}</td><td>{employee.department || 'Not recorded'}</td></tr>)}
      {!employees.length ? <tr><td className="text-center text-secondary py-4" colSpan={5}>{loading ? 'Loading...' : 'No employees retire in this year.'}</td></tr> : null}
    </tbody></table></div>
    <div className="d-flex justify-content-end align-items-center gap-2 mt-3"><button className="btn btn-outline-secondary btn-sm" type="button" disabled={loading || page === 1} onClick={() => setPage(page - 1)}>Previous</button><span className="small">{page}</span><button className="btn btn-outline-secondary btn-sm" type="button" disabled={loading || page * 25 >= total} onClick={() => setPage(page + 1)}>Next</button></div>
  </AppShell>;
}

export default function RetirementsPage() {
  return <Suspense fallback={<p className="p-4">Loading retiring employees...</p>}><RetirementsContent /></Suspense>;
}
