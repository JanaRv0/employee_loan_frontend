'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { AppShell } from '@/components/app-shell';
import { FeedbackToast } from '@/components/feedback-toast';
import { apiRequest } from '@/lib/api';
import type { Employee } from '@/lib/types';

type EmployeeDraft = Omit<Employee, 'id' | 'loanEmployees' | 'deathLoanEmployees'>;

const blankEmployee: Partial<EmployeeDraft> = {
  fullName: '',
  dob: '',
  nicNumber: '',
  employeeId: '',
  marriedStatus: 'SINGLE',
  dateOfJoinAssociation: '',
  dateOfAppointment: '',
  photoUrl: '',
  dateOfRetirement: '',
  department: '',
  faculty: '',
};

export default function AddMemberPage() {
  const router = useRouter();
  const [form, setForm] = useState(blankEmployee);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  async function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setLoading(true);
    setError('');
    setSuccess('');
    try {
      await apiRequest('/employees', {
        method: 'POST',
        body: JSON.stringify(form),
      });
      setSuccess('Employee added successfully!');
      setTimeout(() => router.push('/members'), 1500);
    } catch (err) {
      let msg = 'Failed to add employee record.';
      if (err instanceof Error) {
        try {
          // Parse API Forbidden/BadRequest JSON errors
          const parsed = JSON.parse(err.message);
          msg = parsed.message || msg;
          if (parsed.statusCode === 403) msg = 'Access Denied: Only Administrators can create members.';
        } catch {
          msg = err.message;
        }
      }
      setError(msg);
    } finally {
      setLoading(false);
    }
  }

  return (
    <AppShell>
      <FeedbackToast message={error} onClose={() => setError('')} />
      <FeedbackToast message={success} variant="success" onClose={() => setSuccess('')} />

      <div className="mb-4">
        <div className="text-uppercase text-secondary small fw-semibold">Member Management</div>
        <h1 className="page-title fw-bold mb-1">Add New Employee</h1>
        <p className="text-secondary">Provide the required details to create a new employee profile in the system.</p>
      </div>

      <div className="row">
        <div className="col-lg-8">
          <form className="panel-card p-4 d-grid gap-3" onSubmit={onSubmit}>
            <div className="row g-3">
              {Object.entries(form).map(([key, value]) => (
                <div key={key} className="col-md-6">
                  <label className="form-label text-capitalize">{key.replace(/([A-Z])/g, ' $1')}</label>
                  {key === 'marriedStatus' ? (
                    <select className="form-select" value={(value as string) ?? ''} onChange={(event) => setForm({ ...form, marriedStatus: event.target.value as EmployeeDraft['marriedStatus'] })}>
                      <option value="SINGLE">Single</option>
                      <option value="MARRIED">Married</option>
                      <option value="DIVORCED">Divorced</option>
                      <option value="WIDOWED">Widowed</option>
                    </select>
                  ) : (
                    <input
                      className="form-control"
                      value={(value as string) || ''}
                      onChange={(event) => setForm({ ...form, [key]: event.target.value })}
                      type={key.includes('date') || key === 'dob' ? 'date' : 'text'}
                      required={key !== 'photoUrl'}
                    />
                  )}
                </div>
              ))}
            </div>
            <div className="d-flex gap-2 justify-content-end mt-2">
              <button className="btn btn-outline-secondary" onClick={() => router.back()} type="button">Cancel</button>
              <button className="btn btn-dark" disabled={loading} type="submit">{loading ? 'Saving...' : 'Create Employee'}</button>
            </div>
          </form>
        </div>
      </div>
    </AppShell>
  );
}