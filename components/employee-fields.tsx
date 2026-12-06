'use client';

import { useId, useState } from 'react';
import { calculateRetirement, employeeErrors, employeeFormatHelp } from '@/lib/employee-import';
import type { EmployeeDraft, ImportField } from '@/lib/employee-import';
import { DesignationPicker } from './designation-picker';

export function EmployeeFields({ form, onChange }: {
  form: Partial<EmployeeDraft>;
  onChange: (form: Partial<EmployeeDraft>) => void;
}) {
  const prefix = useId();
  const [touched, setTouched] = useState<Partial<Record<ImportField, boolean>>>({});
  const errors = employeeErrors(form);
  const change = (key: ImportField, value: string) => {
    setTouched((current) => ({ ...current, [key]: true }));
    onChange({ ...form, [key]: value,
      ...(key === 'designation' && value !== 'OTHER' ? { designationOther: '' } : {}),
      ...(key === 'dob' ? { dateOfRetirement: calculateRetirement(value) } : {}),
    });
  };
  return <>{(Object.keys(employeeFormatHelp) as Array<keyof typeof employeeFormatHelp>).map((key) => {
    if (key === 'designationOther' && form.designation !== 'OTHER') return null;
    const id = `${prefix}-${key}`;
    const computed = key === 'dateOfRetirement';
    const value = computed ? calculateRetirement(form.dob ?? '') : form[key] ?? '';
    const error = !computed && (touched[key] || Boolean(value)) ? errors[key] : undefined;
    const label = { fullName: 'Full Name', employeeId: 'Employee Number', nicNumber: 'NIC Number',
      email: 'Email', designation: 'Designation', designationOther: 'Other Designation', grade: 'Grade',
      phoneNumber: 'Phone Number', gender: 'Gender', dob: 'Date of Birth',
      dateOfJoinAssociation: 'Join Association Date', dateOfAppointment: 'Appointment Date',
      dateOfRetirement: 'Retirement Date', department: 'Department', faculty: 'Faculty' }[key];
    const isDate = key === 'dob' || key.startsWith('dateOf');
    return <div className="col-md-6" key={key}>
      <label className="form-label" htmlFor={id}>{label}{!computed ? ' *' : ''}</label>
      {key === 'designation' ? <DesignationPicker id={id} value={value} onChange={(value) => change(key, value)} error={error}
        describedBy={`${id}-help${error ? ` ${id}-error` : ''}`} /> : key === 'gender' ? <select id={id} className={`form-select${error ? ' is-invalid' : ''}`} value={value} required
        aria-invalid={Boolean(error)} aria-describedby={`${id}-help${error ? ` ${id}-error` : ''}`}
        onChange={(event) => change(key, event.target.value)}>
        <option value="">Select gender</option><option value="MALE">Male</option><option value="FEMALE">Female</option><option value="OTHER">Other</option>
      </select> : <input id={id} className={`form-control${error ? ' is-invalid' : ''}`} type={isDate ? 'date' : key === 'email' ? 'email' : 'text'}
        value={value} readOnly={computed} required={!computed}
        maxLength={key === 'nicNumber' ? 12 : key === 'phoneNumber' ? 10 : key === 'email' ? 254 : key === 'fullName' ? 150 : key === 'employeeId' || key === 'grade' ? 50 : 120}
        minLength={key === 'nicNumber' ? 10 : key === 'phoneNumber' ? 10 : key === 'employeeId' ? 3 : key === 'grade' ? 1 : isDate || key === 'email' ? undefined : 2}
        inputMode={key === 'phoneNumber' ? 'numeric' : undefined} pattern={key === 'phoneNumber' ? '[0-9]{10}' : undefined}
        placeholder={key === 'phoneNumber' ? '0771234567' : key === 'nicNumber' ? '199012345678' : key === 'email' ? 'name@example.com' : key === 'grade' ? 'Grade III' : undefined}
        aria-invalid={Boolean(error)} aria-describedby={`${id}-help${error ? ` ${id}-error` : ''}`}
        onBlur={() => setTouched((current) => ({ ...current, [key]: true }))}
        onChange={(event) => change(key, event.target.value)} />}
      <div id={`${id}-help`} className="form-text">{employeeFormatHelp[key]}</div>
      {error ? <div id={`${id}-error`} className="invalid-feedback d-block">{error}</div> : null}
    </div>;
  })}</>;
}
