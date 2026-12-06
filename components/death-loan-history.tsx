'use client';

import { useEffect, useRef, useState } from 'react';
import { apiRequest } from '@/lib/api';
import type { DeathLoanPayment, LoanItem } from '@/lib/types';

export function DeathLoanHistory({ loanId, onClose }: { loanId: number; onClose: () => void }) {
  const [loan, setLoan] = useState<(LoanItem & { payments: DeathLoanPayment[] }) | null>(null);
  const [error, setError] = useState('');
  const panel = useRef<HTMLElement>(null);
  useEffect(() => {
    let active = true;
    setLoan(null); setError('');
    panel.current?.scrollIntoView({ block: 'start', behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
    apiRequest<LoanItem & { payments: DeathLoanPayment[] }>(`/loans/death/${loanId}`)
      .then((result) => { if (active) setLoan(result); })
      .catch((err) => { if (active) setError(err instanceof Error ? err.message : 'Unable to load payment history.'); });
    return () => { active = false; };
  }, [loanId]);
  const money = (amount: string | number) => Number(amount).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  let running = 0;
  return <section ref={panel} className="panel-card p-4 my-4" aria-label="Death benefit payment history" style={{ scrollMarginTop: 24 }}>
    <div className="d-flex align-items-center justify-content-between gap-3 mb-3">
      <h2 className="h5 fw-bold mb-0">Death Benefit — Payment History</h2>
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
        <thead><tr><th>Payment</th><th>Date paid</th><th>Amount (LKR)</th><th>Total paid (LKR)</th><th>Recorded by</th></tr></thead>
        <tbody>{loan.payments.map((payment, index) => {
          running += Number(payment.amount);
          return <tr key={payment.id}>
            <td>{payment.entryType === 'LEGACY_BALANCE' ? 'Earlier payments (opening balance)' : `Payment ${index + 1}`}</td>
            <td>{payment.entryType === 'LEGACY_BALANCE' ? 'Individual dates unavailable' : payment.datePaid}</td>
            <td>{money(payment.amount)}</td><td>{money(running)}</td>
            <td>{payment.createdBy?.fullName || 'Not recorded'}</td>
          </tr>;
        })}</tbody>
      </table></div>
      {loan.payments.some((payment) => payment.entryType === 'LEGACY_BALANCE') ? <p className="small text-secondary mb-0">Earlier records stored only a total. Their original instalment amounts and dates are unavailable; new payments are recorded individually.</p> : null}
    </>}
  </section>;
}
