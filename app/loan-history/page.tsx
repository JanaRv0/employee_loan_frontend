'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { AppShell } from '@/components/app-shell';
import { DeathLoanHistory } from '@/components/death-loan-history';
import { LoanRepaymentHistory } from '@/components/loan-repayment-history';
import { apiRequest } from '@/lib/api';
import { getAuthUser } from '@/lib/auth';

interface Transaction {
  id: string;
  kind: 'LOAN_ISSUED' | 'GRANT_PAYMENT' | 'LOAN_REPAYMENT';
  recordId: number;
  loanId: number;
  amount: string;
  date: string;
  recordedAt: string;
  benefitName: string;
  reference: string | null;
  openingBalance: boolean;
  employee: { id: number; fullName: string | null; employeeId: string };
  recordedBy: { id: number; fullName: string | null } | null;
}
const categories = [['all', 'All transactions'], ['given', 'Loans & grants given'], ['grants', 'Funeral & death-fund payments'], ['repayments', 'Loan repayments']];
const money = (amount: string) => Number(amount).toLocaleString('en-LK', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

export default function LoanHistoryPage() {
  const router = useRouter();
  const [allowed, setAllowed] = useState(false);
  const [category, setCategory] = useState('all');
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [rows, setRows] = useState<Transaction[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [selected, setSelected] = useState<Transaction | null>(null);
  const [reload, setReload] = useState(0);
  useEffect(() => {
    const user = getAuthUser();
    if (!user) { router.replace('/login'); return; }
    if (user.role !== 'ADMIN') { router.replace('/dashboard'); return; }
    setAllowed(true);
  }, [router]);
  useEffect(() => {
    if (!allowed) return;
    let current = true; setLoading(true); setError(''); setRows([]);
    const timer = setTimeout(() => {
      apiRequest<{ data: Transaction[]; meta: { total: number } }>(`/loans/history?${new URLSearchParams({ category, search, page: String(page) })}`)
        .then((result) => { if (current) { setRows(result.data); setTotal(result.meta.total); } })
        .catch((err) => { if (current) setError(err instanceof Error ? err.message : 'Unable to load loan history.'); })
        .finally(() => { if (current) setLoading(false); });
    }, 200);
    return () => { current = false; clearTimeout(timer); };
  }, [allowed, category, search, page, reload]);
  if (!allowed) return null;
  return <AppShell>
    <div className="mb-4"><div className="text-uppercase text-secondary small fw-semibold">Administration</div><h1 className="page-title fw-bold mb-1">Loan History</h1><p className="text-secondary mb-0">Loans and grants given, funeral and death-fund payments, and loan repayments received.</p></div>
    <div className="ledger-tabs mb-3" role="group" aria-label="History category">{categories.map(([value, label]) => <button key={value} type="button" className={`btn ${category === value ? 'btn-dark' : 'btn-outline-secondary'}`} aria-pressed={category === value} onClick={() => { setCategory(value); setPage(1); }}>{label}</button>)}</div>
    <label className="visually-hidden" htmlFor="history-search">Search loan history</label><input id="history-search" className="form-control mb-3" type="search" placeholder="Search employee, loan type, staff name, receipt or certificate" value={search} onChange={(event) => { setSearch(event.target.value); setPage(1); }} />
    {error ? <div className="alert alert-danger" role="alert">{error}</div> : null}
    <div className="panel-card p-3 table-responsive"><table className="table align-middle mb-0"><thead><tr><th>Date</th><th>Employee / benefit</th><th>Transaction</th><th className="text-end">Amount (LKR)</th><th>Recorded by</th><th>Reference</th><th><span className="visually-hidden">History</span></th></tr></thead><tbody>
      {rows.map((row) => <tr key={row.id}>
        <td>{row.openingBalance ? <span className="small text-secondary">Individual dates unavailable</span> : row.date}<div className="small text-secondary">{row.openingBalance ? 'Imported opening balance' : `Entered ${new Date(row.recordedAt).toLocaleDateString()}`}</div></td>
        <td><div className="fw-semibold">{row.employee.fullName || row.employee.employeeId}</div><div className="small text-secondary">{row.employee.employeeId} / {row.benefitName} #{row.loanId}</div></td>
        <td><span className={`badge ${row.kind === 'LOAN_REPAYMENT' ? 'text-bg-success' : 'text-bg-light'}`}>{row.kind === 'LOAN_ISSUED' ? 'Loan given' : row.kind === 'GRANT_PAYMENT' ? row.openingBalance ? 'Earlier grant payments' : 'Grant / fund payment' : 'Repayment received'}</span><div className="small text-secondary mt-1">{row.kind === 'LOAN_REPAYMENT' ? 'Received from employee' : 'Given to employee / family'}</div></td>
        <td className="text-end fw-semibold">{money(row.amount)}</td><td>{row.recordedBy?.fullName || 'Not recorded'}</td><td className="small">{row.reference || '-'}</td>
        <td><button type="button" className="btn btn-sm btn-outline-secondary" onClick={() => setSelected(row)}>View history</button></td>
      </tr>)}
      {!rows.length ? <tr><td colSpan={7} className="text-center text-secondary py-4">{loading ? 'Loading transactions...' : 'No transactions match this view.'}</td></tr> : null}
    </tbody></table></div>
    <div className="d-flex justify-content-between align-items-center gap-3 mt-3"><span className="small text-secondary">{total} transactions</span><div className="d-flex align-items-center gap-2"><button className="btn btn-outline-secondary btn-sm" disabled={loading || page <= 1} onClick={() => setPage(page - 1)}>Previous</button><span className="small">{page}</span><button className="btn btn-outline-secondary btn-sm" disabled={loading || page * 25 >= total} onClick={() => setPage(page + 1)}>Next</button></div></div>
    <p className="small text-secondary mt-3">Funeral grants and death funds are benefits paid out; they do not require repayment. Earlier benefit totals appear as opening balances when individual payment dates were not stored.</p>
    {selected?.kind === 'GRANT_PAYMENT' ? <DeathLoanHistory loanId={selected.loanId} onClose={() => setSelected(null)} onChanged={() => setReload((value) => value + 1)} /> : selected ? <LoanRepaymentHistory loanId={selected.loanId} onClose={() => setSelected(null)} onChanged={() => setReload((value) => value + 1)} /> : null}
  </AppShell>;
}
