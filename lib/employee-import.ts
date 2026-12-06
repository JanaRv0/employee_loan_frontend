import type { Employee } from './types';

export type EmployeeDraft = Omit<Employee, 'id' | 'loanEmployees' | 'deathLoanEmployees'>;

export const importFields = [
  ['fullName', 'Full Name'], ['dob', 'Date of Birth'], ['nicNumber', 'NIC Number'],
  ['employeeId', 'Employee ID'], ['marriedStatus', 'Marital Status'],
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
    marriedStatus: 'Marital Status', dateOfJoinAssociation: 'Join Association Date',
    dateOfAppointment: 'Appointment Date', dateOfRetirement: 'Retirement Date', dob: 'Date of Birth',
  };
  importFields.forEach(([key], i) => {
    if (columns[i] < 0 && aliases[key]) columns[i] = headers.indexOf(normalize(aliases[key]!));
  });
  if (columns[2] < 0) throw new Error('The nicNumber column is required. Download the CSV template for the expected headers.');
  return rows.slice(1).filter((row) => row.some((value) => value.trim())).map((row, index) => {
    if (row.length > headers.length) throw new Error(`Row ${index + 2}: too many values. Quote values containing commas.`);
    const draft: Record<string, string> = {};
    importFields.forEach(([key], i) => {
      if (columns[i] >= 0) draft[key] = (row[columns[i]] ?? '').trim();
    });
    if (draft.marriedStatus) draft.marriedStatus = draft.marriedStatus.toUpperCase();
    return draft as Partial<EmployeeDraft>;
  });
}

export function mergeEmployee(existing: Employee | null, incoming: Partial<EmployeeDraft>, choices: ImportChoices): Partial<EmployeeDraft> {
  if (!existing) return { ...incoming, marriedStatus: incoming.marriedStatus || 'SINGLE' };
  const merged: Record<string, unknown> = {};
  for (const [key] of importFields) {
    merged[key] = key !== 'nicNumber' && choices[key] === 'new' ? incoming[key] ?? '' : existing[key];
  }
  return merged as Partial<EmployeeDraft>;
}

export function validateImport(draft: Partial<EmployeeDraft>): string | null {
  for (const [key, label, min, max] of [
    ['fullName', 'Full Name', 2, 150], ['nicNumber', 'NIC Number', 3, 50],
    ['employeeId', 'Employee ID', 3, 50], ['department', 'Department', 2, 120], ['faculty', 'Faculty', 2, 120],
  ] as const) {
    const size = draft[key]?.trim().length ?? 0;
    if (size < min || size > max) return `${label} must be between ${min} and ${max} characters.`;
  }
  for (const key of ['dob', 'dateOfJoinAssociation', 'dateOfAppointment', 'dateOfRetirement'] as const) {
    const value = draft[key];
    if (!value && key === 'dateOfRetirement') continue;
    const date = new Date(`${value}T00:00:00Z`);
    if (!value || !/^\d{4}-\d{2}-\d{2}$/.test(value) || !Number.isFinite(date.getTime()) || date.toISOString().slice(0, 10) !== value) {
      return `${importFields.find(([field]) => field === key)![1]} must use a valid YYYY-MM-DD date.`;
    }
  }
  if (new Date(draft.dob!) >= new Date()) return 'Date of Birth must be in the past.';
  if (!['SINGLE', 'MARRIED', 'DIVORCED', 'WIDOWED'].includes(draft.marriedStatus ?? '')) return 'Marital Status must be SINGLE, MARRIED, DIVORCED or WIDOWED.';
  if (draft.photoUrl && !/^(https?:\/\/|\/uploads\/employees\/)/i.test(draft.photoUrl)) return 'Photo URL must be an HTTP(S) URL or an existing /uploads/employees/ path.';
  return null;
}
