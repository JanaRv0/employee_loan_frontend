'use client';

import { useState } from 'react';
import { readSheet } from 'read-excel-file/browser';
import { apiRequest } from '@/lib/api';
import { getAuthUser } from '@/lib/auth';
import { bulkIssues, calculateRetirement, employeeFormatHelp, importErrors, importFields, mergeEmployee, parseCsv, rowsToDrafts } from '@/lib/employee-import';
import type { EmployeeDraft, ImportChoices, ImportField } from '@/lib/employee-import';
import type { Employee } from '@/lib/types';
import { employeeDesignations } from '@/lib/employee-designations';
import { Modal } from './modal';
import { EmployeeFields } from './employee-fields';

interface ReviewRow {
  line: number; incoming: Partial<EmployeeDraft>; existing: Employee | null;
  choices: ImportChoices; reviewed: boolean; serverError?: string;
}

export function EmployeeBulkImport({ onError, onMessage }: {
  onError: (message: string) => void; onMessage: (message: string) => void;
}) {
  const [rows, setRows] = useState<ReviewRow[]>([]);
  const [busy, setBusy] = useState(false);
  const [progress, setProgress] = useState('');
  const [notice, setNotice] = useState('');
  const [fileError, setFileError] = useState('');
  const [needsReload, setNeedsReload] = useState(false);
  const [filter, setFilter] = useState<'all' | 'issues' | 'review'>('all');
  const [search, setSearch] = useState('');
  const [editingLine, setEditingLine] = useState<number | null>(null);
  const [editDraft, setEditDraft] = useState<Partial<EmployeeDraft>>({});
  const [editError, setEditError] = useState('');
  const [reviewLine, setReviewLine] = useState<number | null>(null);
  const isAdmin = getAuthUser()?.role === 'ADMIN';
  const drafts = rows.map((row) => mergeEmployee(row.existing, row.incoming, row.choices));
  const issues = bulkIssues(drafts).map((errors, index) => [...errors, ...(rows[index].serverError ? [rows[index].serverError!] : [])]);
  const invalid = issues.filter((errors) => errors.length > 0).length;
  const pending = rows.filter((row) => row.existing && !row.reviewed).length;
  const ready = rows.filter((row, index) => !issues[index].length && row.reviewed).length;
  const editingRow = rows.find((row) => row.line === editingLine);
  const reviewing = rows.find((row) => row.line === reviewLine);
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
    setRows((current) => current.map((row) => row.line === line ? { ...row, choices: { ...row.choices, [key]: value }, reviewed: false, serverError: undefined } : row));
  }

  async function lookup(nics: string[]) {
    const valid = [...new Set(nics.filter((nic) => nic.length >= 10 && nic.length <= 12))];
    if (!valid.length) return new Map<string, Employee>();
    const result = await apiRequest<{ employees: Employee[] }>('/employees/bulk-preview', { method: 'POST', body: JSON.stringify({ nicNumbers: valid }) });
    return new Map(result.employees.map((employee) => [employee.nicNumber, employee]));
  }

  async function loadFile(event: React.ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0]; if (!file) return;
    setBusy(true); setRows([]); setNeedsReload(false); setFileError(''); setNotice(''); setSearch(''); setFilter('all'); onError(''); onMessage('');
    try {
      let cells: string[][];
      if (file.name.toLowerCase().endsWith('.csv')) cells = parseCsv(await file.text());
      else if (file.name.toLowerCase().endsWith('.xlsx')) cells = (await readSheet(file)).map((row) => row.map((cell) => cell instanceof Date ? cell.toISOString().slice(0, 10) : String(cell ?? '').trim()));
      else throw new Error('Choose a CSV or XLSX file.');
      const incoming = rowsToDrafts(cells);
      if (!incoming.length) throw new Error('This file has no employee rows.');
      if (incoming.length > 1000) throw new Error('Upload a maximum of 1,000 employees per file.');
      setProgress('Checking employee records...');
      const existing = await lookup(incoming.map((draft) => draft.nicNumber ?? ''));
      setRows(incoming.map((draft, index) => {
        const match = existing.get(draft.nicNumber ?? '') ?? null;
        return { line: index + 2, incoming: draft, existing: match, choices: {}, reviewed: !match };
      }));
      setNotice(`${file.name} loaded. Fix issues and review matching NICs, then continue.`);
    } catch (error) { setFileError(error instanceof Error ? error.message : 'Unable to read this file.'); }
    finally { setBusy(false); setProgress(''); event.target.value = ''; }
  }

  function edit(row: ReviewRow) {
    setEditDraft(mergeEmployee(row.existing, row.incoming, row.choices)); setEditingLine(row.line); setEditError('');
  }

  async function saveCorrections(event: React.FormEvent) {
    event.preventDefault(); if (!editingRow || busy) return;
    setBusy(true); setEditError('');
    try {
      const incoming = { ...editDraft, nicNumber: editDraft.nicNumber?.trim(), employeeId: editDraft.employeeId?.trim(), dateOfRetirement: calculateRetirement(editDraft.dob ?? '') };
      const matches = await lookup([incoming.nicNumber ?? '']);
      const match = matches.get(incoming.nicNumber ?? '') ?? null;
      if (editingRow.existing && (!match || match.id !== editingRow.existing.id)) {
        throw new Error('This matching employee changed in the database. Reload the file to review the latest record.');
      }
      const same = Boolean(match && match.id === editingRow.existing?.id);
      const choices: ImportChoices = same ? Object.fromEntries(importFields.map(([key]) => [key, 'new'])) : {};
      setRows((current) => current.map((row) => row.line === editingRow.line ? { ...row, incoming, existing: match, choices, reviewed: !match, serverError: undefined } : row));
      setEditingLine(null);
    } catch (error) { setEditError(error instanceof Error ? error.message : 'Unable to check the corrected row.'); }
    finally { setBusy(false); }
  }

  async function save() {
    if (busy || needsReload || invalid || pending || !rows.length) return;
    setBusy(true); setNotice(''); setFileError(''); onError(''); onMessage('');
    try {
      setProgress(`Saving ${rows.length} employee(s)...`);
      const { results } = await apiRequest<{ results: Array<{ success: boolean; message?: string }> }>('/employees/bulk', {
        method: 'POST', body: JSON.stringify({ rows: rows.map((row, index) => ({ existingId: row.existing?.id, employee: {
          ...drafts[index], photoUrl: drafts[index].photoUrl || undefined, dateOfRetirement: drafts[index].dateOfRetirement || undefined,
        } })) }),
      });
      const completed = new Set(rows.filter((_row, index) => results[index]?.success).map((row) => row.line));
      const messages = new Map(rows.map((row, index) => [row.line, results[index]?.success ? undefined : results[index]?.message || 'This row was not processed. Review and retry.']));
      setRows((current) => current.filter((row) => !completed.has(row.line)).map((row) => ({ ...row, serverError: messages.get(row.line) })));
      const remaining = rows.length - completed.size;
      setNotice(`${completed.size} ${isAdmin ? 'employee(s) saved' : 'request(s) submitted for approval'}.${remaining ? ` ${remaining} row(s) need correction below.` : ' Upload complete.'}`);
      if (remaining) setFilter('issues');
    } catch (error) {
      setNeedsReload(true);
      setFileError(`${error instanceof Error ? error.message : 'Upload status could not be confirmed.'} Check saved employees or pending requests before uploading the remaining rows again.`);
    } finally { setBusy(false); setProgress(''); }
  }

  const visible = rows.map((row, index) => ({ row, draft: drafts[index], errors: issues[index] })).filter(({ row, draft, errors }) => {
    if (filter === 'issues' && !errors.length) return false;
    if (filter === 'review' && (!row.existing || row.reviewed)) return false;
    return `${draft.fullName ?? ''} ${draft.employeeId ?? ''} ${draft.nicNumber ?? ''}`.toLowerCase().includes(search.toLowerCase());
  });

  return <div className="d-grid gap-4">
    <div className="panel-card p-4">
      <div className="d-flex flex-wrap align-items-center justify-content-between gap-3 mb-3"><h2 className="h5 fw-bold mb-0">Bulk upload</h2>
        <div className="d-flex flex-wrap gap-2"><a className="btn btn-outline-secondary btn-sm" href="/templates/employee-bulk-upload.csv" download>CSV template</a><button className="btn btn-outline-secondary btn-sm" type="button" onClick={downloadFormatGuide}>Format guide</button></div>
      </div>
      <div className="bulk-upload-flow mb-3"><span>1. Upload file</span><span>2. Review &amp; correct</span><span>3. Save employees</span></div>
      <label className="bulk-file-drop"><span className="fw-semibold">Choose CSV or Excel file</span><span className="small text-secondary">Only Employee Number and NIC are required. Up to 1,000 rows.</span><input aria-label="Employee upload file" className="form-control mt-2" type="file" accept=".csv,.xlsx" disabled={busy} onChange={loadFile} /></label>
      <details className="mt-3"><summary className="small text-secondary">Column formats</summary><div className="table-responsive mt-2"><table className="table table-sm"><tbody>{Object.entries(employeeFormatHelp).map(([key, help]) => <tr key={key}><td><code>{key}</code></td><td className="small">{help}</td></tr>)}</tbody></table></div></details>
      {progress ? <p role="status" className="mt-3 mb-0">{progress}</p> : null}
      {notice ? <div role="status" className="bulk-notice mt-3">{notice}</div> : null}
      {fileError ? <div role="alert" className="alert alert-danger mt-3 mb-0">{fileError}</div> : null}
    </div>

    {rows.length ? <>
      <div className="bulk-summary"><div><strong>{rows.length}</strong><span>Employees</span></div><div className="text-success"><strong>{ready}</strong><span>Ready</span></div><div className="text-danger"><strong>{invalid}</strong><span>Need correction</span></div><div className="text-warning"><strong>{pending}</strong><span>NIC reviews</span></div></div>
      <div className="panel-card p-3 p-md-4">
        <div className="d-flex flex-wrap justify-content-between gap-3 mb-3"><div className="btn-group">{(['all', 'issues', 'review'] as const).map((value) => <button className={`btn btn-sm ${filter === value ? 'btn-dark' : 'btn-outline-secondary'}`} key={value} type="button" onClick={() => setFilter(value)}>{value === 'all' ? 'All rows' : value === 'issues' ? 'Errors' : 'NIC reviews'}</button>)}</div><input className="form-control bulk-search" aria-label="Find uploaded employee" placeholder="Search employee or NIC" value={search} onChange={(event) => setSearch(event.target.value)} /></div>
        <div className="table-responsive"><table className="table align-middle bulk-review-table"><thead><tr><th>Row</th><th>Employee</th><th>Status / errors</th><th>Actions</th></tr></thead><tbody>
          {visible.map(({ row, draft, errors }) => <tr key={row.line} className={errors.length ? 'bulk-row-error' : ''}><td className="text-secondary">{row.line}</td>
            <td><div className="fw-semibold">{draft.fullName || draft.employeeId || 'Employee details missing'}</div><div className="small text-secondary">No: {draft.employeeId || '(missing)'}<br />NIC: {draft.nicNumber || '(missing)'}</div></td>
            <td>{errors.length ? <><span className="bulk-status bulk-status-error">{errors.length} issue(s)</span><ul className="small text-danger mt-2 mb-0 ps-3">{errors.map((error, index) => <li key={index}>{error}</li>)}</ul></> : row.existing && !row.reviewed ? <span className="bulk-status bulk-status-review">Review matching NIC</span> : <span className="bulk-status bulk-status-ready">{row.existing ? 'Ready to update' : 'Ready to create'}</span>}</td>
            <td><div className="d-flex flex-wrap gap-2"><button className="btn btn-sm btn-outline-dark" type="button" disabled={busy} onClick={() => edit(row)}>Edit</button>{row.existing ? <button className="btn btn-sm btn-outline-secondary" type="button" disabled={busy} onClick={() => setReviewLine(row.line)}>Review</button> : null}<button className="btn btn-sm btn-link text-secondary" type="button" disabled={busy} onClick={() => setRows((current) => current.filter((item) => item.line !== row.line))}>Remove row</button></div></td>
          </tr>)}
          {!visible.length ? <tr><td colSpan={4} className="text-center text-secondary py-4">No rows in this view.</td></tr> : null}
        </tbody></table></div>
      </div>
      <div className="bulk-save-bar panel-card p-3 d-flex flex-wrap justify-content-between align-items-center gap-3"><div className="small text-secondary">{invalid || pending ? 'Correct all errors and confirm NIC reviews to continue.' : `${ready} employee(s) ready.`} Completed rows will not be submitted again.</div><button className="btn btn-dark" type="button" disabled={busy || needsReload || invalid > 0 || pending > 0} onClick={save}>{busy ? 'Saving...' : isAdmin ? `Continue - Save ${rows.length}` : `Continue - Submit ${rows.length}`}</button></div>
    </> : null}

    {editingRow ? <Modal title={`Correct employee - row ${editingRow.line}`} onClose={() => { if (!busy) setEditingLine(null); }}>
      <form onSubmit={saveCorrections} className="d-grid gap-4 employee-form-panel bulk-editor">
        {editingRow.serverError ? <div className="alert alert-warning small mb-0">{editingRow.serverError}</div> : null}
        {importErrors(editDraft).length ? <div className="bulk-notice"><strong>Correct these fields:</strong><ul className="mb-0 mt-1 ps-3 small">{importErrors(editDraft).map((error, index) => <li key={index}>{error}</li>)}</ul></div> : null}
        <EmployeeFields form={editDraft} onChange={setEditDraft} lockedFields={editingRow.existing ? ['nicNumber'] : []} />
        <div><label className="form-label" htmlFor="bulk-photo-url">Photo URL</label><input id="bulk-photo-url" className="form-control" value={editDraft.photoUrl ?? ''} onChange={(event) => setEditDraft({ ...editDraft, photoUrl: event.target.value })} /></div>
        {editError ? <p role="alert" className="text-danger small mb-0">{editError}</p> : null}
        <div className="d-flex justify-content-end gap-2"><button className="btn btn-outline-secondary" type="button" disabled={busy} onClick={() => setEditingLine(null)}>Cancel</button><button className="btn btn-dark" type="submit" disabled={busy}>{busy ? 'Checking...' : 'Save corrections'}</button></div>
      </form>
    </Modal> : null}

    {reviewing ? <Modal title={`NIC review - row ${reviewing.line}`} onClose={() => setReviewLine(null)}>
      <p className="small text-secondary">{reviewing.existing!.fullName || reviewing.existing!.employeeId} - NIC {reviewing.existing!.nicNumber}. Choose the value to keep.</p>
      <div className="table-responsive"><table className="table align-middle"><thead><tr><th>Field</th><th>Old</th><th>Uploaded</th><th>Keep</th></tr></thead><tbody>
        {importFields.filter(([key]) => key !== 'nicNumber' && String(reviewing.existing![key] ?? '') !== String(reviewing.incoming[key] ?? '')).map(([key, label]) => {
          const oldValue = String(reviewing.existing![key] ?? '');
          const result = mergeEmployee(reviewing.existing, reviewing.incoming, reviewing.choices);
          const newValue = key === 'dateOfRetirement' ? calculateRetirement(result.dob ?? '') : String(reviewing.incoming[key] ?? '');
          return <tr key={key}><th className="small">{label}</th><td className="small">{oldValue || '(empty)'}</td><td className="small">{newValue || '(empty)'}</td><td>{key === 'dateOfRetirement' ? 'Automatic' : <div className="d-flex gap-3">{(['old', 'new'] as const).map((choice) => <label key={choice} className="small text-nowrap"><input type="radio" name={`review-${reviewing.line}-${key}`} checked={(reviewing.choices[key] ?? 'old') === choice} onChange={() => choose(reviewing.line, key, choice)} /> {choice === 'old' ? 'Old' : 'New'}</label>)}</div>}</td></tr>;
        })}
      </tbody></table></div>
      <div className="text-end"><button className="btn btn-dark" type="button" onClick={() => { setRows((current) => current.map((row) => row.line === reviewing.line ? { ...row, reviewed: true } : row)); setReviewLine(null); }}>Confirm selections</button></div>
    </Modal> : null}
  </div>;
}
