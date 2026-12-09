'use client';

import { useEffect, useId, useRef, useState } from 'react';
import { apiRequest } from '@/lib/api';
import { ReportButton } from './report-button';
import { reportMoney } from '@/lib/print-report';
import { AmountInput } from './amount-input';
import { getAuthUser } from '@/lib/auth';
import type { DeathLoanPayment, LoanItem } from '@/lib/types';

export function DeathLoanHistory({ loanId, onClose, onChanged }: { loanId: number; onClose: () => void; onChanged?: () => void }) {
  const [loan, setLoan] = useState<(LoanItem & { payments: DeathLoanPayment[] }) | null>(null);
  const [error, setError] = useState('');
  const [isAdmin, setIsAdmin] = useState(false);
  const [reload, setReload] = useState(0);
  const [editing, setEditing] = useState<DeathLoanPayment | null>(null);
  const [editAmount, setEditAmount] = useState('');
  const [editDate, setEditDate] = useState('');
  const [editError, setEditError] = useState('');
  const [busy, setBusy] = useState(false);
  useEffect(() => { setIsAdmin(!!getAuthUser()); }, []);
  async function savePayment(event: React.FormEvent) {
    event.preventDefault(); if (!editing || busy) return;
    setBusy(true); setEditError('');
    try {
      await apiRequest(`/loans/death-payments/${editing.id}`, { method: 'PATCH', body: JSON.stringify({ amount: editAmount, datePaid: editDate }) });
      setEditing(null); setReload((value) => value + 1); onChanged?.();
    } catch (error) { setEditError(error instanceof Error ? error.message : 'Unable to save payment.'); }
    finally { setBusy(false); }
  }
  const dialog = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  useEffect(() => {
    const element = dialog.current;
    const previousOverflow = document.body.style.overflow;
    element?.showModal();
    document.body.style.overflow = 'hidden';
    return () => { element?.close(); document.body.style.overflow = previousOverflow; };
  }, []);
  useEffect(() => {
    let active = true;
    setLoan(null); setError('');
    apiRequest<LoanItem & { payments: DeathLoanPayment[] }>(`/loans/death/${loanId}`)
      .then((result) => { if (active) setLoan(result); })
      .catch((err) => { if (active) setError(err instanceof Error ? err.message : 'Unable to load payment history.'); });
    return () => { active = false; };
  }, [loanId, reload]);
  const money = (amount: string | number) => Number(amount).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  let running = 0;
  return <dialog ref={dialog} className="death-history-dialog compact-modal" aria-labelledby={titleId}
    onCancel={(event) => { event.preventDefault(); onClose(); }}
    onClick={(event) => { if (event.target === event.currentTarget) onClose(); }}>
    <section className="p-4">
    <div className="d-flex align-items-center justify-content-between gap-3 mb-3">
      <h2 id={titleId} className="h5 fw-bold mb-0">Benefit — Payment history</h2>
      <button className="btn btn-outline-secondary btn-sm" onClick={onClose} type="button">Close history</button>
    </div>
    {error ? <p className="text-danger" role="alert">{error}</p> : !loan ? <p role="status">Loading payments...</p> : <>
      <div className="mb-3"><ReportButton options={[{ label: 'Benefit payment history', load: async () => ({ title: `Benefit #${loan.id} - Payment history`, subtitle: `${loan.employee?.fullName || ''} / ${loan.employee?.employeeId || ''} / ${loan.fundingType?.fundingName || ''}`, summary: [['Disbursed (LKR)', reportMoney(loan.amount)], ['Remaining payable (LKR)', reportMoney(loan.dueAmount || 0)]], columns: ['Date', 'Entry', 'Amount (LKR)', 'Recorded by'], rows: loan.payments.map(payment => [payment.entryType === 'LEGACY_BALANCE' ? 'Individual dates unavailable' : payment.datePaid.slice(0, 10), payment.entryType === 'LEGACY_BALANCE' ? 'Earlier payments / opening balance' : 'Payment', reportMoney(payment.amount), payment.createdBy?.fullName || 'Not recorded']) }) }]} /></div>
      <p>{loan.employee?.fullName || loan.employee?.employeeId} · {(loan.recipientType || loan.toWhom)?.replaceAll('_', ' ')}</p>
      <div className="payment-balance mb-3"><div><span className="small text-secondary">Paid to date</span><strong className="d-block fs-4">LKR {money(loan.amount)}</strong></div><div className="text-end">{Number(loan.dueAmount || 0) <= 0 ? <span className="badge text-bg-success">Fully paid</span> : <><span className="small text-secondary">Remaining</span><strong className="d-block">LKR {money(loan.dueAmount || 0)}</strong></>}</div></div>
      <details className="compact-disclosure mb-3"><summary>Benefit details</summary><div className="small text-secondary pt-2">{loan.fundingType?.fundingName}<br />Total: LKR {money(Number(loan.amount) + Number(loan.dueAmount || 0))}{loan.deathCertificateId ? <div>Certificate: {loan.deathCertificateId}</div> : null}</div></details>
      <div className="table-responsive"><table className="table align-middle"><thead><tr><th>Date</th><th className="text-end">Paid (LKR)</th><th /></tr></thead><tbody>{loan.payments.map((payment) => {
        running += Number(payment.amount);
        return <tr key={payment.id}><td>{payment.entryType === 'LEGACY_BALANCE' ? 'Earlier payments' : payment.datePaid.slice(0, 10)}{payment.entryType === 'LEGACY_BALANCE' ? <div className="small text-secondary">Date unavailable</div> : null}</td><td className="text-end fw-semibold">{money(payment.amount)}</td><td><details className="row-more"><summary>Details</summary><div className="small pt-2">{payment.createdBy?.fullName || 'Recorder unavailable'}<br />Total paid: LKR {money(running)}{isAdmin ? <div><button type="button" className="btn btn-outline-secondary btn-sm mt-2" onClick={() => { setEditing(payment); setEditAmount(payment.amount); setEditDate(payment.datePaid.slice(0, 10)); setEditError(''); }}>Edit payment</button></div> : null}</div></details></td></tr>;
      })}</tbody></table></div>
      {editing ? <form onSubmit={savePayment} className="row g-3 border-top pt-3 mt-3">
        <h3 className="h6">Edit payment</h3>
        <div className="col-md-6"><label className="form-label" htmlFor="edit-payment-amount">Amount (LKR)</label><AmountInput id="edit-payment-amount" label="Payment amount" value={editAmount} onValueChange={setEditAmount} maximum={Number(editing.amount) + Number(loan.dueAmount || 0)} /></div>
        {editing.entryType !== 'LEGACY_BALANCE' ? <div className="col-md-6"><label className="form-label" htmlFor="edit-payment-date">Date paid</label><input id="edit-payment-date" className="form-control" type="date" required min={loan.dateIssued.slice(0, 10)} value={editDate} onChange={(event) => setEditDate(event.target.value)} /></div> : null}
        {editError ? <p role="alert" className="text-danger small mb-0">{editError}</p> : null}
        <div className="col-12 d-flex justify-content-end gap-2"><button className="btn btn-outline-secondary" type="button" onClick={() => setEditing(null)}>Cancel</button><button className="btn btn-dark" type="submit" disabled={busy}>{busy ? 'Saving...' : 'Save payment'}</button></div>
      </form> : null}
    </>}
  </section></dialog>;
}
