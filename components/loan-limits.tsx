'use client';

import { useEffect, useState } from 'react';
import { apiRequest } from '@/lib/api';
import type { LoanDefinitions } from '@/lib/types';

export function LoanLimits({ definitions, onSaved, onError }: {
  definitions: LoanDefinitions; onSaved: () => void; onError: (message: string) => void;
}) {
  return <div className="panel-card p-4">
    <h2 className="h5 fw-bold">Maximum Loan Amounts</h2>
    <p className="text-secondary">Set the maximum for new loans and death benefits. Existing death benefits keep their original paid and remaining amounts.</p>
    <div className="table-responsive"><table className="table align-middle">
      <thead><tr><th>Type</th><th>Category</th><th>Maximum amount (LKR)</th></tr></thead>
      <tbody>
        {definitions.loans.map((loan) => <LimitRow key={`general-${loan.id}`} kind="general" id={loan.id} name={loan.loanName} maximum={loan.maxAmount} onSaved={onSaved} onError={onError} />)}
        {definitions.fundingTypes.map((funding) => <LimitRow key={`funding-${funding.id}`} kind="funding" id={funding.id} name={funding.fundingName} maximum={funding.maxAmount} onSaved={onSaved} onError={onError} />)}
      </tbody>
    </table></div>
  </div>;
}

function LimitRow({ kind, id, name, maximum, onSaved, onError }: {
  kind: 'general' | 'funding'; id: number; name: string; maximum: string;
  onSaved: () => void; onError: (message: string) => void;
}) {
  const [value, setValue] = useState(maximum);
  const [busy, setBusy] = useState(false);
  useEffect(() => setValue(maximum), [maximum]);
  const valid = /^\d{1,10}(\.\d{1,2})?$/.test(value) && Number(value) > 0;
  async function save(event: React.FormEvent) {
    event.preventDefault(); if (!valid || busy) return;
    setBusy(true); onError('');
    try {
      await apiRequest(`/loans/limits/${kind}/${id}`, { method: 'PATCH', body: JSON.stringify({ maxAmount: value }) });
      onSaved();
    } catch (error) { onError(error instanceof Error ? error.message : 'Unable to save maximum.'); }
    finally { setBusy(false); }
  }
  return <tr><th scope="row">{name}</th><td>{kind === 'general' ? 'General loan' : 'Death benefit / funding'}</td>
    <td><form onSubmit={save} className="d-flex gap-2">
      <input aria-label={`Maximum for ${name}`} className="form-control" type="number" min="0.01" max="9999999999.99" step="0.01" required value={value} onChange={(event) => setValue(event.target.value)} disabled={busy} />
      <button className="btn btn-dark" type="submit" disabled={busy || !valid}>{busy ? 'Saving...' : 'Save'}</button>
    </form></td></tr>;
}
