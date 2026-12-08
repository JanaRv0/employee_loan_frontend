'use client';

import { Suspense, useEffect, useRef, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import { AppShell } from '@/components/app-shell';
import { apiRequest } from '@/lib/api';
import { DataTable } from '@/components/data-table';
import { FeedbackToast } from '@/components/feedback-toast';
import { EmployeePicker } from '@/components/employee-picker';
import { LoanRepaymentHistory } from '@/components/loan-repayment-history';
import { DeathLoanHistory } from '@/components/death-loan-history';
import { EditLoanDialog } from '@/components/edit-loan-dialog';
import { AmountInput } from '@/components/amount-input';
import { employeeStatus } from '@/lib/employee-status';
import { getAuthUser } from '@/lib/auth';
import type { Employee, LoanDefinitions, LoanItem } from '@/lib/types';

function LoansPageContent() {
  const searchParams = useSearchParams();
  const [activeTab, setActiveTab] = useState<'medical' | 'personal' | 'death'>(() => { const tab = searchParams.get('tab'); return tab === 'personal' || tab === 'death' ? tab : 'medical'; });
  const [isAdmin, setIsAdmin] = useState(false);
  const [definitions, setDefinitions] = useState<LoanDefinitions>({ loans: [], fundingTypes: [] });
  const [editingLoan, setEditingLoan] = useState<{ loan: LoanItem; kind: 'general' | 'death' } | null>(null);
  const [historyLoanId, setHistoryLoanId] = useState<number | null>(null);
  const [paymentDate, setPaymentDate] = useState(new Date().toLocaleDateString('en-CA'));
  const [loans, setLoans] = useState<LoanItem[]>([]);
  const [selectedEmployee, setSelectedEmployee] = useState<Employee | undefined>();
  const [repaymentLoanId, setRepaymentLoanId] = useState<number | null>(null);
  const [listSearch, setListSearch] = useState('');
  const [page, setPage] = useState(1);
  const [total, setTotal] = useState(0);
  const [showAssignForm, setShowAssignForm] = useState(false);
  const [showAddAmountForm, setShowAddAmountForm] = useState(false);
  const [selectedLoan, setSelectedLoan] = useState<LoanItem | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  const filterYear = searchParams.get('year') || 'all';

  // Form State
  const [formData, setFormData] = useState({
    employeeId: '',
    loanType: 'general', // 'general' or 'death'
    loanId: '1', // Default to Medical
    amount: '',
    dateIssued: new Date().toLocaleDateString('en-CA'),
    toWhom: '',
    deathCertificateId: '',
  });
  const [addAmountValue, setAddAmountValue] = useState('');
  const latestListRequest = useRef(0);

  useEffect(() => {
    loadLoans();
  }, [activeTab, filterYear, page, listSearch]);

  useEffect(() => { setIsAdmin(getAuthUser()?.role === 'ADMIN'); loadDefinitions(); }, []);

  async function loadDefinitions() {
    try {
      const result = await apiRequest<LoanDefinitions>('/loans/definitions');
      setDefinitions(result);
      setFormData((current) => ({ ...current,
        loanId: result.loans.some((loan) => String(loan.id) === current.loanId) ? current.loanId : String(result.loans[0]?.id ?? ''),
      }));
    } catch (error) { setError(error instanceof Error ? error.message : 'Unable to load loan types.'); }
  }
  const selectedFunding = definitions.fundingTypes.find((funding) => funding.fundingName === (formData.loanType === 'employee-death' ? 'Employee Death Fund' : 'Funeral Grant'));
  const maximum = formData.loanType !== 'general'
    ? selectedFunding?.maxAmount
    : definitions.loans.find((item) => String(item.id) === formData.loanId)?.maxAmount;

  async function loadLoans() {
    const request = ++latestListRequest.current;
    setLoading(true);
    try {
      const params = new URLSearchParams({ page: String(page), limit: '10', search: listSearch });
      if (filterYear !== 'all') {
        params.append('year', filterYear);
      }
      const res = await apiRequest<{ data: LoanItem[]; meta: { total: number } }>(`/loans/${activeTab}${params.toString() ? `?${params.toString()}` : ''}`);
      if (request === latestListRequest.current) { setLoans(res.data); setTotal(res.meta.total); }
    } catch (e) {
      if (request === latestListRequest.current) setError('Failed to load loan history.');
    } finally {
      if (request === latestListRequest.current) setLoading(false);
    }
  }

  async function handleAssign(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    setLoading(true);

    if (!maximum || Number(formData.amount) <= 0 || Number(formData.amount) > Number(maximum)) { setError('Amount must be positive and within the selected loan limit.'); setLoading(false); return; }
    const employee = selectedEmployee;
    if (!employee) { setError('Select an employee from the search results.'); setLoading(false); return; }
    if (employee && employeeStatus(employee) !== 'Active') { setError(`${employeeStatus(employee)} employees cannot receive new loans or grants.`); setLoading(false); return; }
    const isDeath = formData.loanType !== 'general';
    const endpoint = isDeath ? '/loans/death-assign' : '/loans/assign';

    const payload = isDeath ? {
      employeeId: Number(formData.employeeId),
      fundingTypeId: selectedFunding?.id,
      toWhom: formData.loanType === 'employee-death' ? 'EMPLOYEE' : formData.toWhom,
      deathCertificateId: formData.deathCertificateId,
      amount: formData.amount,
      dateIssued: formData.dateIssued,
    } : {
      employeeId: Number(formData.employeeId),
      loanId: Number(formData.loanId),
      amount: formData.amount,
      dateIssued: formData.dateIssued,
    };

    try {
      await apiRequest(endpoint, {
        method: 'POST',
        body: JSON.stringify(payload),
      });
      setSuccess('Loan assigned successfully!');
      setFormData((current) => ({ ...current, amount: '', toWhom: '', deathCertificateId: '' }));
      setShowAssignForm(false);
      loadLoans();
    } catch (err: any) {
      setError(err.message || 'Failed to assign loan.');
    } finally {
      setLoading(false);
    }
  }

  async function handleAddAmount(e: React.FormEvent) {
    e.preventDefault();
    if (!selectedLoan || Number(selectedLoan.dueAmount || 0) <= 0 || !isAdmin) return;
    if (Number(addAmountValue) <= 0 || Number(addAmountValue) > Number(selectedLoan.dueAmount)) { setError('Amount cannot exceed the remaining due.'); return; }
    setError('');
    setLoading(true);

    try {
      await apiRequest('/loans/death-update-amount', {
        method: 'POST',
        body: JSON.stringify({
          loanId: selectedLoan.id,
          amount: addAmountValue,
          datePaid: paymentDate,
        }),
      });
      setSuccess('Amount recorded successfully!');
      setShowAddAmountForm(false);
      setAddAmountValue('');
      setSelectedLoan(null);
      setHistoryLoanId(null);
      loadLoans();
    } catch (err: any) {
      setError(err.message || 'Failed to update loan amount.');
    } finally {
      setLoading(false);
    }
  }

  const displayedLoans = filterYear === 'all'
    ? loans
    : loans.filter(item => item.dateIssued?.startsWith(filterYear));

  return (
    <AppShell>
      <FeedbackToast message={error} onClose={() => setError('')} />
      <FeedbackToast message={success} variant="success" onClose={() => setSuccess('')} />

      <div className="d-flex flex-column flex-lg-row justify-content-between align-items-lg-end gap-3 mb-4">
        <div>
          <div className="text-uppercase text-secondary small fw-semibold">Financials</div>
          <h1 className="page-title fw-bold mb-1">Loans &amp; Grants</h1>
          <p className="text-secondary mb-0">View history and assign new financial assistance to staff members.</p>
        </div>
        <button
          className={`btn ${showAssignForm ? 'btn-outline-secondary' : 'btn-dark'} btn-lg`}
          onClick={() => {
            if (!showAssignForm) setFormData((current) => ({ ...current, loanType: activeTab === 'death' ? 'funeral' : 'general', loanId: String(definitions.loans.find((loan) => loan.loanName.toLowerCase().includes(activeTab === 'personal' ? 'personal' : 'medical'))?.id ?? current.loanId) }));
            setShowAddAmountForm(false); setShowAssignForm(!showAssignForm);
          }}
        >
          {showAssignForm ? 'Cancel' : 'Assign New Loan'}
        </button>
      </div>

      {(showAssignForm || showAddAmountForm) && (
        <div className="panel-card loan-form-panel p-4 p-lg-5 mb-4">
          {showAssignForm ? (
            <>
              <div className="loan-form-heading mb-4"><span className="loan-form-step">01</span><div><h2 className="h4 fw-bold mb-1">Issue financial assistance</h2><p className="text-secondary mb-0">Choose an employee and benefit, then record the first payment.</p></div></div>
          <form onSubmit={handleAssign} className="row g-4 loan-form-grid">
            <div className="col-12 loan-section-title">Employee &amp; benefit</div>
            <div className="col-md-4">
              <EmployeePicker selected={selectedEmployee} onSelect={(employee) => { setSelectedEmployee(employee); setFormData((current) => ({ ...current, employeeId: employee ? String(employee.id) : '' })); }} />
            </div>
            <div className="col-md-4">
              <label className="form-label" htmlFor="loan-category">Category</label>
              <select id="loan-category" className="form-select" value={formData.loanType} onChange={e => setFormData({...formData, loanType: e.target.value})}>
                <option value="general">Medical / Personal Loan</option>
                <option value="employee-death">Employee Death Fund</option>
                <option value="funeral">Funeral Grant (Family)</option>
              </select>
            </div>
            {formData.loanType === 'general' ? (
              <div className="col-md-4">
                <label className="form-label" htmlFor="loan-type">Loan Type</label>
                <select id="loan-type" className="form-select" value={formData.loanId} onChange={e => setFormData({...formData, loanId: e.target.value})}>
                  {definitions.loans.map((loan) => <option key={loan.id} value={loan.id}>{loan.loanName}</option>)}
                </select>
              </div>
            ) : (
              <div className="col-md-4">
                <label className="form-label" htmlFor="loan-funding">Benefit limit (LKR)</label>
                <input id="loan-funding" className="form-control" readOnly value={selectedFunding ? Number(selectedFunding.maxAmount).toLocaleString() : ''} />
              </div>
            )}
            <div className="col-12 loan-section-title">Payment details</div>
            <div className="col-md-3">
              <label className="form-label" htmlFor="loan-first-payment">{formData.loanType === 'general' ? 'Loan amount (LKR)' : 'First grant payment (LKR)'}</label>
              <AmountInput id="loan-first-payment" label="First payment amount" maximum={maximum} value={formData.amount} onValueChange={(value) => setFormData({ ...formData, amount: value })} />
              <div className="form-text">Maximum: LKR {Number(maximum || 0).toLocaleString()}{formData.loanType !== 'general' ? '. Pay the balance later using Add Amount.' : ''}</div>
            </div>
            <div className="col-md-3">
              <label className="form-label" htmlFor="loan-issued-date">Date Issued</label>
              <input id="loan-issued-date" type="date" className="form-control" required value={formData.dateIssued} onChange={e => setFormData({...formData, dateIssued: e.target.value})} />
            </div>
            {formData.loanType !== 'general' && (
              <>
                {formData.loanType === 'funeral' ? (
                <div className="col-md-3">
                  <label className="form-label" htmlFor="loan-deceased">Deceased person</label>
                  <select id="loan-deceased" className="form-select" required value={formData.toWhom} onChange={e => setFormData({...formData, toWhom: e.target.value})}>
                    <option value="">Select relationship</option><option value="FATHER">Father</option><option value="MOTHER">Mother</option><option value="SPOUSE">Spouse</option><option value="UNMARRIED_DAUGHTER">Unmarried daughter</option>
                  </select>
                </div>
                ) : null}
                <div className="col-md-3">
                  <label className="form-label" htmlFor="loan-certificate">Death Cert ID</label>
                  <input id="loan-certificate" className="form-control" value={formData.deathCertificateId} onChange={e => setFormData({...formData, deathCertificateId: e.target.value})} />
                </div>
                <div className="col-12"><div className="loan-rule-note"><strong>Benefit eligibility</strong><span>Up to three family funeral grants for father, mother, spouse or unmarried daughter; only one spouse benefit. A separate one-time benefit covers the employee's own death. Instalments belong to the same benefit and do not use another entitlement.</span></div></div>
              </>
            )}
            <div className="col-12 text-end">
              <button type="submit" className="btn btn-primary px-5" disabled={loading || !maximum}>
                {loading ? 'Processing...' : 'Assign Loan'}
              </button>
            </div>
          </form>
            </>
          ) : (
            <>
              <div className="d-flex justify-content-between align-items-center mb-3">
                <h2 className="h4 fw-bold mb-0">Record the next payment</h2>
                <button type="button" aria-label="Close payment form" className="btn-close" onClick={() => setShowAddAmountForm(false)}></button>
              </div>
              <div className="alert alert-info py-2 small mb-3">
                Updating funds for <strong>{selectedLoan?.employee?.fullName || selectedLoan?.employee?.employeeId}</strong>.
                Current Disbursed: <strong>Rs. {Number(selectedLoan?.amount).toLocaleString()}</strong> |
                Due: <strong className="text-danger">Rs. {Number((selectedLoan as any)?.dueAmount || 0).toLocaleString()}</strong>
              </div>
              <form onSubmit={handleAddAmount} className="row g-4 align-items-end loan-form-grid">
                <div className="col-md-6">
                  <label className="form-label fw-semibold">Amount to Add (LKR)</label>
                  <div className="input-group">
                    <span className="input-group-text">Rs.</span>
                    <AmountInput label="Amount to add" maximum={selectedLoan?.dueAmount}
                      disabled={!selectedLoan || Number(selectedLoan.dueAmount || 0) <= 0}
                      className="form-control form-control-lg" value={addAmountValue} onValueChange={setAddAmountValue} />
                  </div>
                  <div className="form-text mt-1 text-muted">This will increase the total loan amount and reduce the remaining due balance.</div>
                </div>
                <div className="col-md-3"><label className="form-label" htmlFor="payment-date">Payment date</label><input id="payment-date" type="date" className="form-control" required min={selectedLoan?.dateIssued?.slice(0, 10)} value={paymentDate} onChange={(event) => setPaymentDate(event.target.value)} /></div>
                <div className="col-md-3 text-end">
                  <button type="submit" className="btn btn-primary btn-lg px-4" disabled={loading || !selectedLoan || Number(selectedLoan.dueAmount || 0) <= 0}>
                    {loading ? 'Processing...' : 'Confirm Addition'}
                  </button>
                </div>
              </form>
            </>
          )}
        </div>
      )}

      <div className="d-flex justify-content-between align-items-center mb-4">
        <div className="nav nav-pills gap-2">
          {(['medical', 'personal', 'death'] as const).map(tab => (
            <button
              key={tab}
              className={`nav-link text-capitalize px-4 ${activeTab === tab ? 'bg-dark text-white' : 'bg-white border text-secondary'}`}
              onClick={() => { setActiveTab(tab); setPage(1); setHistoryLoanId(null); setRepaymentLoanId(null); setShowAddAmountForm(false); setShowAssignForm(false); }}
            >
              {tab === 'death' ? 'Death Fund & Funeral Grants' : `${tab} Loans`}
            </button>
          ))}
        </div>
      </div>

      {editingLoan ? <EditLoanDialog loan={editingLoan.loan} kind={editingLoan.kind} definitions={definitions} onClose={() => setEditingLoan(null)} onSaved={() => { setEditingLoan(null); setSuccess('Changes saved and recorded in the audit log.'); loadLoans(); }} /> : null}
      <div className="d-flex flex-wrap align-items-center justify-content-between gap-3 mb-3"><div><strong>{total} records</strong><div className="small text-secondary">{activeTab === 'death' ? 'Grant payments are outgoing benefits and do not require repayment.' : 'Medical and personal loans must be repaid within one year. Open a loan to record a repayment.'}</div></div><div><label htmlFor="loan-search" className="visually-hidden">Search loans by employee</label><input id="loan-search" className="form-control" type="search" placeholder="Search employee name or number" value={listSearch} onChange={(event) => { setListSearch(event.target.value); setPage(1); }} /></div></div>
      <DataTable<LoanItem>
        rows={displayedLoans}
        emptyMessage={loading ? 'Loading records...' : 'No records match this view.'}
        columns={[
          {
            header: 'Employee',
            render: (row) => (
              <div>
                <div className="fw-bold text-dark">{row.employee?.fullName}</div>
                <div className="small text-secondary">{row.employee?.employeeId}</div>
              </div>
            )
          },
          {
            header: 'Type',
            render: (row) => row.loan?.loanName || row.fundingType?.fundingName || 'Standard'
          },
          ...(activeTab === 'death' ? [{
            header: 'Total Grant Amount',
            render: (row: LoanItem) => <span className="fw-bold text-dark">Rs. {((Math.round(Number(row.amount) * 100) + Math.round(Number(row.dueAmount || 0) * 100)) / 100).toLocaleString()}</span>
          }] : []),
          {
            header: activeTab === 'death' ? 'Paid to date' : 'Amount',
            render: (row) => <span className="fw-bold text-dark">Rs. {Number(row.amount).toLocaleString()}</span>
          },
          ...(activeTab === 'death' ? [{
            header: 'Due Amount',
            render: (row: LoanItem) =>
              <span className="fw-bold text-danger">Rs. {Number((row as any).dueAmount || 0).toLocaleString()}</span>
          }] : []),
          {
            header: 'Date Issued',
            render: (row) => new Date(row.dateIssued).toLocaleDateString()
          },
          ...(activeTab !== 'death' ? [
            { header: 'Repaid / Outstanding', render: (row: LoanItem) => <div><span className="text-success">Rs. {Number(row.repaidAmount || 0).toLocaleString()} repaid</span><div className="fw-bold">Rs. {Number(row.outstandingAmount ?? row.amount).toLocaleString()} remaining</div></div> },
            { header: 'Repayment deadline', render: (row: LoanItem) => <div><div>{row.dueDate}</div><span className={`badge text-bg-${row.repaymentStatus === 'OVERDUE' ? 'danger' : row.repaymentStatus === 'PAID' ? 'success' : 'light'}`}>{row.repaymentStatus === 'PAID' ? 'Fully repaid' : row.repaymentStatus === 'OVERDUE' ? 'Overdue' : 'Within one year'}</span></div> },
          ] : []),
          {
            header: 'Notes',
            render: (row) => row.toWhom ? `Deceased: ${row.toWhom.replaceAll('_', ' ')}` : '-'
          },
          ...(activeTab === 'death' ? [{
            header: 'Actions',
            render: (row: LoanItem) => (
              <div className="d-flex flex-wrap gap-3">
              <button type="button" className="btn btn-sm btn-outline-secondary" onClick={() => setEditingLoan({ loan: row, kind: 'death' })}>Edit</button>
              <button type="button" className="btn btn-sm btn-outline-secondary" onClick={() => setHistoryLoanId(row.id)}>View more</button>
              <button type="button" disabled={!isAdmin || Number(row.dueAmount || 0) <= 0} title={!isAdmin ? 'Only administrators can record additional payments' : Number(row.dueAmount || 0) <= 0 ? 'Fully paid' : 'Record another instalment'}
                className="btn btn-sm btn-outline-primary"
                onClick={() => {
                  setSelectedLoan(row);
                  setAddAmountValue('');
                  setPaymentDate(new Date().toLocaleDateString('en-CA'));
                  setShowAssignForm(false);
                  setShowAddAmountForm(true);
                }}
              >
                {Number(row.dueAmount || 0) <= 0 ? 'Fully paid' : 'Add Amount'}
              </button></div>
            )
          }] : [{ header: 'Actions', render: (row: LoanItem) => <div className="d-flex flex-wrap gap-2"><button className="btn btn-sm btn-dark" type="button" onClick={() => setRepaymentLoanId(row.id)}>Repayments & history</button><button className="btn btn-sm btn-outline-secondary" type="button" onClick={() => setEditingLoan({ loan: row, kind: 'general' })}>Edit loan</button></div> }]),
        ]}
      />
      <div className="d-flex justify-content-end align-items-center gap-3 mt-3"><button className="btn btn-outline-secondary btn-sm" disabled={loading || page === 1} onClick={() => setPage(page - 1)}>Previous</button><span className="small">Page {page} of {Math.max(1, Math.ceil(total / 10))}</span><button className="btn btn-outline-secondary btn-sm" disabled={loading || page * 10 >= total} onClick={() => setPage(page + 1)}>Next</button></div>
      {repaymentLoanId !== null ? <LoanRepaymentHistory loanId={repaymentLoanId} onClose={() => setRepaymentLoanId(null)} onChanged={loadLoans} /> : null}
      {historyLoanId !== null ? <DeathLoanHistory loanId={historyLoanId} onChanged={loadLoans} onClose={() => setHistoryLoanId(null)} /> : null}
    </AppShell>
  );
}

export default function LoansPage() {
  return (
    <Suspense fallback={<div className="p-5 text-center text-muted">Loading Loans Platform...</div>}>
      <LoansPageContent />
    </Suspense>
  );
}
