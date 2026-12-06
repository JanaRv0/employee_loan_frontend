'use client';

import { useState } from 'react';
import { readSheet } from 'read-excel-file/browser';
import { apiRequest } from '@/lib/api';
import { getAuthUser } from '@/lib/auth';
import { calculateRetirement, employeeFormatHelp, importFields, mergeEmployee, parseCsv, rowsToDrafts, validateImport } from '@/lib/employee-import';
import type { EmployeeDraft, ImportChoices, ImportField } from '@/lib/employee-import';
import type { Employee } from '@/lib/types';
import { employeeDesignations } from '@/lib/employee-designations';

interface ReviewRow {
  line: number;
  incoming: Partial<EmployeeDraft>;
  existing: Employee | null;
  choices: ImportChoices;
  reviewed: boolean;
}

export function EmployeeBulkImport({ onError, onMessage }: {
  onError: (message: string) => void;
  onMessage: (message: string) => void;
}) {
  const [rows, setRows] = useState<ReviewRow[]>([]);
  const [busy, setBusy] = useState(false);
  const [progress, setProgress] = useState('');
  const [needsReload, setNeedsReload] = useState(false);
  const isAdmin = getAuthUser()?.role === 'ADMIN';
  const pending = rows.filter((row) => row.existing && !row.reviewed).length;

  function downloadFormatGuide() {
    const content = [
      'EMPLOYEE BULK UPLOAD: FORMAT AND REJECTION REASONS',
      'Use the CSV template headers. Replace its fictional example row. Maximum 1,000 employees per file.',
      'Keep phone numbers, NICs and employee IDs as text in Excel to preserve leading zeroes.',
      '',
      ...Object.entries(employeeFormatHelp).map(([key, help]) => `${key}: ${help}`),
      'marriedStatus: SINGLE, MARRIED, DIVORCED or WIDOWED. Optional; leave blank when unknown.',
      'photoUrl: optional; HTTP(S) URL or an existing /uploads/employees/ path.',
      '',
      'Required: employeeId and nicNumber only. Every other field is optional; blank values are stored as NULL.',
      'Use only the designation column. Enter a listed code or the actual custom job title in this column, e.g. Research Support Officer. Do not enter Other by itself.',
      'dateOfRetirement: leave blank. Calculated from the DOB selected during review; stays NULL when DOB is blank.',
      'Rejected rows: invalid lengths, invalid phone/email, unsupported supplied gender or designation, Other without an actual title, invalid dates, future DOB, duplicate employee number, or repeated NIC in the file.',
      'An existing database NIC opens field-by-field review. It does not create another employee.',
      'Confirm matching employees before saving. Invalid selected values show their rejection reasons in the preview.',
      '', 'SUGGESTED DESIGNATION CODES (or enter your own title in the same column)', ...employeeDesignations.filter((value) => value !== 'OTHER'),
    ].join('\r\n');
    const url = URL.createObjectURL(new Blob([content], { type: 'text/plain;charset=utf-8' }));
    const anchor = document.createElement('a');
    anchor.href = url; anchor.download = 'employee-bulk-upload-format.txt'; anchor.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  function choose(line: number, key: ImportField, value: 'old' | 'new') {
    setRows((current) => current.map((row) => row.line === line
      ? { ...row, choices: { ...row.choices, [key]: value }, reviewed: false } : row));
  }

  async function loadFile(event: React.ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    if (!file) return;
    setBusy(true); setRows([]); setNeedsReload(false); onError(''); onMessage('');
    try {
      let cells: string[][];
      if (file.name.toLowerCase().endsWith('.csv')) cells = parseCsv(await file.text());
      else if (file.name.toLowerCase().endsWith('.xlsx')) {
        cells = (await readSheet(file)).map((row) => row.map((cell) =>
          cell instanceof Date ? cell.toISOString().slice(0, 10) : String(cell ?? '').trim()));
      } else throw new Error('Please upload a CSV or XLSX file.');
      const drafts = rowsToDrafts(cells);
      if (!drafts.length) throw new Error('The file has no employee rows.');
      if (drafts.length > 1000) throw new Error('Upload a maximum of 1,000 employees per file.');
      const seen = new Set<string>();
      for (const [index, draft] of drafts.entries()) {
        const nic = draft.nicNumber ?? '';
        if (nic.length < 10 || nic.length > 12) throw new Error(`Row ${index + 2}: NIC must be between 10 and 12 characters.`);
        if (seen.has(nic)) throw new Error(`Row ${index + 2}: NIC ${nic} appears more than once in this file. Keep one row per employee.`);
        seen.add(nic);
      }
      setProgress(`Checking ${drafts.length} employee(s)...`);
      const { employees } = await apiRequest<{ employees: Employee[] }>('/employees/bulk-preview', {
        method: 'POST', body: JSON.stringify({ nicNumbers: drafts.map((draft) => draft.nicNumber) }),
      });
      const byNic = new Map(employees.map((employee) => [employee.nicNumber, employee]));
      const review: ReviewRow[] = drafts.map((incoming, index) => {
        const existing = byNic.get(incoming.nicNumber!) ?? null;
        return { line: index + 2, incoming, existing, choices: {}, reviewed: !existing };
      });
      setRows(review);
      const matches = review.filter((row) => row.existing).length;
      onMessage(`Loaded ${review.length} employee(s): ${review.length - matches} new, ${matches} matching NIC(s) to review.`);
    } catch (error) {
      onError(error instanceof Error ? error.message : 'Unable to read this file.');
    } finally {
      setBusy(false); setProgress(''); event.target.value = '';
    }
  }

  async function save() {
    if (busy || needsReload || pending || !rows.length) return;
    onError(''); onMessage('');
    // Validate every selected result before saving the first employee.
    const payloads = rows.map((row) => mergeEmployee(row.existing, row.incoming, row.choices));
    const employeeIds = new Set<string>();
    for (const [index, payload] of payloads.entries()) {
      const error = validateImport(payload);
      if (error) { onError(`Row ${rows[index].line}: ${error}`); return; }
      if (employeeIds.has(payload.employeeId!)) {
        onError(`Row ${rows[index].line}: Employee ID ${payload.employeeId} is selected more than once.`); return;
      }
      employeeIds.add(payload.employeeId!);
    }
    setBusy(true);
    let saved = 0;
    try {
      setProgress(`Saving ${rows.length} employee(s)...`);
      const { results } = await apiRequest<{ results: Array<{ success: boolean; message?: string }> }>('/employees/bulk', {
        method: 'POST',
        body: JSON.stringify({ rows: rows.map((row, index) => ({
          existingId: row.existing?.id,
          employee: { ...payloads[index], photoUrl: payloads[index].photoUrl || undefined,
            dateOfRetirement: payloads[index].dateOfRetirement || undefined },
        })) }),
      });
      saved = results.filter((result) => result.success).length;
      // Remove completed rows so a retry cannot create duplicate requests or records.
      setRows((current) => current.slice(saved));
      const rejected = results.find((result) => !result.success);
      if (rejected) {
        onError(`Row ${rows[saved].line}: ${rejected.message ?? 'Unable to save employee.'} ${saved} row(s) completed; remaining rows are kept for retry.`);
        return;
      }
      onMessage(isAdmin ? `Saved ${saved} employee(s).` : `Submitted ${saved} employee change request(s) for administrator approval.`);
    } catch (error) {
      setNeedsReload(true);
      onError(`${error instanceof Error ? error.message : 'Unable to confirm the upload result.'} Check the directory or pending requests before uploading again; some rows may have saved.`);
    } finally { setBusy(false); setProgress(''); }
  }

  return (
    <div className="d-grid gap-4">
      <div className="panel-card p-4">
        <div className="d-flex flex-wrap justify-content-between align-items-center gap-3 mb-3">
          <h2 className="h5 fw-bold mb-0">Bulk Employee Upload</h2>
          <div className="d-flex flex-wrap gap-2">
            <a className="btn btn-outline-secondary" href="/templates/employee-bulk-upload.csv" download>Download CSV Template</a>
            <button className="btn btn-outline-secondary" type="button" onClick={downloadFormatGuide}>Download Format Guide</button>
          </div>
        </div>
        <p className="text-secondary">Upload a CSV or XLSX file with up to 1,000 employees using the template headers. Use YYYY-MM-DD dates and keep NIC numbers and employee IDs as text. The template contains one fictional example row; replace it with your employees.</p>
        <p className="small text-secondary">Employee Number is the first CSV column (employeeId). NIC: 10–12 characters. Phone: up to 10 digits. Email: a valid address. Grade: free text. Gender: MALE, FEMALE or OTHER. Designation: use a listed code or type your custom title in the same designation column. Retirement is DOB + 60 years when DOB is supplied; otherwise it stays blank.</p>
        <details className="mb-3">
          <summary className="fw-semibold">Column formats and rejection reasons</summary>
          <div className="table-responsive mt-2"><table className="table table-sm">
            <thead><tr><th>CSV column</th><th>Format / validation</th></tr></thead>
            <tbody>{Object.entries(employeeFormatHelp).map(([key, help]) => <tr key={key}><td><code>{key}</code></td><td>{help}</td></tr>)}</tbody>
          </table></div>
          <p className="small">Only Employee Number and NIC Number are required. All other details can be left blank and stored as NULL; supplied values must follow the formats above. For a custom designation, enter its actual title in the designation column. For existing records, select old or uploaded values separately; a selected blank clears that optional field. Invalid rows show the reason in the preview and cannot be saved. Repeated NICs in one file and duplicate employee numbers are rejected. Photo URL is optional and must be an HTTP(S) URL or an existing /uploads/employees/ path.</p>
          <details><summary>Suggested designation codes</summary><ul className="small mt-2">{employeeDesignations.filter((value) => value !== 'OTHER').map((value) => <li key={value}><code>{value}</code></li>)}</ul></details>
        </details>
        <input aria-label="Employee CSV or Excel file" className="form-control" accept=".csv,.xlsx" disabled={busy} onChange={loadFile} type="file" />
        <div className="form-text mt-2">Matching NICs are reviewed below. Keep old values or select uploaded values separately for each field. {isAdmin ? 'Saving applies your selections.' : 'Your changes will be submitted for administrator approval.'}</div>
        {progress ? <p role="status" className="mt-3 mb-0">{progress}</p> : null}
      </div>

      {rows.length ? <>
        <div className="panel-card p-4">
          <h2 className="h5 fw-bold">Upload Preview</h2>
          <div className="table-responsive">
            <table className="table table-sm align-middle">
              <thead><tr><th>Row</th><th>Name</th><th>NIC</th><th>Employee ID</th><th>Action</th><th>Validation</th></tr></thead>
              <tbody>{rows.map((row) => {
                const result = mergeEmployee(row.existing, row.incoming, row.choices);
                return <tr key={row.line}>
                  <td>{row.line}</td><td>{result.fullName || result.employeeId}</td><td>{result.nicNumber}</td><td>{result.employeeId}</td>
                  <td>{row.existing ? (row.reviewed ? 'Update reviewed' : 'Review existing employee below') : 'Create new employee'}</td>
                  <td>{validateImport(result) ?? 'Ready'}</td>
                </tr>;
              })}</tbody>
            </table>
          </div>
        </div>

        {rows.filter((row) => row.existing).map((row) => <div className="panel-card p-4" key={row.line}>
          <h2 className="h5 fw-bold">Existing employee: {row.existing!.fullName || row.existing!.employeeId}</h2>
          <p className="text-secondary">Row {row.line} · NIC {row.existing!.nicNumber}. Old values are selected initially. Choose each field, then confirm your review.</p>
          <div className="table-responsive">
            <table className="table align-middle">
              <thead><tr><th>Field</th><th>Old value</th><th>Uploaded value</th><th>Value to keep</th></tr></thead>
              <tbody>{importFields.map(([key, label]) => {
                const oldValue = String(row.existing![key] ?? '');
                const result = mergeEmployee(row.existing, row.incoming, row.choices);
                const newValue = key === 'dateOfRetirement' ? calculateRetirement(result.dob ?? '') : String(row.incoming[key] ?? '');
                const selected = row.choices[key] ?? 'old';
                return <tr key={key}>
                  <th scope="row">{label}</th>
                  <td style={{ maxWidth: 280, overflowWrap: 'anywhere' }}>{oldValue || '(empty)'}</td>
                  <td style={{ maxWidth: 280, overflowWrap: 'anywhere' }}>{newValue || '(empty)'}</td>
                  <td>{key === 'dateOfRetirement' ? 'Automatic: selected DOB + 60 years' : key === 'nicNumber' ? 'Matching NIC' : oldValue === newValue ? 'Same value' :
                    <fieldset disabled={busy} className="d-flex gap-3">
                      <legend className="visually-hidden">{label} value to keep for NIC {row.existing!.nicNumber}</legend>
                      {(['old', 'new'] as const).map((value) => <label key={value} className="text-nowrap">
                        <input type="radio" name={`row-${row.line}-${key}`} checked={selected === value} onChange={() => choose(row.line, key, value)} /> {value === 'old' ? 'Keep old' : 'Use new'}
                      </label>)}
                    </fieldset>}
                  </td>
                </tr>;
              })}</tbody>
            </table>
          </div>
          <button className={`btn ${row.reviewed ? 'btn-outline-success' : 'btn-outline-dark'}`} type="button" disabled={busy || row.reviewed}
            onClick={() => setRows((current) => current.map((item) => item.line === row.line ? { ...item, reviewed: true } : item))}>
            {row.reviewed ? 'Review confirmed' : 'Confirm selections for this employee'}
          </button>
        </div>)}
        <div className="panel-card p-4">
          {pending ? <p role="status">Review and confirm {pending} matching employee(s) before saving.</p> : null}
          {needsReload ? <p role="alert">Upload status could not be confirmed. Check saved employees or pending requests, then upload the remaining rows again.</p> : null}
          <button className="btn btn-dark" type="button" disabled={busy || needsReload || pending > 0} onClick={save}>
            {busy ? 'Processing...' : isAdmin ? `Save ${rows.length} Employee(s)` : `Submit ${rows.length} Employee Request(s)`}
          </button>
          <p className="small text-secondary mt-2 mb-0">Rows save in order. If a row fails, completed rows are removed and the remaining rows stay available for retry.</p>
        </div>
      </> : null}
    </div>
  );
}
