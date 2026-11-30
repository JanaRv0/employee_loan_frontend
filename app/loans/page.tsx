'use client';

import { Suspense, useEffect, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import { AppShell } from '@/components/app-shell';
import { apiRequest } from '@/lib/api';
import { DataTable } from '@/components/data-table';
import { FeedbackToast } from '@/components/feedback-toast';
import type { Employee, LoanItem } from '@/lib/types';

function LoansPageContent() {
  const searchParams = useSearchParams();
  const [activeTab, setActiveTab] = useState<'medical' | 'personal' | 'death'>('medical');
  const [loans, setLoans] = useState<LoanItem[]>([]);
  const [employees, setEmployees] = useState<Employee[]>([]);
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
    fundingTypeId: '1', // Default to Death Loan
    amount: '',
    dateIssued: new Date().toISOString().split('T')[0],
    addAmount: '',
    toWhom: '',
    deathCertificateId: '',
  });
  const [addAmountValue, setAddAmountValue] = useState('');

  useEffect(() => {
    loadLoans();
    loadEmployees();
  }, [activeTab, filterYear]);

  async function loadEmployees() {
    try {
      const res = await apiRequest<{ data: Employee[] }>('/employees?limit=1000');
      setEmployees(res.data);
    } catch (e) {
      console.error('Failed to load employees', e);
    }
  }

  async function loadLoans() {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (filterYear !== 'all') {
        params.append('year', filterYear);
      }
      const res = await apiRequest<{ data: LoanItem[] }>(`/loans/${activeTab}${params.toString() ? `?${params.toString()}` : ''}`);
      setLoans(res.data);
    } catch (e) {
      setError('Failed to load loan history.');
    } finally {
      setLoading(false);
    }
  }

  async function handleAssign(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    setLoading(true);

    const isDeath = formData.loanType === 'death';
    const endpoint = isDeath ? '/loans/death-assign' : '/loans/assign';
    
    const payload = isDeath ? {
      employeeId: Number(formData.employeeId),
      fundingTypeId: Number(formData.fundingTypeId),
      toWhom: formData.toWhom,
      deathCertificateId: formData.deathCertificateId,
      amount: formData.amount,
      addAmount: formData.addAmount,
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
    if (!selectedLoan) return;
    setError('');
    setLoading(true);

    try {
      await apiRequest('/loans/death-update-amount', {
        method: 'POST',
        body: JSON.stringify({
          loanId: selectedLoan.id,
          amount: addAmountValue,
        }),
      });
      setSuccess('Amount recorded successfully!');
      setShowAddAmountForm(false);
      setAddAmountValue('');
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
          <h1 className="page-title fw-bold mb-1">Loans Management</h1>
          <p className="text-secondary mb-0">View history and assign new financial assistance to staff members.</p>
        </div>
        <button 
          className={`btn ${showAssignForm ? 'btn-outline-secondary' : 'btn-dark'} btn-lg`} 
          onClick={() => setShowAssignForm(!showAssignForm)}
        >
          {showAssignForm ? 'Cancel' : 'Assign New Loan'}
        </button>
      </div>

      {(showAssignForm || showAddAmountForm) && (
        <div className="panel-card p-4 mb-4 border-primary fade-in">
          {showAssignForm ? (
            <>
              <h2 className="h5 fw-bold mb-3">Issue New Loan</h2>
          <form onSubmit={handleAssign} className="row g-3">
            <div className="col-md-4">
              <label className="form-label">Employee</label>
              <select className="form-select" required value={formData.employeeId} onChange={e => setFormData({...formData, employeeId: e.target.value})}>
                <option value="">Select Employee...</option>
                {employees.map(emp => (
                  <option key={emp.id} value={emp.id}>{emp.fullName} ({emp.employeeId})</option>
                ))}
              </select>
            </div>
            <div className="col-md-4">
              <label className="form-label">Category</label>
              <select className="form-select" value={formData.loanType} onChange={e => setFormData({...formData, loanType: e.target.value})}>
                <option value="general">General (Medical/Personal/Education)</option>
                <option value="death">Death / Funeral Grant</option>
              </select>
            </div>
            {formData.loanType === 'general' ? (
              <div className="col-md-4">
                <label className="form-label">Loan Type</label>
                <select className="form-select" value={formData.loanId} onChange={e => setFormData({...formData, loanId: e.target.value})}>
                  <option value="1">Medical Loan</option>
                  <option value="2">Personal Loan</option>
                  <option value="3">Education Loan</option>
                </select>
              </div>
            ) : (
              <div className="col-md-4">
                <label className="form-label">Funding Type</label>
                <select className="form-select" value={formData.fundingTypeId} onChange={e => setFormData({...formData, fundingTypeId: e.target.value})}>
                  <option value="1">Death Loan</option>
                  <option value="2">Funeral Grant</option>
                </select>
              </div>
            )}
            <div className="col-md-3">
              <label className="form-label">Amount (LKR)</label>
              <input type="number" min="1" step="0.01" className="form-control" required value={formData.amount} onChange={e => setFormData({...formData, amount: e.target.value})} />
            </div>
            <div className="col-md-3">
              <label className="form-label">Date Issued</label>
              <input type="date" className="form-control" required value={formData.dateIssued} onChange={e => setFormData({...formData, dateIssued: e.target.value})} />
            </div>
            {formData.loanType === 'death' && (
              <>
                <div className="col-md-3">
                  <label className="form-label">Recipient Relation</label>
                  <input className="form-control" placeholder="e.g. Spouse" required value={formData.toWhom} onChange={e => setFormData({...formData, toWhom: e.target.value})} />
                </div>
                <div className="col-md-3">
                  <label className="form-label">Death Cert ID</label>
                  <input className="form-control" value={formData.deathCertificateId} onChange={e => setFormData({...formData, deathCertificateId: e.target.value})} />
                </div>
                <div className="col-md-3">
                  <label className="form-label">Add Amount (LKR)</label>
                  <input type="number" className="form-control" placeholder="0" value={formData.addAmount} onChange={e => setFormData({...formData, addAmount: e.target.value})} />
                </div>
              </>
            )}
            <div className="col-12 text-end">
              <button type="submit" className="btn btn-primary px-5" disabled={loading}>
                {loading ? 'Processing...' : 'Assign Loan'}
              </button>
            </div>
          </form>
            </>
          ) : (
            <>
              <div className="d-flex justify-content-between align-items-center mb-3">
                <h2 className="h5 fw-bold mb-0">Add Funds / Settle Due Amount</h2>
                <button className="btn-close" onClick={() => setShowAddAmountForm(false)}></button>
              </div>
              <div className="alert alert-info py-2 small mb-3">
                Updating funds for <strong>{selectedLoan?.employee?.fullName}</strong>. 
                Current Disbursed: <strong>Rs. {Number(selectedLoan?.amount).toLocaleString()}</strong> | 
                Due: <strong className="text-danger">Rs. {Number((selectedLoan as any)?.dueAmount || 0).toLocaleString()}</strong>
              </div>
              <form onSubmit={handleAddAmount} className="row g-3 align-items-end">
                <div className="col-md-6">
                  <label className="form-label fw-semibold">Amount to Add (LKR)</label>
                  <div className="input-group">
                    <span className="input-group-text">Rs.</span>
                    <input 
                      type="number" 
                      min="1"
                      step="0.01"
                      className="form-control form-control-lg" 
                      placeholder="Enter amount..."
                      required 
                      value={addAmountValue} 
                      onChange={e => setAddAmountValue(e.target.value)} 
                    />
                  </div>
                  <div className="form-text mt-1 text-muted">This will increase the total loan amount and reduce the remaining due balance.</div>
                </div>
                <div className="col-md-6 text-end">
                  <button type="submit" className="btn btn-primary btn-lg px-5" disabled={loading}>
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
              onClick={() => setActiveTab(tab)}
            >
              {tab} Loans
            </button>
          ))}
        </div>
      </div>

      <DataTable<LoanItem>
        rows={displayedLoans}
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
          { 
            header: 'Amount', 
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
          { 
            header: 'Notes', 
            render: (row) => row.toWhom ? `Recipient: ${row.toWhom}` : '-' 
          },
          ...(activeTab === 'death' ? [{
            header: 'Actions',
            render: (row: LoanItem) => (
              <button 
                className="btn btn-sm btn-link p-0 text-decoration-none"
                onClick={() => {
                  setSelectedLoan(row);
                  setAddAmountValue('');
                  setShowAssignForm(false);
                  setShowAddAmountForm(true);
                }}
              >
                Add Amount
              </button>
            )
          }] : []),
        ]}
      />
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