'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { ReportButton } from '@/components/report-button';
import { allReportPages, loanReport } from '@/lib/print-report';
import { AppShell } from '@/components/app-shell';
import { LoanRepaymentHistory } from '@/components/loan-repayment-history';
import { apiRequest } from '@/lib/api';
import { getAuthUser } from '@/lib/auth';
import type { LoanItem } from '@/lib/types';

const money = (amount: string | number = 0) => Number(amount).toLocaleString('en-LK', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
export default function LoanRepaymentsPage() {
  const router = useRouter();
  const [allowed, setAllowed] = useState(false);
  const [rows, setRows] = useState<LoanItem[]>([]);
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState('all');
  const [page, setPage] = useState(1);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [selected, setSelected] = useState<{ id: number; record: boolean } | null>(null);
  const [reload, setReload] = useState(0);
  useEffect(() => { if (!getAuthUser()) router.replace('/login'); else setAllowed(true); }, [router]);
  useEffect(() => {
    if (!allowed) return;
    let current = true; setLoading(true); setError(''); setRows([]);
    const timer = setTimeout(() => {
      apiRequest<{ data: LoanItem[]; meta: { total: number } }>(`/loans/outstanding?${new URLSearchParams({ search, status, page: String(page) })}`)
        .then((result) => { if (current) { setRows(result.data); setTotal(result.meta.total); } })
        .catch((err) => { if (current) setError(err instanceof Error ? err.message : 'Unable to load loans.'); })
        .finally(() => { if (current) setLoading(false); });
    }, 200);
    return () => { current = false; clearTimeout(timer); };
  }, [allowed, search, status, page, reload]);
  if (!allowed) return null;
  return <AppShell>
    <div className="mb-4"><h1 className="page-title fw-bold mb-1">Loan Repayments</h1><p className="text-secondary mb-0">Choose an employee to record a payment.</p></div>
    <div className="report-toolbar mb-4"><div><strong>Outstanding loan report</strong><span>Current balances for the selected status and search</span></div><ReportButton options={[{ label: 'Outstanding loans', load: async () => loanReport(await allReportPages<LoanItem>(`/loans/outstanding?status=${status}&search=${encodeURIComponent(search)}`), `Outstanding loans - ${status}${search ? ` - Search: ${search}` : ''}`) }]} /></div>
    <div className="d-flex flex-wrap gap-3 mb-3"><div className="flex-grow-1"><label className="visually-hidden" htmlFor="due-search">Find employee</label><input id="due-search" type="search" className="form-control" placeholder="Search name, employee number or NIC" value={search} onChange={(event) => { setSearch(event.target.value); setPage(1); }} /></div>
      <select className="form-select w-auto" aria-label="Loan status" value={status} onChange={(event) => { setStatus(event.target.value); setPage(1); }}><option value="all">All outstanding</option><option value="overdue">Overdue</option></select></div>
    {error ? <p role="alert" className="text-danger">{error}</p> : null}
    <div className="panel-card p-3 table-responsive"><table className="table align-middle mb-0"><thead><tr><th>Employee</th><th>Loan</th><th className="text-end">Amount due (LKR)</th><th>Due date</th><th><span className="visually-hidden">Actions</span></th></tr></thead><tbody>
      {rows.map((row) => <tr key={row.id}><td><strong>{row.employee?.fullName || row.employee?.employeeId}</strong><div className="small text-secondary">{row.employee?.employeeId}</div></td><td>{row.loan?.loanName}</td><td className="text-end fw-bold">{money(row.outstandingAmount)}</td><td>{row.dueDate}{row.repaymentStatus === 'OVERDUE' ? <div><span className="badge text-bg-danger">Overdue</span></div> : null}</td><td><div className="d-flex flex-wrap gap-2"><button type="button" className="btn btn-primary btn-sm" onClick={() => setSelected({ id: row.id, record: true })}>Record payment</button><button type="button" className="btn btn-outline-secondary btn-sm" onClick={() => setSelected({ id: row.id, record: false })}>History</button></div></td></tr>)}
      {!rows.length ? <tr><td colSpan={5} className="text-center text-secondary py-4">{loading ? 'Loading...' : search ? 'No matching loans.' : status === 'overdue' ? 'No overdue loans.' : 'No outstanding loans.'}</td></tr> : null}
    </tbody></table></div>
    <div className="d-flex justify-content-between align-items-center gap-3 mt-3"><span className="small text-secondary">{total} outstanding loans</span><div className="d-flex align-items-center gap-2"><button className="btn btn-outline-secondary btn-sm" disabled={loading || page <= 1} onClick={() => setPage(page - 1)}>Previous</button><span className="small">{page}</span><button className="btn btn-outline-secondary btn-sm" disabled={loading || page * 25 >= total} onClick={() => setPage(page + 1)}>Next</button></div></div>
    {selected ? <LoanRepaymentHistory key={selected.id} loanId={selected.id} startWithPayment={selected.record} onClose={() => setSelected(null)} onChanged={() => setReload((value) => value + 1)} /> : null}
  </AppShell>;
}
