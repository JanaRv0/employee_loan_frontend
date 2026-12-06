'use client';

import { useEffect, useId, useRef, useState } from 'react';
import { apiRequest } from '@/lib/api';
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
  useEffect(() => { setIsAdmin(getAuthUser()?.role === 'ADMIN'); }, []);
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
  return <dialog ref={dialog} className="death-history-dialog" aria-labelledby={titleId}
    onCancel={(event) => { event.preventDefault(); onClose(); }}
    onClick={(event) => { if (event.target === event.currentTarget) onClose(); }}>
    <section className="p-4 p-md-5">
    <div className="d-flex align-items-center justify-content-between gap-3 mb-3">
      <h2 id={titleId} className="h5 fw-bold mb-0">Death Benefit — Payment History</h2>
      <button className="btn btn-outline-secondary btn-sm" onClick={onClose} type="button">Close history</button>
    </div>
    {error ? <p className="text-danger" role="alert">{error}</p> : !loan ? <p role="status">Loading payments...</p> : <>
      <p>{loan.employee?.fullName || loan.employee?.employeeId} · {(loan.recipientType || loan.toWhom)?.replaceAll('_', ' ')}</p>
      <div className="d-flex flex-wrap gap-4 mb-3">
        <span>Benefit total: <strong>LKR {money(Number(loan.amount) + Number(loan.dueAmount || 0))}</strong></span>
        <span>Paid: <strong>LKR {money(loan.amount)}</strong></span>
        <span>Remaining: <strong>LKR {money(loan.dueAmount || 0)}</strong></span>
      </div>
      <div className="table-responsive"><table className="table table-sm align-middle">
        <thead><tr><th>Payment</th><th>Date paid</th><th>Amount (LKR)</th><th>Total paid (LKR)</th><th>Recorded by</th>{isAdmin ? <th /> : null}</tr></thead>
        <tbody>{loan.payments.map((payment, index) => {
          running += Number(payment.amount);
          return <tr key={payment.id}>
            <td>{payment.entryType === 'LEGACY_BALANCE' ? 'Earlier payments (opening balance)' : `Payment ${index + 1}`}</td>
            <td>{payment.entryType === 'LEGACY_BALANCE' ? 'Individual dates unavailable' : payment.datePaid}</td>
            <td>{money(payment.amount)}</td><td>{money(running)}</td>
            <td>{payment.createdBy?.fullName || 'Not recorded'}</td>
            {isAdmin ? <td><button className="btn btn-outline-secondary btn-sm" type="button" onClick={() => { setEditing(payment); setEditAmount(payment.amount); setEditDate(payment.datePaid.slice(0, 10)); setEditError(''); }}>Edit</button></td> : null}
          </tr>;
        })}</tbody>
      </table></div>
      {editing ? <form onSubmit={savePayment} className="row g-3 border-top pt-3 mt-3">
        <h3 className="h6">Edit payment</h3>
        <div className="col-md-6"><label className="form-label" htmlFor="edit-payment-amount">Amount (LKR)</label><AmountInput id="edit-payment-amount" label="Payment amount" value={editAmount} onValueChange={setEditAmount} maximum={Number(editing.amount) + Number(loan.dueAmount || 0)} /></div>
        {editing.entryType !== 'LEGACY_BALANCE' ? <div className="col-md-6"><label className="form-label" htmlFor="edit-payment-date">Date paid</label><input id="edit-payment-date" className="form-control" type="date" required min={loan.dateIssued.slice(0, 10)} value={editDate} onChange={(event) => setEditDate(event.target.value)} /></div> : null}
        {editError ? <p role="alert" className="text-danger small mb-0">{editError}</p> : null}
        <div className="col-12 d-flex justify-content-end gap-2"><button className="btn btn-outline-secondary" type="button" onClick={() => setEditing(null)}>Cancel</button><button className="btn btn-dark" type="submit" disabled={busy}>{busy ? 'Saving...' : 'Save payment'}</button></div>
      </form> : null}
      {loan.payments.some((payment) => payment.entryType === 'LEGACY_BALANCE') ? <p className="small text-secondary mb-0">Earlier records stored only a total. Their original instalment amounts and dates are unavailable; new payments are recorded individually.</p> : null}
    </>}
  </section></dialog>;
}
