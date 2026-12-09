'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { ReportButton } from '@/components/report-button';
import { loanReport, reportMoney } from '@/lib/print-report';
import { AppShell } from '@/components/app-shell';
import { LoanRepaymentHistory } from '@/components/loan-repayment-history';
import { DeathLoanHistory } from '@/components/death-loan-history';
import { DataTable } from '@/components/data-table';
import { FeedbackToast } from '@/components/feedback-toast';
import { apiRequest } from '@/lib/api';
import { EmployeeStatusBadge } from '@/components/employee-status-badge';
import { getPhotoUrl } from '@/lib/image-utils';
import type { Employee, LoanItem } from '@/lib/types';

export default function EmployeeProfileClient({ id }: Readonly<{ id: string }>) {
  const [employee, setEmployee] = useState<Employee | null>(null);
  const [history, setHistory] = useState<LoanItem[]>([]);
  const [error, setError] = useState('');
  const [historyLoanId, setHistoryLoanId] = useState<number | null>(null);
  const [repaymentLoanId, setRepaymentLoanId] = useState<number | null>(null);
  const [filterYear, setFilterYear] = useState('all');

  function loadEmployee() {
    apiRequest<Employee>(`/employees/${id}`)
      .then((result) => {
        setEmployee(result);
        const loanRows = [
          ...(result.loanEmployees ?? []).map((item: any) => ({ ...item, employee: result })),
          ...(result.deathLoanEmployees ?? []).map((item: any) => ({ ...item, employee: result })),
        ];
        setHistory(loanRows);
      })
      .catch((err) => {
        setEmployee(null);
        setError(err instanceof Error ? err.message : 'Failed to load employee profile.');
      });
  }
  useEffect(loadEmployee, [id]);

  // Extract unique years from history for the filter dropdown
  const availableYears = Array.from(
    new Set(history.map(item => item.dateIssued?.slice(0, 4)).filter(Boolean))
  ).sort().reverse();

  const filteredHistory = filterYear === 'all' 
    ? history 
    : history.filter(item => item.dateIssued?.startsWith(filterYear));

  return (
    <AppShell>
      <FeedbackToast message={error} onClose={() => setError('')} />
      <div className="panel-card p-4 mb-4">
        <div className="d-flex flex-column flex-md-row justify-content-between gap-3 align-items-md-center">
          <div className="d-flex align-items-center gap-3">
            {employee ? (
              <img
                alt={employee.fullName || 'Employee Photo'}
                src={getPhotoUrl(employee.photoUrl ?? undefined, employee.fullName || '')}
                className="rounded-circle border shadow-sm"
                style={{ width: '80px', height: '80px', objectFit: 'cover' }}
                onError={(e) => { (e.target as HTMLImageElement).src = getPhotoUrl(undefined, employee.fullName || ''); }}
              />
            ) : null}
          <div>
            <div className="text-uppercase text-secondary small fw-semibold">Profile Directory</div>
            <h1 className="page-title fw-bold mb-2">{employee?.fullName ?? 'Employee Profile'}</h1>
            {employee ? <EmployeeStatusBadge employee={employee} /> : null}
            <p className="text-secondary mb-0 mt-2">Complete personal details and chronological financial history.</p>
          </div>
          </div>
          <div className="d-flex gap-2 flex-wrap mt-3 mt-md-0">
            <Link href={`/employees/${id}/edit`} className="btn btn-dark">
              Edit Employee
            </Link>
            <Link href="/employees" className="btn btn-outline-secondary">
              Back to Directory
            </Link>
          </div>
        </div>
      </div>

      <div className="panel-card p-4 mb-4">
        <h2 className="h5 fw-bold mb-3">Core Details</h2>
        <dl className="row mb-0">
          <dt className="col-sm-3 text-secondary">Employee Number</dt><dd className="col-sm-9">{employee?.employeeId || 'Not recorded'}</dd>
          <dt className="col-sm-3 text-secondary">NIC</dt><dd className="col-sm-9">{employee?.nicNumber || 'Not recorded'}</dd>
          <dt className="col-sm-3 text-secondary">Date of Birth</dt><dd className="col-sm-9">{employee?.dob?.slice(0, 10) || 'Not recorded'}</dd>
          <dt className="col-sm-3 text-secondary">Phone Number</dt><dd className="col-sm-9">{employee?.phoneNumber || 'Not recorded'}</dd>
          <dt className="col-sm-3 text-secondary">Email</dt><dd className="col-sm-9">{employee?.email || 'Not recorded'}</dd>
          <dt className="col-sm-3 text-secondary">Designation</dt><dd className="col-sm-9">{employee?.designation?.replaceAll('_', ' ') || 'Not recorded'}</dd>
          <dt className="col-sm-3 text-secondary">Grade</dt><dd className="col-sm-9">{employee?.grade || 'Not recorded'}</dd>
          <dt className="col-sm-3 text-secondary">Gender</dt><dd className="col-sm-9">{employee?.gender || 'Not recorded'}</dd>
          <dt className="col-sm-3 text-secondary">Department</dt><dd className="col-sm-9">{employee?.department || 'Not recorded'}</dd>
          <dt className="col-sm-3 text-secondary">Faculty</dt><dd className="col-sm-9">{employee?.faculty || 'Not recorded'}</dd>
          <dt className="col-sm-3 text-secondary">Marital Status</dt><dd className="col-sm-9">{employee?.marriedStatus || 'Not recorded'}</dd>
          <dt className="col-sm-3 text-secondary">Retirement</dt><dd className="col-sm-9">{employee?.dateOfRetirement?.slice(0, 10) || 'Not recorded'}</dd>
        </dl>
      </div>

      <div className="d-flex justify-content-between align-items-center mb-3">
        <div><h2 className="h5 fw-bold mb-2">Financial History</h2>{employee ? <ReportButton monthly options={[{ label: 'Employee loan & benefit history', load: async () => {
          const complete = await Promise.all(history.map(async row => row.fundingType ? row : ({ ...await apiRequest<LoanItem>(`/loans/general/${row.id}`), employee })));
          return { ...loanReport(complete, 'Employee financial history'), subtitle: `${employee.fullName || ''} / ${employee.employeeId} / ${employee.department || ''}` };
        } }]} /> : null}</div>
        {availableYears.length > 0 && (
          <div className="d-flex align-items-center gap-2">
            <label className="small text-secondary fw-semibold">Filter by Year:</label>
            <select 
              className="form-select form-select-sm" 
              style={{ width: '120px' }}
              value={filterYear}
              onChange={(e) => setFilterYear(e.target.value)}
            >
              <option value="all">All Years</option>
              {availableYears.map(year => <option key={year} value={year}>{year}</option>)}
            </select>
          </div>
        )}
      </div>

      <DataTable<LoanItem>
        rows={filteredHistory}
        columns={[
          { header: 'Type', render: (row) => row.loan?.loanName ?? row.fundingType?.fundingName },
          { header: 'Recipient', render: (row) => row.toWhom ?? 'Employee' },
          { header: 'Amount (LKR)', render: (row) => reportMoney(row.amount) },
          { header: 'Date', render: (row) => row.dateIssued?.slice(0, 10) },
          { header: 'History', render: (row) => row.fundingType ? <button className="btn btn-outline-secondary btn-sm" type="button" onClick={() => setHistoryLoanId(row.id)}>View more</button> : <button className="btn btn-outline-secondary btn-sm" type="button" onClick={() => setRepaymentLoanId(row.id)}>Repayments &amp; history</button> },
        ]}
      />
      {repaymentLoanId !== null ? <LoanRepaymentHistory loanId={repaymentLoanId} onChanged={loadEmployee} onClose={() => setRepaymentLoanId(null)} /> : null}
      {historyLoanId !== null ? <DeathLoanHistory loanId={historyLoanId} onChanged={loadEmployee} onClose={() => setHistoryLoanId(null)} /> : null}
    </AppShell>
  );
}
