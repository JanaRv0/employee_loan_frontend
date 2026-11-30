'use client';

import Link from 'next/link';
import { useMemo, useState } from 'react';
import { readSheet } from 'read-excel-file/browser';
import { AppShell } from '@/components/app-shell';
import { FeedbackToast } from '@/components/feedback-toast';
import { apiRequest } from '@/lib/api';
import { compressAndValidateImage, formatBytes } from '@/lib/image-utils';
import type { Employee } from '@/lib/types';

type EmployeeDraft = Omit<Employee, 'id' | 'loanEmployees' | 'deathLoanEmployees'>;

const emptyForm: Partial<EmployeeDraft> = {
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

function toEmployeePayload(form: Partial<EmployeeDraft>) {
  return {
    fullName: String(form.fullName ?? '').trim(),
    dob: String(form.dob ?? ''),
    nicNumber: String(form.nicNumber ?? '').trim(),
    employeeId: String(form.employeeId ?? '').trim(),
    marriedStatus: form.marriedStatus ?? 'SINGLE',
    dateOfJoinAssociation: String(form.dateOfJoinAssociation ?? ''),
    dateOfAppointment: String(form.dateOfAppointment ?? ''),
    photoUrl: String(form.photoUrl ?? '').trim() || undefined,
    dateOfRetirement: String(form.dateOfRetirement ?? '').trim() || undefined,
    department: String(form.department ?? '').trim(),
    faculty: String(form.faculty ?? '').trim(),
  };
}

function validateEmployeeForm(form: Partial<EmployeeDraft>): string | null {
  if ((form.fullName?.trim().length ?? 0) < 2) return 'Full Name must be at least 2 characters.';
  if ((form.employeeId?.trim().length ?? 0) < 3) return 'Employee ID must be at least 3 characters.';
  if ((form.nicNumber?.trim().length ?? 0) < 3) return 'NIC Number must be at least 3 characters.';
  if (!form.dob || new Date(form.dob) >= new Date()) return 'Date of Birth must be a valid past date.';
  if (!form.dateOfAppointment) return 'Appointment Date is required.';
  if (!form.dateOfJoinAssociation) return 'Join Association date is required.';
  if ((form.department?.trim().length ?? 0) < 2) return 'Department must be at least 2 characters.';
  if ((form.faculty?.trim().length ?? 0) < 2) return 'Faculty must be at least 2 characters.';
  return null;
}

export default function NewEmployeePage() {
  const [mode, setMode] = useState<'single' | 'bulk'>('single');
  const [form, setForm] = useState<Partial<EmployeeDraft>>(emptyForm);
  const [bulkRows, setBulkRows] = useState<Partial<EmployeeDraft>[]>([]);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const canSubmit = useMemo(() => {
    return Boolean(form.fullName && form.dob && form.nicNumber && form.employeeId && form.dateOfJoinAssociation && form.dateOfAppointment && form.department && form.faculty);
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
    const validationError = validateEmployeeForm(form);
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

  async function onBulkFile(event: React.ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    if (!file) return;
    setError('');
    setMessage('');

    try {
      let rows: Record<string, string>[] = [];

      if (file.name.toLowerCase().endsWith('.csv')) {
        const text = await file.text();
        const lines = text.split(/\r?\n/).filter((line) => line.trim() !== '');
        if (lines.length > 1) {
          const headers = lines[0].split(',').map((h) => h.trim().replace(/^"|"$/g, ''));
          rows = lines.slice(1).map((line) => {
            const values = line.split(',').map((v) => v.trim().replace(/^"|"$/g, ''));
            const obj: Record<string, string> = {};
            headers.forEach((h, idx) => {
              obj[h] = values[idx] ?? '';
            });
            return obj;
          });
        }
      } else {
        const rawRows = await readSheet(file);
        if (rawRows.length > 1) {
          const headers = rawRows[0].map((cell) => String(cell ?? '').trim());
          rows = rawRows.slice(1).map((cells) => {
            const obj: Record<string, string> = {};
            headers.forEach((h, idx) => {
              const val = cells[idx];
              obj[h] = val instanceof Date ? val.toISOString().slice(0, 10) : String(val ?? '').trim();
            });
            return obj;
          });
        }
      }

      setBulkRows(
        rows.map((row: Record<string, string>) => ({
          fullName: row.fullName || row['Full Name'],
          dob: row.dob || row['DOB'],
          nicNumber: row.nicNumber || row['NIC Number'],
          employeeId: row.employeeId || row['Employee ID'],
          marriedStatus: (String(row.marriedStatus || row['Married Status'] || 'SINGLE').toUpperCase() as EmployeeDraft['marriedStatus']),
          dateOfJoinAssociation: row.dateOfJoinAssociation || row['Date Of Join Association'],
          dateOfAppointment: row.dateOfAppointment || row['Date Of Appointment'],
          photoUrl: row.photoUrl || row['Photo Url'] || '',
          dateOfRetirement: row.dateOfRetirement || row['Date Of Retirement'] || '',
          department: row.department || row['Department'],
          faculty: row.faculty || row['Faculty'],
        }))
      );
      setMessage(`Loaded ${rows.length} employee row(s) from the spreadsheet.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to read the spreadsheet.');
    }
  }

  async function importBulk() {
    if (bulkRows.length === 0) return;
    setLoading(true);
    setError('');
    setMessage('');
    try {
      for (const row of bulkRows) {
        // Intentionally sequential so one bad row surfaces a useful error immediately.
        await createEmployee(row);
      }
      setMessage(`Imported ${bulkRows.length} employee row(s).`);
      setBulkRows([]);
    } catch (err) {
      let msg = 'Failed to import employees.';
      if (err instanceof Error) {
        try {
          const parsed = JSON.parse(err.message);
          msg = parsed.message || msg;
          if (parsed.statusCode === 403) msg = 'Access Denied: Bulk import requires Administrator privileges.';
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
          <p className="text-secondary mb-0">Create a single employee or import many from an Excel file.</p>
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
            <Field label="Full Name" value={form.fullName ?? ''} onChange={(value) => setForm({ ...form, fullName: value })} required />
            <Field label="Employee ID" value={form.employeeId ?? ''} onChange={(value) => setForm({ ...form, employeeId: value })} required />
            <Field label="NIC Number" value={form.nicNumber ?? ''} onChange={(value) => setForm({ ...form, nicNumber: value })} required />
            <Field label="Date of Birth" type="date" value={form.dob ?? ''} onChange={(value) => setForm({ ...form, dob: value })} required />
            <Field label="Join Association" type="date" value={form.dateOfJoinAssociation ?? ''} onChange={(value) => setForm({ ...form, dateOfJoinAssociation: value })} required />
            <Field label="Appointment Date" type="date" value={form.dateOfAppointment ?? ''} onChange={(value) => setForm({ ...form, dateOfAppointment: value })} required />
            <Field label="Retirement Date" type="date" value={form.dateOfRetirement ?? ''} onChange={(value) => setForm({ ...form, dateOfRetirement: value })} />
            <div className="col-md-6">
              <label className="form-label">Marital Status</label>
              <select className="form-select" value={form.marriedStatus ?? 'SINGLE'} onChange={(event) => setForm({ ...form, marriedStatus: event.target.value as EmployeeDraft['marriedStatus'] })}>
                <option value="SINGLE">Single</option>
                <option value="MARRIED">Married</option>
                <option value="DIVORCED">Divorced</option>
                <option value="WIDOWED">Widowed</option>
              </select>
            </div>
            <Field label="Department" value={form.department ?? ''} onChange={(value) => setForm({ ...form, department: value })} required />
            <Field label="Faculty" value={form.faculty ?? ''} onChange={(value) => setForm({ ...form, faculty: value })} required />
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
        <div className="row g-4">
          <div className="col-lg-6">
            <div className="panel-card p-4 h-100">
              <h2 className="h5 fw-bold mb-3">Bulk Excel Import</h2>
              <p className="text-secondary">Upload an Excel file with columns like: fullName, dob, nicNumber, employeeId, marriedStatus, dateOfJoinAssociation, dateOfAppointment, photoUrl, dateOfRetirement, department, faculty.</p>
              <input className="form-control" accept=".xlsx,.xls" onChange={onBulkFile} type="file" />
              <div className="form-text mt-2">Each row will be sent to the current API one by one.</div>
              {bulkRows.length ? (
                <button className="btn btn-dark mt-3" disabled={loading} onClick={importBulk} type="button">
                  {loading ? 'Importing...' : `Import ${bulkRows.length} Employee(s)`}
                </button>
              ) : null}
            </div>
          </div>
          <div className="col-lg-6">
            <div className="panel-card p-4 h-100">
              <h2 className="h5 fw-bold mb-3">Preview</h2>
              {bulkRows.length ? (
                <div className="table-responsive">
                  <table className="table table-sm align-middle mb-0">
                    <thead>
                      <tr>
                        <th>Name</th>
                        <th>ID</th>
                        <th>Dept</th>
                      </tr>
                    </thead>
                    <tbody>
                      {bulkRows.map((row, index) => (
                        <tr key={`${row.employeeId ?? index}`}>
                          <td>{row.fullName}</td>
                          <td>{row.employeeId}</td>
                          <td>{row.department}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ) : (
                <div className="text-secondary">No spreadsheet loaded yet.</div>
              )}
            </div>
          </div>
        </div>
      )}
    </AppShell>
  );
}

function Field({
  label,
  value,
  onChange,
  type = 'text',
  required = false,
}: Readonly<{
  label: string;
  value: string;
  onChange: (value: string) => void;
  type?: string;
  required?: boolean;
}>) {
  return (
    <div className="col-md-6">
      <label className="form-label">{label}</label>
      <input className="form-control" type={type} value={value} onChange={(event) => onChange(event.target.value)} required={required} />
    </div>
  );
}