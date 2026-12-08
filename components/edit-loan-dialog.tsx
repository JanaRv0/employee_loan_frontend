'use client';

import { useState } from 'react';
import { apiRequest } from '@/lib/api';
import type { LoanDefinitions, LoanItem } from '@/lib/types';
import { Modal } from './modal';
import { AmountInput } from './amount-input';

export function EditLoanDialog({ loan, kind, definitions, onClose, onSaved }: {
  loan: LoanItem; kind: 'general' | 'death'; definitions: LoanDefinitions; onClose: () => void; onSaved: () => void;
}) {
  const [amount, setAmount] = useState(loan.amount);
  const [date, setDate] = useState(loan.dateIssued.slice(0, 10));
  const [recipient, setRecipient] = useState(loan.recipientType || loan.toWhom || '');
  const [certificate, setCertificate] = useState(loan.deathCertificateId || '');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const choices = loan.fundingType?.fundingName === 'Employee Death Fund' ? [['EMPLOYEE', "Employee's own death"]] : [['FATHER', 'Father'], ['MOTHER', 'Mother'], ['SPOUSE', 'Spouse'], ['UNMARRIED_DAUGHTER', 'Unmarried daughter']];
  const maximum = Math.max(Number(loan.amount), Number(definitions.loans.find((definition) => definition.loanName === loan.loan?.loanName)?.maxAmount || 0));
  async function save(event: React.FormEvent) {
    event.preventDefault(); if (busy) return;
    setBusy(true); setError('');
    try {
      await apiRequest(`/loans/${kind}/${loan.id}`, { method: 'PATCH', body: JSON.stringify(kind === 'general'
        ? { amount, dateIssued: date } : { toWhom: recipient, deathCertificateId: certificate, dateIssued: date }) });
      onSaved();
    } catch (error) { setError(error instanceof Error ? error.message : 'Unable to save changes.'); }
    finally { setBusy(false); }
  }
  return <Modal title="Edit loan" onClose={onClose}>
    <p className="text-secondary small">{loan.employee?.fullName || loan.employee?.employeeId} · {loan.loan?.loanName || loan.fundingType?.fundingName}. Changes are recorded in the audit log.</p>
    <form onSubmit={save} className="row g-3">
      {kind === 'general' ? <div className="col-md-6"><label htmlFor="edit-loan-amount" className="form-label">Amount (LKR)</label><AmountInput id="edit-loan-amount" label="Loan amount" value={amount} onValueChange={setAmount} maximum={maximum} /></div> : <>
        <div className="col-md-6"><label className="form-label" htmlFor="edit-loan-recipient">Deceased person</label><select id="edit-loan-recipient" className="form-select" value={recipient} onChange={(event) => setRecipient(event.target.value)}>
          {!choices.some(([code]) => code === recipient) ? <option value={recipient}>{recipient}</option> : null}
          {choices.map(([code, label]) => <option value={code} key={code} disabled={code === 'SPOUSE' && loan.employee?.marriedStatus !== 'MARRIED' && ![loan.recipientType, loan.toWhom].includes('SPOUSE')}>{label}</option>)}
        </select></div>
        <div className="col-md-6"><label className="form-label" htmlFor="edit-certificate">Death certificate ID</label><input id="edit-certificate" className="form-control" maxLength={120} value={certificate} onChange={(event) => setCertificate(event.target.value)} /></div>
      </>}
      <div className="col-md-6"><label className="form-label" htmlFor="edit-issued-date">Issue date</label><input className="form-control" id="edit-issued-date" type="date" required value={date} onChange={(event) => setDate(event.target.value)} /></div>
      {kind === 'death' ? <p className="small text-secondary mb-0">To correct an amount, open View more and edit the payment.</p> : null}
      {error ? <p className="text-danger small" role="alert">{error}</p> : null}
      <div className="col-12 d-flex justify-content-end gap-2"><button className="btn btn-outline-secondary" type="button" onClick={onClose}>Cancel</button><button className="btn btn-dark" type="submit" disabled={busy}>{busy ? 'Saving...' : 'Save changes'}</button></div>
    </form>
  </Modal>;
}
