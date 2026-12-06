import type { Employee } from './types';
import { employeeDesignations } from './employee-designations';

export type EmployeeDraft = Omit<Employee, 'id' | 'loanEmployees' | 'deathLoanEmployees'>;

export const importFields = [
  ['employeeId', 'Employee Number'], ['fullName', 'Full Name'], ['dob', 'Date of Birth'], ['nicNumber', 'NIC Number'],
  ['phoneNumber', 'Phone Number'], ['email', 'Email'], ['gender', 'Gender'],
  ['designation', 'Designation'], ['designationOther', 'Other Designation'], ['grade', 'Grade'], ['marriedStatus', 'Marital Status'],
  ['dateOfJoinAssociation', 'Join Association Date'], ['dateOfAppointment', 'Appointment Date'],
  ['photoUrl', 'Photo URL'], ['dateOfRetirement', 'Retirement Date'],
  ['department', 'Department'], ['faculty', 'Faculty'],
] as const;

export type ImportField = typeof importFields[number][0];
export type ImportChoices = Partial<Record<ImportField, 'old' | 'new'>>;

// Handles commas, escaped quotes and line breaks inside quoted CSV fields.
export function parseCsv(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let value = '';
  let quoted = false;
  let closed = false;
  const source = text.replace(/^\uFEFF/, '');
  for (let i = 0; i < source.length; i++) {
    const char = source[i];
    if (quoted) {
      if (char === '"') {
        if (source[i + 1] === '"') { value += '"'; i++; }
        else { quoted = false; closed = true; }
      } else value += char;
    } else if (char === ',' || char === '\n' || char === '\r') {
      row.push(value.trim()); value = ''; closed = false;
      if (char !== ',') {
        if (row.some((cell) => cell !== '')) rows.push(row);
        row = [];
        if (char === '\r' && source[i + 1] === '\n') i++;
      }
    } else if (char === '"') {
      if (value.trim() || closed) throw new Error('Invalid CSV quote. Use double quotes around a complete field.');
      value = ''; quoted = true;
    } else {
      if (closed && char.trim()) throw new Error('Unexpected text after a quoted CSV field.');
      if (!closed) value += char;
    }
  }
  if (quoted) throw new Error('CSV contains an unclosed quoted field.');
  row.push(value.trim());
  if (row.some((cell) => cell !== '')) rows.push(row);
  return rows;
}

export function rowsToDrafts(rows: string[][]): Partial<EmployeeDraft>[] {
  if (rows.length < 2) throw new Error('Add at least one employee below the header row.');
  const normalize = (s: string) => s.toLowerCase().replace(/[\s_]/g, '');
  const headers = rows[0].map(normalize);
  if (new Set(headers).size !== headers.length) throw new Error('The file contains duplicate column headers.');
  const columns = importFields.map(([key]) => headers.indexOf(normalize(key)));
  // Also accept the display labels used by the previous Excel importer.
  const aliases: Partial<Record<ImportField, string>> = {
    employeeId: 'Employee Number', designationOther: 'Other Designation',
    marriedStatus: 'Marital Status', dateOfJoinAssociation: 'Join Association Date',
    dateOfAppointment: 'Appointment Date', dateOfRetirement: 'Retirement Date', dob: 'Date of Birth',
  };
  importFields.forEach(([key], i) => {
    if (columns[i] < 0 && aliases[key]) columns[i] = headers.indexOf(normalize(aliases[key]!));
  });
  if (!headers.includes(normalize('nicNumber'))) throw new Error('The nicNumber column is required. Download the CSV template for the expected headers.');
  return rows.slice(1).filter((row) => row.some((value) => value.trim())).map((row, index) => {
    if (row.length > headers.length) throw new Error(`Row ${index + 2}: too many values. Quote values containing commas.`);
    const draft: Record<string, string> = {};
    importFields.forEach(([key], i) => {
      if (columns[i] >= 0) draft[key] = (row[columns[i]] ?? '').trim();
    });
    if (draft.marriedStatus) draft.marriedStatus = draft.marriedStatus.toUpperCase();
    if (draft.gender) draft.gender = draft.gender.toUpperCase();
    if (draft.designation?.toLowerCase() === 'other' || draft.designation === 'வேறு / Other') draft.designation = 'OTHER';
    return draft as Partial<EmployeeDraft>;
  });
}

export function mergeEmployee(existing: Employee | null, incoming: Partial<EmployeeDraft>, choices: ImportChoices): Partial<EmployeeDraft> {
  if (!existing) return { ...incoming, designationOther: incoming.designation === 'OTHER' ? incoming.designationOther : '', marriedStatus: incoming.marriedStatus || 'SINGLE', dateOfRetirement: calculateRetirement(incoming.dob ?? '') };
  const merged: Record<string, unknown> = {};
  for (const [key] of importFields) {
    merged[key] = key !== 'nicNumber' && choices[key] === 'new' ? incoming[key] ?? '' : existing[key];
  }
  merged.dateOfRetirement = calculateRetirement(String(merged.dob ?? ''));
  if (merged.designation !== 'OTHER') merged.designationOther = '';
  return merged as Partial<EmployeeDraft>;
}

export function calculateRetirement(dob: string): string {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dob)) return '';
  const date = new Date(`${dob}T00:00:00Z`);
  if (!Number.isFinite(date.getTime()) || date.toISOString().slice(0, 10) !== dob) return '';
  return new Date(Date.UTC(date.getUTCFullYear() + 60, date.getUTCMonth(), date.getUTCDate())).toISOString().slice(0, 10);
}

export const employeeFormatHelp = {
  employeeId: '3-50 characters. Employee Number must be unique; CSV column: employeeId.',
  fullName: '2-150 characters.',
  nicNumber: '10-12 characters, e.g. 901234567V or 199012345678. Must be unique.',
  phoneNumber: 'Exactly 10 digits, e.g. 0771234567. Keep the leading zero; no spaces or country code.',
  email: 'Valid email address, e.g. name@example.com. Maximum 254 characters.',
  gender: 'Choose Male, Female or Other. CSV values: MALE, FEMALE, OTHER.',
  designation: 'Type to search the 44 designations. Select Other to enter your own; CSV uses the exact code or OTHER.',
  designationOther: 'Required only for OTHER: type 2-120 characters. Leave blank for a listed designation.',
  grade: 'Free text, 1-50 characters, e.g. Grade III or MS-1.',
  dob: 'YYYY-MM-DD, e.g. 1990-05-15. Must be in the past.',
  dateOfJoinAssociation: 'YYYY-MM-DD, e.g. 2020-01-15.',
  dateOfAppointment: 'YYYY-MM-DD, e.g. 2019-06-01.',
  dateOfRetirement: 'Calculated automatically as Date of Birth + 60 years; cannot be entered manually.',
  department: '2-120 characters.',
  faculty: '2-120 characters.',
} as const;

export function employeeErrors(draft: Partial<EmployeeDraft>): Partial<Record<ImportField, string>> {
  const errors: Partial<Record<ImportField, string>> = {};
  for (const [key, label, min, max] of [
    ['fullName', 'Full Name', 2, 150], ['nicNumber', 'NIC Number', 10, 12],
    ['employeeId', 'Employee ID', 3, 50], ['department', 'Department', 2, 120], ['faculty', 'Faculty', 2, 120],
  ] as const) {
    const size = draft[key]?.trim().length ?? 0;
    if (size < min || size > max) errors[key] = `${label} must be between ${min} and ${max} characters.`;
  }
  if (!/^[0-9]{10}$/.test(draft.phoneNumber ?? '')) errors.phoneNumber = 'Phone Number must contain exactly 10 digits, e.g. 0771234567.';
  if (!['MALE', 'FEMALE', 'OTHER'].includes(draft.gender ?? '')) errors.gender = 'Gender must be MALE, FEMALE or OTHER.';
  if (!(employeeDesignations as readonly string[]).includes(draft.designation ?? '')) errors.designation = 'Choose a listed designation, or OTHER and provide a custom designation.';
  if (draft.designation === 'OTHER' && ((draft.designationOther?.trim().length ?? 0) < 2 || draft.designationOther!.trim().length > 120)) errors.designationOther = 'Other Designation must contain 2 to 120 characters.';
  if (!draft.grade?.trim() || draft.grade.trim().length > 50) errors.grade = 'Grade is required and must contain 1 to 50 characters.';
  const email = draft.email?.trim() ?? '';
  const [local, domain] = email.split('@');
  if (email.length > 254 || !/^[A-Za-z0-9.!#$%&'*+/=?^_`{|}~-]+@[A-Za-z0-9](?:[A-Za-z0-9.-]*[A-Za-z0-9])?\.[A-Za-z]{2,}$/.test(email) || local.length > 64 || local.startsWith('.') || local.endsWith('.') || email.includes('..') || domain?.split('.').some((part) => part.startsWith('-') || part.endsWith('-') || part.length > 63)) errors.email = 'Email must be a valid address, e.g. name@example.com.';
  for (const key of ['dob', 'dateOfJoinAssociation', 'dateOfAppointment'] as const) {
    const value = draft[key];
    const date = new Date(`${value}T00:00:00Z`);
    if (!value || !/^\d{4}-\d{2}-\d{2}$/.test(value) || !Number.isFinite(date.getTime()) || date.toISOString().slice(0, 10) !== value) {
      errors[key] = `${importFields.find(([field]) => field === key)![1]} must use a valid YYYY-MM-DD date.`;
    }
  }
  if (!errors.dob && new Date(draft.dob!) >= new Date()) errors.dob = 'Date of Birth must be in the past.';
  if (!['SINGLE', 'MARRIED', 'DIVORCED', 'WIDOWED'].includes(draft.marriedStatus ?? '')) errors.marriedStatus = 'Marital Status must be SINGLE, MARRIED, DIVORCED or WIDOWED.';
  const retirement = calculateRetirement(draft.dob ?? '');
  if (draft.dateOfRetirement && retirement && draft.dateOfRetirement !== retirement) errors.dateOfRetirement = `Retirement Date must be Date of Birth + 60 years (${retirement}).`;
  return errors;
}

export function validateImport(draft: Partial<EmployeeDraft>): string | null {
  const errors = Object.values(employeeErrors(draft));
  if (draft.photoUrl && !/^(https?:\/\/|\/uploads\/employees\/)/i.test(draft.photoUrl)) errors.push('Photo URL must be an HTTP(S) URL or an existing /uploads/employees/ path.');
  return errors.length ? errors.join(' ') : null;
}
