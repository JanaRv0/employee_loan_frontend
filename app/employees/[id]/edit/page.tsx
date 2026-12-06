'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { AppShell } from '@/components/app-shell';
import { FeedbackToast } from '@/components/feedback-toast';
import { apiRequest } from '@/lib/api';
import { compressAndValidateImage, formatBytes, getPhotoUrl } from '@/lib/image-utils';
import type { Employee } from '@/lib/types';
import { EmployeeFields } from '@/components/employee-fields';
import { calculateRetirement, employeeErrors } from '@/lib/employee-import';

type EmployeeDraft = Omit<Employee, 'id' | 'loanEmployees' | 'deathLoanEmployees'>;

export default function EditEmployeePage() {
  const { id } = useParams();
  const router = useRouter();
  const [form, setForm] = useState<Partial<EmployeeDraft> | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');

  useEffect(() => {
    apiRequest<Employee>(`/employees/${id}`)
      .then((data) => setForm({ ...data, dateOfRetirement: calculateRetirement(data.dob), photoUrl: data.photoUrl ?? '' }))
      .catch((err) => setError(err instanceof Error ? err.message : 'Failed to load employee details.'));
  }, [id]);

  async function handlePhotoChange(event: React.ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    if (!file) return;
    setError('');
    setMessage('');
    try {
      const result = await compressAndValidateImage(file);
      setForm((current) => (current ? { ...current, photoUrl: result.dataUrl } : current));
      setMessage(
        `Photo compressed (${formatBytes(result.originalBytes)} → ${formatBytes(result.compressedBytes)}) and ready to save.`,
      );
    } catch (err) {
      event.target.value = '';
      setError(err instanceof Error ? err.message : 'Failed to process photo.');
    }
  }

  async function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!form) return;
    const validationError = Object.values(employeeErrors(form))[0];
    if (validationError) { setError(validationError); return; }
    setLoading(true);
    setError('');
    try {
      await apiRequest(`/employees/${id}`, {
        method: 'PATCH',
        body: JSON.stringify({
          ...form,
          designationOther: form.designation === 'OTHER' ? form.designationOther?.trim() : undefined,
          photoUrl: form.photoUrl?.trim() || undefined,
          dateOfRetirement: calculateRetirement(form.dob ?? '') || undefined,
        }),
      });
      router.push(`/employees/${id}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to update employee record.');
    } finally {
      setLoading(false);
    }
  }

  if (!form && !error) return <AppShell><div className="p-4">Loading...</div></AppShell>;

  return (
    <AppShell>
      <FeedbackToast message={error} onClose={() => setError('')} />
      <FeedbackToast message={message} variant="success" onClose={() => setMessage('')} />

      <div className="d-flex flex-column flex-lg-row justify-content-between align-items-lg-end gap-3 mb-4">
        <div>
          <div className="text-uppercase text-secondary small fw-semibold">Employee Intake</div>
          <h1 className="page-title fw-bold mb-1">Edit Employee</h1>
          <p className="text-secondary mb-0">Adjust details, replace the photo, and save the updated profile.</p>
        </div>
        <Link href="/employees" className="btn btn-outline-secondary btn-lg">
          Back to Directory
        </Link>
      </div>

      {form ? (
        <form className="panel-card p-4 d-grid gap-3" onSubmit={onSubmit}>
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
            <img alt="Preview" src={getPhotoUrl(form.photoUrl, form.fullName ?? 'Employee')} className="employee-photo-preview" />
          ) : null}

          <div className="d-flex justify-content-end gap-2">
            <button className="btn btn-outline-secondary" onClick={() => router.back()} type="button">
              Cancel
            </button>
            <button className="btn btn-dark" disabled={loading} type="submit">
              {loading ? 'Updating...' : 'Update Employee'}
            </button>
          </div>
        </form>
      ) : null}
    </AppShell>
  );
}
