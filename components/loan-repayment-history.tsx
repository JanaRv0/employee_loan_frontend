'use client';

import { Fragment, useEffect, useState } from 'react';
import { apiRequest } from '@/lib/api';
import type { LoanItem, LoanRepayment } from '@/lib/types';
import { ReportButton } from './report-button';
import { repaymentReport } from '@/lib/print-report';
import { Modal } from './modal';
import { AmountInput } from './amount-input';

type History = LoanItem & { payments: LoanRepayment[] };
const money = (value: string | number = 0) => Number(value).toLocaleString('en-LK', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const dateLabel = (value: string) => new Date(`${value.slice(0, 10)}T00:00:00`).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
export function LoanRepaymentHistory({ loanId, onClose, onChanged, startWithPayment = false }: { loanId: number; onClose: () => void; onChanged: () => void; startWithPayment?: boolean }) {
  const [loan, setLoan] = useState<History | null>(null);
  const [error, setError] = useState('');
  const [reload, setReload] = useState(0);
  const [editing, setEditing] = useState<LoanRepayment | null>(null);
  const [showForm, setShowForm] = useState(startWithPayment);
  const [historyOpen, setHistoryOpen] = useState(!startWithPayment);
  const [detailId, setDetailId] = useState<number | null>(null);
  const [amount, setAmount] = useState('');
  const today = new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Colombo' });
  const [date, setDate] = useState(today);
  const [reference, setReference] = useState('');
  const [search, setSearch] = useState('');
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState('');
  useEffect(() => {
    let current = true; setError('');
    apiRequest<History>(`/loans/general/${loanId}`).then((result) => { if (current) setLoan(result); })
      .catch((err) => { if (current) setError(err instanceof Error ? err.message : 'Unable to load payments.'); });
    return () => { current = false; };
  }, [loanId, reload]);
  const paid = !!loan && Number(loan.outstandingAmount) <= 0;
  const maximum = Number(loan?.outstandingAmount || 0) + Number(editing?.amount || 0);
  async function save(event: React.FormEvent) {
    event.preventDefault(); if (busy) return;
    setBusy(true); setError(''); setNotice('');
    try {
      await apiRequest(editing ? `/loans/repayments/${editing.id}` : `/loans/general/${loanId}/repayments`, {
        method: editing ? 'PATCH' : 'POST', body: JSON.stringify({ amount, datePaid: date, reference }),
      });
      setNotice(editing ? 'Payment updated.' : 'Payment recorded.');
      setShowForm(false); setHistoryOpen(false); setDetailId(null); setEditing(null); setReload((value) => value + 1); onChanged();
    } catch (err) { setError(err instanceof Error ? err.message : 'Unable to save payment.'); }
    finally { setBusy(false); }
  }
  function edit(payment: LoanRepayment) {
    setEditing(payment); setAmount(payment.amount); setDate(payment.datePaid.slice(0, 10));
    setReference(payment.reference || ''); setShowForm(true); setHistoryOpen(false); setError(''); setNotice('');
  }
  function record() {
    setEditing(null); setAmount(''); setDate(today); setReference(''); setShowForm(true); setHistoryOpen(false); setError(''); setNotice('');
  }
  let paidCents = 0;
  const rows = loan?.payments.map((payment) => { paidCents += Math.round(Number(payment.amount) * 100); return { ...payment, balance: (Math.round(Number(loan.amount) * 100) - paidCents) / 100 }; }) || [];
  const visible = rows.filter((row) => `${row.datePaid} ${row.amount} ${row.reference || ''} ${row.createdBy?.fullName || ''}`.toLowerCase().includes(search.toLowerCase()));
  function details(payment: LoanRepayment) {
    return <div className="payment-extra"><div>{payment.reference ? `Receipt: ${payment.reference}` : 'No receipt reference'}</div><div className="text-secondary small">Recorded by {payment.createdBy?.fullName || 'Not recorded'} / {new Date(payment.createdAt).toLocaleString()}</div><button type="button" className="btn btn-outline-secondary btn-sm mt-2" disabled={busy} onClick={() => edit(payment)}>Edit payment</button></div>;
  }
  return <Modal compact title={paid ? 'Loan history' : showForm ? 'Record payment' : 'Loan details'} onClose={onClose}>
    {!loan ? <p role="status">{error || 'Loading...'}</p> : <>
      <div className="mb-3"><ReportButton options={[{ label: "Loan repayment statement", load: async () => repaymentReport(loan) }]} /></div>
      <h3 className="h5 mb-1">{loan.employee?.fullName || loan.employee?.employeeId}</h3>
      <p className="small text-secondary mb-3">{loan.employee?.employeeId} / {loan.loan?.loanName}</p>
      <div className="payment-balance mb-3"><div><span className="small text-secondary">{paid ? 'Loan amount' : 'Amount due'}</span><strong className="d-block fs-4">LKR {money(paid ? loan.amount : loan.outstandingAmount || 0)}</strong></div><div className="text-end">{paid ? <span className="badge text-bg-success">Fully paid</span> : <><div className="small">Due {loan.dueDate ? dateLabel(loan.dueDate) : '-'}</div>{loan.repaymentStatus === 'OVERDUE' ? <span className="badge text-bg-danger">Overdue</span> : null}</>}</div></div>
      <details className="compact-disclosure mb-3"><summary>Loan details</summary><div className="small text-secondary pt-2">Loan amount: LKR {money(loan.amount)} / Repaid: LKR {money(loan.repaidAmount || 0)}<br />Issued {dateLabel(loan.dateIssued)} / {loan.createdBy?.fullName || 'Recorder not available'}</div></details>
      {notice ? <p role="status" className="small text-success mb-3">{notice}</p> : null}
      {error ? <p role="alert" className="text-danger small">{error}</p> : null}
      {!paid && !showForm ? <button type="button" className="btn btn-primary mb-3" disabled={busy} onClick={record}>Record payment</button> : null}
      {showForm && (!paid || editing) ? <form onSubmit={save} className="row g-3 mb-4">
        <div className="col-sm-6"><label className="form-label" htmlFor="repayment-amount">Amount (LKR)</label><AmountInput id="repayment-amount" label="Repayment amount" value={amount} onValueChange={setAmount} maximum={maximum} /></div>
        <div className="col-sm-6"><label className="form-label" htmlFor="repayment-date">Date received</label><input id="repayment-date" className="form-control" type="date" required min={loan.dateIssued.slice(0, 10)} max={today} value={date} onChange={(event) => setDate(event.target.value)} /></div>
        <div className="col-12"><details className="compact-disclosure" open={reference ? true : undefined}><summary>Add receipt reference</summary><label className="visually-hidden" htmlFor="repayment-reference">Receipt / reference</label><input id="repayment-reference" className="form-control mt-2" maxLength={250} value={reference} onChange={(event) => setReference(event.target.value)} /></details></div>
        <div className="col-12 d-flex justify-content-end gap-2"><button type="button" className="btn btn-outline-secondary" disabled={busy} onClick={() => { setShowForm(false); setEditing(null); }}>Cancel</button><button type="submit" className="btn btn-primary" disabled={busy || maximum <= 0}>{busy ? 'Saving...' : editing ? 'Save correction' : 'Save payment'}</button></div>
      </form> : null}
      <details className="compact-disclosure payment-history-section" open={historyOpen} onToggle={(event) => setHistoryOpen(event.currentTarget.open)}><summary>Payment history ({loan.payments.length})</summary>
        {loan.payments.length > 5 ? <><label htmlFor="repayment-search" className="visually-hidden">Search payments</label><input id="repayment-search" type="search" className="form-control my-3" placeholder="Search payments" value={search} onChange={(event) => setSearch(event.target.value)} /></> : null}
        <div className="table-responsive d-none d-md-block mt-2"><table className="table align-middle mb-0"><thead><tr><th>Date</th><th className="text-end">Paid (LKR)</th><th className="text-end">Balance (LKR)</th><th /></tr></thead><tbody>{visible.map((row) => <Fragment key={row.id}><tr><td>{dateLabel(row.datePaid)}</td><td className="text-end fw-semibold">{money(row.amount)}</td><td className="text-end">{money(row.balance)}</td><td className="text-end"><button type="button" className="btn btn-link btn-sm" aria-expanded={detailId === row.id} onClick={() => setDetailId(detailId === row.id ? null : row.id)}>Details</button></td></tr>{detailId === row.id ? <tr><td colSpan={4}>{details(row)}</td></tr> : null}</Fragment>)}</tbody></table></div>
        <div className="d-md-none mt-3">{visible.map((row) => <article key={row.id} className="repayment-mobile-card mb-2"><div className="d-flex align-items-center justify-content-between"><strong className="small">{dateLabel(row.datePaid)}</strong><button type="button" className="btn btn-link btn-sm" aria-expanded={detailId === row.id} onClick={() => setDetailId(detailId === row.id ? null : row.id)}>Details</button></div><div className="d-flex justify-content-between small mt-2"><span>Paid <strong className="d-block">LKR {money(row.amount)}</strong></span><span>Balance <strong className="d-block">LKR {money(row.balance)}</strong></span></div>{detailId === row.id ? details(row) : null}</article>)}</div>
        {!visible.length ? <p className="small text-secondary mt-3 mb-0">{loan.payments.length ? 'No matching payments.' : 'No payments yet.'}</p> : null}
      </details>
    </>}
  </Modal>;
}
