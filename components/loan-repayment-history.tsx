'use client';

import { useEffect, useState } from 'react';
import { apiRequest } from '@/lib/api';
import type { LoanItem, LoanRepayment } from '@/lib/types';
import { Modal } from './modal';
import { AmountInput } from './amount-input';

type History = LoanItem & { payments: LoanRepayment[] };
const money = (value: string | number = 0) => Number(value).toLocaleString('en-LK', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
export function LoanRepaymentHistory({ loanId, onClose, onChanged }: { loanId: number; onClose: () => void; onChanged: () => void }) {
  const [loan, setLoan] = useState<History | null>(null);
  const [error, setError] = useState('');
  const [reload, setReload] = useState(0);
  const [editing, setEditing] = useState<LoanRepayment | null>(null);
  const [showForm, setShowForm] = useState(false);
  const [amount, setAmount] = useState('');
  const [date, setDate] = useState(new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Colombo' }));
  const [reference, setReference] = useState('');
  const [search, setSearch] = useState('');
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState('');
  const today = new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Colombo' });
  useEffect(() => {
    let current = true; setError('');
    apiRequest<History>(`/loans/general/${loanId}`).then((result) => { if (current) setLoan(result); })
      .catch((err) => { if (current) setError(err instanceof Error ? err.message : 'Unable to load repayments.'); });
    return () => { current = false; };
  }, [loanId, reload]);
  const maximum = Number(loan?.outstandingAmount || 0) + Number(editing?.amount || 0);
  async function save(event: React.FormEvent) {
    event.preventDefault(); if (busy) return;
    setBusy(true); setError(''); setNotice('');
    try {
      await apiRequest(editing ? `/loans/repayments/${editing.id}` : `/loans/general/${loanId}/repayments`, {
        method: editing ? 'PATCH' : 'POST', body: JSON.stringify({ amount, datePaid: date, reference }),
      });
      setNotice(editing ? 'Repayment corrected. The admin change log includes the previous values.' : 'Repayment recorded.');
      setShowForm(false); setEditing(null); setReload((value) => value + 1); onChanged();
    } catch (err) { setError(err instanceof Error ? err.message : 'Unable to save repayment.'); }
    finally { setBusy(false); }
  }
  let paidCents = 0;
  const rows = loan?.payments.map((payment) => { paidCents += Math.round(Number(payment.amount) * 100); return { ...payment, balance: (Math.round(Number(loan.amount) * 100) - paidCents) / 100 }; }) || [];
  const visible = rows.filter((row) => `${row.id} ${row.datePaid} ${row.amount} ${row.reference || ''} ${row.createdBy?.fullName || ''}`.toLowerCase().includes(search.toLowerCase()));
  return <Modal title="Loan & repayment history" onClose={onClose}>
    {!loan ? <p role="status">{error || 'Loading loan history...'}</p> : <>
      <div className="d-flex flex-wrap justify-content-between gap-3 mb-3"><div><h3 className="h5 mb-1">{loan.employee?.fullName || 'Employee'}</h3><p className="text-secondary small mb-0">{loan.employee?.employeeId} · {loan.loan?.loanName} · Loan #{loan.id}</p></div>
        <span className={`align-self-start badge rounded-pill text-bg-${loan.repaymentStatus === 'OVERDUE' ? 'danger' : loan.repaymentStatus === 'PAID' ? 'success' : 'primary'}`}>{loan.repaymentStatus === 'PAID' ? 'Fully repaid' : loan.repaymentStatus === 'OVERDUE' ? 'Overdue' : 'Repayment open'}</span></div>
      <div className="ledger-summary mb-4">{[['Loan issued', loan.amount], ['Repaid', loan.repaidAmount || '0'], ['Outstanding', loan.outstandingAmount || '0']].map(([label, value]) => <div key={label}><span>{label}</span><strong>LKR {money(value)}</strong></div>)}</div>
      <div className={`alert ${loan.repaymentStatus === 'OVERDUE' ? 'alert-warning' : 'alert-light border'} small`}>
        Repayment deadline: <strong>{loan.dueDate}</strong> · Repay within one year of issue.
        {loan.repaymentStatus === 'OVERDUE' ? ' This loan is overdue. You can still record late repayments.' : ''}
      </div>
      <div className="ledger-issue mb-4"><span className="ledger-event-dot" /><div><strong>Loan issued · LKR {money(loan.amount)}</strong><div className="small text-secondary">{loan.dateIssued.slice(0, 10)} · Recorded by {loan.createdBy?.fullName || 'Not recorded'}</div></div></div>
      {notice ? <div role="status" className="alert alert-success small">{notice}</div> : null}
      {error ? <div role="alert" className="alert alert-danger small">{error}</div> : null}
      <div className="d-flex flex-wrap align-items-center justify-content-between gap-3 mb-3"><h3 className="h6 fw-bold mb-0">Repayments <span className="text-secondary">({loan.payments.length})</span></h3>
        <button type="button" className="btn btn-dark btn-sm" disabled={busy || Number(loan.outstandingAmount) <= 0} onClick={() => { setEditing(null); setAmount(''); setDate(today); setReference(''); setShowForm(true); setError(''); }}>Record repayment</button></div>
      {showForm ? <form onSubmit={save} className="ledger-payment-form row g-3 mb-4">
        <div className="col-12"><h4 className="h6 mb-0">{editing ? `Correct repayment #${editing.id}` : 'Record a repayment'}</h4></div>
        <div className="col-md-6"><label className="form-label" htmlFor="repayment-amount">Amount (LKR)</label><AmountInput id="repayment-amount" label="Repayment amount" value={amount} onValueChange={setAmount} maximum={maximum} /><div className="form-text">Maximum: LKR {money(maximum)}</div></div>
        <div className="col-md-6"><label className="form-label" htmlFor="repayment-date">Date received</label><input id="repayment-date" className="form-control" type="date" required min={loan.dateIssued.slice(0, 10)} max={today} value={date} onChange={(event) => setDate(event.target.value)} /></div>
        <div className="col-12"><label className="form-label" htmlFor="repayment-reference">Receipt / reference <span className="text-secondary">(optional)</span></label><input id="repayment-reference" className="form-control" maxLength={250} value={reference} onChange={(event) => setReference(event.target.value)} /></div>
        <div className="col-12 d-flex justify-content-end gap-2"><button type="button" className="btn btn-outline-secondary" disabled={busy} onClick={() => setShowForm(false)}>Cancel</button><button type="submit" className="btn btn-primary" disabled={busy}>{busy ? 'Saving...' : editing ? 'Save correction' : 'Save repayment'}</button></div>
      </form> : null}
      <label htmlFor="repayment-search" className="visually-hidden">Search repayments</label><input id="repayment-search" type="search" className="form-control mb-3" placeholder="Search date, amount, receipt or staff name" value={search} onChange={(event) => setSearch(event.target.value)} />
      <div className="d-md-none d-grid gap-3 mb-3">{visible.map((row) => <article key={row.id} className="repayment-mobile-card">
        <div className="d-flex justify-content-between align-items-center gap-3 mb-2"><strong>{row.datePaid.slice(0, 10)}</strong><button type="button" disabled={busy} className="btn btn-sm btn-outline-secondary" onClick={() => { setEditing(row); setAmount(row.amount); setDate(row.datePaid.slice(0, 10)); setReference(row.reference || ''); setShowForm(true); setError(''); }}>Edit</button></div>
        <div className="d-flex flex-wrap justify-content-between gap-2 mb-2"><span>Repaid <strong className="text-success d-block">LKR {money(row.amount)}</strong></span><span>Balance <strong className="d-block">LKR {money(row.balance)}</strong></span></div>
        <div className="small">{row.reference || `Repayment #${row.id}`}</div><div className="small text-secondary">Recorded by {row.createdBy?.fullName || 'Not recorded'}<br />{new Date(row.createdAt).toLocaleString()}</div>
      </article>)}{!visible.length ? <p className="text-secondary small">{loan.payments.length ? 'No repayments match this search.' : 'No repayments yet. Record the first payment above.'}</p> : null}</div>
      <div className="table-responsive d-none d-md-block"><table className="table align-middle ledger-table"><thead><tr><th>Date received</th><th className="text-end">Repaid (LKR)</th><th className="text-end">Balance (LKR)</th><th>Receipt / recorded by</th><th><span className="visually-hidden">Actions</span></th></tr></thead>
        <tbody>{visible.map((row) => <tr key={row.id}><td>{row.datePaid.slice(0, 10)}<div className="small text-secondary">#{row.id}</div></td><td className="text-end fw-semibold text-success">{money(row.amount)}</td><td className="text-end">{money(row.balance)}</td><td><div>{row.reference || 'No reference'}</div><div className="small text-secondary">{row.createdBy?.fullName || 'Not recorded'} · entered {new Date(row.createdAt).toLocaleString()}</div></td><td><button type="button" disabled={busy} className="btn btn-sm btn-outline-secondary" onClick={() => { setEditing(row); setAmount(row.amount); setDate(row.datePaid.slice(0, 10)); setReference(row.reference || ''); setShowForm(true); setError(''); }}>Edit</button></td></tr>)}
        {!visible.length ? <tr><td colSpan={5} className="text-center text-secondary py-4">{loan.payments.length ? 'No repayments match this search.' : 'No repayments yet. Record the first payment above.'}</td></tr> : null}</tbody></table></div>
      <p className="small text-secondary mb-0">Both staff and admins can view this history. Corrections save immediately and appear in the admin change log.</p>
    </>}
  </Modal>;
}
