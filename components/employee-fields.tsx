'use client';

import { useId, useState } from 'react';
import type { ChangeEventHandler } from 'react';
import { calculateRetirement, employeeErrors } from '@/lib/employee-import';
import type { EmployeeDraft, ImportField } from '@/lib/employee-import';
import { getPhotoUrl } from '@/lib/image-utils';
import { DesignationPicker } from './designation-picker';

const sections = [
  { title: 'Personal details', fields: ['employeeId', 'nicNumber', 'fullName', 'dob', 'gender', 'marriedStatus'] },
  { title: 'Contact details', fields: ['phoneNumber', 'email'] },
  { title: 'Employment details', fields: ['designation', 'grade', 'department', 'faculty', 'dateOfAppointment', 'dateOfJoinAssociation', 'dateOfRetirement'] },
] as const;

const labels: Partial<Record<ImportField, string>> = {
  employeeId: 'Employee Number', nicNumber: 'NIC Number', fullName: 'Full Name', dob: 'Date of Birth',
  gender: 'Gender', marriedStatus: 'Marital Status', phoneNumber: 'Phone Number', email: 'Email',
  designation: 'Designation', grade: 'Grade', department: 'Department', faculty: 'Faculty',
  dateOfAppointment: 'Appointment Date', dateOfJoinAssociation: 'Association Join Date', dateOfRetirement: 'Retirement Date',
};

export function EmployeeFields({ form, onChange, onPhotoChange, lockedFields = [] }: {
  form: Partial<EmployeeDraft>;
  onChange: (form: Partial<EmployeeDraft>) => void;
  onPhotoChange?: ChangeEventHandler<HTMLInputElement>;
  lockedFields?: ImportField[];
}) {
  const prefix = useId();
  const [touched, setTouched] = useState<Partial<Record<ImportField, boolean>>>({});
  const errors = employeeErrors(form);
  function change(key: ImportField, value: string) {
    if (key === 'department' || key === 'faculty') value = value.toUpperCase();
    setTouched((current) => ({ ...current, [key]: true }));
    onChange({ ...form, [key]: value, ...(key === 'dob' ? { dateOfRetirement: calculateRetirement(value) } : {}) });
  }
  function field(key: ImportField) {
    const id = `${prefix}-${key}`;
    const computed = key === 'dateOfRetirement';
    const required = key === 'employeeId' || key === 'nicNumber';
    const value = computed ? calculateRetirement(form.dob ?? '') : form[key] ?? '';
    const error = !computed && (touched[key] || Boolean(value)) ? errors[key] : undefined;
    const describedBy = error ? `${id}-error` : undefined;
    const isDate = key === 'dob' || key.startsWith('dateOf');
    return <div className="col-md-6 col-xl-4" key={key}>
      <label className="form-label" htmlFor={id}>{labels[key]}{required ? <span className="text-danger"> *</span> : null}{computed ? <span className="employee-auto-badge">Auto</span> : null}</label>
      {key === 'designation' ? <DesignationPicker id={id} value={value} onChange={(value) => change(key, value)} error={error} describedBy={describedBy} />
        : key === 'gender' || key === 'marriedStatus' ? <select id={id} className={`form-select${error ? ' is-invalid' : ''}`} value={value}
          aria-invalid={Boolean(error)} aria-describedby={describedBy} onChange={(event) => change(key, event.target.value)}>
          <option value="">Select</option>
          {(key === 'gender' ? [['MALE', 'Male'], ['FEMALE', 'Female'], ['OTHER', 'Other']] : [['SINGLE', 'Single'], ['MARRIED', 'Married'], ['DIVORCED', 'Divorced'], ['WIDOWED', 'Widowed']]).map(([code, label]) => <option key={code} value={code}>{label}</option>)}
        </select> : <input id={id} className={`form-control${error ? ' is-invalid' : ''}`} type={isDate ? 'date' : key === 'email' ? 'email' : 'text'}
          value={value} readOnly={computed || lockedFields.includes(key)} required={required}
          maxLength={key === 'nicNumber' ? 12 : key === 'phoneNumber' ? 10 : key === 'email' ? 254 : key === 'fullName' ? 150 : key === 'employeeId' || key === 'grade' ? 50 : 120}
          minLength={key === 'nicNumber' ? 10 : key === 'phoneNumber' ? 1 : key === 'employeeId' ? 3 : key === 'grade' ? 1 : isDate || key === 'email' ? undefined : 2}
          inputMode={key === 'phoneNumber' ? 'numeric' : undefined} pattern={key === 'phoneNumber' ? '[0-9]{1,10}' : undefined}
          placeholder={key === 'phoneNumber' ? '0771234567' : key === 'nicNumber' ? '199012345678' : key === 'email' ? 'name@example.com' : key === 'grade' ? 'Grade III' : undefined}
          aria-invalid={Boolean(error)} aria-describedby={describedBy}
          onBlur={() => setTouched((current) => ({ ...current, [key]: true }))} onChange={(event) => change(key, event.target.value)} />}
      {error ? <div id={describedBy} className="invalid-feedback d-block">{error}</div> : null}
    </div>;
  }
  return <>
    <p className="small text-secondary mb-0">Only Employee Number and NIC Number are required.</p>
    {sections.map((section) => <fieldset key={section.title} className="employee-form-section">
      <legend>{section.title}</legend>
      <div className="row g-3">{section.fields.map(field)}</div>
    </fieldset>)}
    {onPhotoChange ? <fieldset className="employee-form-section">
      <legend>Photo</legend>
      <div className="d-flex flex-wrap align-items-center gap-3">
        {form.photoUrl ? <img alt="Employee photo preview" src={getPhotoUrl(form.photoUrl, form.fullName || form.employeeId || 'Employee')} className="employee-photo-preview" /> : null}
        <div><label className="visually-hidden" htmlFor={`${prefix}-photo`}>Upload photo</label><input id={`${prefix}-photo`} className="form-control" accept="image/png,image/jpeg,image/webp" onChange={onPhotoChange} type="file" /></div>
        {form.photoUrl ? <button className="btn btn-outline-secondary btn-sm" type="button" onClick={() => onChange({ ...form, photoUrl: '' })}>Remove</button> : null}
      </div>
    </fieldset> : null}
  </>;
}
