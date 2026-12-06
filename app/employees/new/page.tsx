'use client';

import Link from 'next/link';
import { useMemo, useState } from 'react';
import { EmployeeBulkImport } from '@/components/employee-bulk-import';
import { AppShell } from '@/components/app-shell';
import { FeedbackToast } from '@/components/feedback-toast';
import { apiRequest } from '@/lib/api';
import { compressAndValidateImage, formatBytes } from '@/lib/image-utils';
import type { Employee } from '@/lib/types';
import { EmployeeFields } from '@/components/employee-fields';
import { calculateRetirement, employeeErrors } from '@/lib/employee-import';

type EmployeeDraft = Omit<Employee, 'id' | 'loanEmployees' | 'deathLoanEmployees'>;

const emptyForm: Partial<EmployeeDraft> = {
  fullName: '',
  dob: '',
  nicNumber: '',
  phoneNumber: '',
  gender: null,
  email: '',
  designation: '',
  designationOther: '',
  grade: '',
  employeeId: '',
  marriedStatus: 'SINGLE',
  dateOfJoinAssociation: '',
  dateOfAppointment: '',
  photoUrl: '',
  dateOfRetirement: '',
  department: '',
  faculty: '',
};

function toEmployeePayload(form: Partial<EmployeeDraft>) {
  return {
    fullName: String(form.fullName ?? '').trim(),
    dob: String(form.dob ?? ''),
    nicNumber: String(form.nicNumber ?? '').trim(),
    phoneNumber: String(form.phoneNumber ?? ''),
    gender: form.gender,
    email: form.email?.trim(),
    designation: form.designation,
    designationOther: form.designation === 'OTHER' ? form.designationOther?.trim() : undefined,
    grade: form.grade?.trim(),
    employeeId: String(form.employeeId ?? '').trim(),
    marriedStatus: form.marriedStatus ?? 'SINGLE',
    dateOfJoinAssociation: String(form.dateOfJoinAssociation ?? ''),
    dateOfAppointment: String(form.dateOfAppointment ?? ''),
    photoUrl: String(form.photoUrl ?? '').trim() || undefined,
    dateOfRetirement: calculateRetirement(form.dob ?? '') || undefined,
    department: String(form.department ?? '').trim(),
    faculty: String(form.faculty ?? '').trim(),
  };
}

export default function NewEmployeePage() {
  const [mode, setMode] = useState<'single' | 'bulk'>('single');
  const [form, setForm] = useState<Partial<EmployeeDraft>>(emptyForm);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const canSubmit = useMemo(() => {
    return Object.keys(employeeErrors(form)).length === 0;
  }, [form]);

  async function handlePhotoChange(event: React.ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    if (!file) return;
    setError('');
    setMessage('');
    try {
      const result = await compressAndValidateImage(file);
      setForm((current) => ({ ...current, photoUrl: result.dataUrl }));
      setMessage(
        `Photo compressed (${formatBytes(result.originalBytes)} → ${formatBytes(result.compressedBytes)}) and ready to upload.`,
      );
    } catch (err) {
      event.target.value = '';
      setError(err instanceof Error ? err.message : 'Failed to process photo.');
    }
  }

  async function createEmployee(payload: Partial<EmployeeDraft>) {
    await apiRequest('/employees', {
      method: 'POST',
      body: JSON.stringify(toEmployeePayload(payload)),
    });
  }

  async function onSingleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const validationError = Object.values(employeeErrors(form))[0];
    if (validationError) {
      setError(validationError);
      return;
    }
    setLoading(true);
    setError('');
    setMessage('');
    try {
      await createEmployee(form);
      setMessage('Employee added successfully.');
      setForm(emptyForm);
    } catch (err) {
      let msg = 'Failed to add employee.';
      if (err instanceof Error) {
        try {
          const parsed = JSON.parse(err.message);
          msg = parsed.message || msg;
          if (parsed.statusCode === 403) msg = 'Access Denied: Only Administrators can create employee records.';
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
      <FeedbackToast message={message} variant="success" onClose={() => setMessage('')} />

      <div className="d-flex flex-column flex-lg-row justify-content-between align-items-lg-end gap-3 mb-4">
        <div>
          <div className="text-uppercase text-secondary small fw-semibold">Employee Intake</div>
          <h1 className="page-title fw-bold mb-1">Add New Employee</h1>
          <p className="text-secondary mb-0">Create a single employee or import many from a CSV or Excel file.</p>
        </div>
        <Link href="/employees" className="btn btn-outline-secondary btn-lg">
          Back to Directory
        </Link>
      </div>

      <div className="panel-card p-4 mb-4">
        <div className="btn-group" role="tablist" aria-label="Add employees mode">
          <button className={`btn ${mode === 'single' ? 'btn-dark' : 'btn-outline-secondary'}`} onClick={() => setMode('single')} type="button">
            Single Employee
          </button>
          <button className={`btn ${mode === 'bulk' ? 'btn-dark' : 'btn-outline-secondary'}`} onClick={() => setMode('bulk')} type="button">
            Bulk Import
          </button>
        </div>
      </div>

      {mode === 'single' ? (
        <form className="panel-card p-4 d-grid gap-3" onSubmit={onSingleSubmit}>
          <div className="row g-3">
            <EmployeeFields form={form} onChange={setForm} />
            <div className="col-md-6">
              <label className="form-label">Marital Status</label>
              <select className="form-select" value={form.marriedStatus ?? 'SINGLE'} onChange={(event) => setForm({ ...form, marriedStatus: event.target.value as EmployeeDraft['marriedStatus'] })}>
                <option value="SINGLE">Single</option>
                <option value="MARRIED">Married</option>
                <option value="DIVORCED">Divorced</option>
                <option value="WIDOWED">Widowed</option>
              </select>
              <div className="form-text">SINGLE, MARRIED, DIVORCED or WIDOWED.</div>
            </div>
            <div className="col-md-6">
              <label className="form-label">Photo File (PNG / JPG / WEBP, auto-compressed &lt; 1 MB)</label>
              <input className="form-control" accept="image/png,image/jpeg,image/webp" onChange={handlePhotoChange} type="file" />
              <div className="form-text">Photos are automatically resized and compressed under 1 MB before upload.</div>
            </div>
          </div>

          {form.photoUrl ? (
            <div className="d-flex align-items-center gap-3">
              <img alt="Preview" src={form.photoUrl} className="employee-photo-preview" />
              <button className="btn btn-outline-secondary btn-sm" type="button" onClick={() => setForm({ ...form, photoUrl: '' })}>
                Remove Photo
              </button>
            </div>
          ) : null}

          <div className="d-flex justify-content-end gap-2">
            <Link href="/employees" className="btn btn-outline-secondary" role="button">
              Cancel
            </Link>
            <button className="btn btn-dark" disabled={loading || !canSubmit} type="submit">
              {loading ? 'Saving...' : 'Save Employee'}
            </button>
          </div>
        </form>
      ) : (
        <EmployeeBulkImport onError={setError} onMessage={setMessage} />
      )}
    </AppShell>
  );
}
