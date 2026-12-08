'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { AppShell } from '@/components/app-shell';
import { Modal } from '@/components/modal';
import { apiRequest } from '@/lib/api';
import { getAuthUser } from '@/lib/auth';

interface AuditEntry {
  id: number; entityType: string; recordId: number; action: string; actorId: number | null; actorName: string | null;
  oldValues: Record<string, unknown> | null; newValues: Record<string, unknown> | null; changedFields: string[]; createdAt: string; employeeName?: string; employeeNumber?: string;
}
const entities: Record<string, string> = { employee: 'Employees', loan_employee: 'General loans', deathloan_employee: 'Death benefits', deathloan_payment: 'Grant payments', loan_repayment: 'Loan repayments', loan: 'Loan types', funding_type: 'Funding limits', change_request: 'Approvals', user: 'User accounts' };
const display = (value: unknown) => value === null || value === undefined ? '(empty)' : typeof value === 'object' ? JSON.stringify(value, null, 2) : String(value);

export default function AuditLogsPage() {
  const router = useRouter();
  const [allowed, setAllowed] = useState(false);
  const [entries, setEntries] = useState<AuditEntry[]>([]);
  const [selected, setSelected] = useState<AuditEntry | null>(null);
  const [entity, setEntity] = useState('');
  const [category, setCategory] = useState('employees');
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  useEffect(() => {
    const user = getAuthUser();
    if (!user) { router.replace('/login'); return; }
    if (user.role !== 'ADMIN') { router.replace('/dashboard'); return; }
    setAllowed(true);
  }, [router]);
  useEffect(() => {
    if (!allowed) return;
    let current = true; setLoading(true); setError('');
    apiRequest<{ data: AuditEntry[]; meta: { total: number } }>(`/audit-logs?page=${page}&entity=${encodeURIComponent(entity)}&category=${encodeURIComponent(category)}&search=${encodeURIComponent(search)}`)
      .then((result) => { if (current) { setEntries(result.data); setTotal(result.meta.total); } })
      .catch((error) => { if (current) setError(error instanceof Error ? error.message : 'Unable to load logs.'); })
      .finally(() => { if (current) setLoading(false); });
    return () => { current = false; };
  }, [allowed, entity, page, category, search]);
  if (!allowed) return null;
  return <AppShell>
    <div className="mb-4"><div className="text-uppercase text-secondary small fw-semibold">Administration</div><h1 className="page-title fw-bold mb-1">Activity & change logs</h1><p className="text-secondary mb-0">Staff changes save immediately. Review who changed a record, when it changed, and its previous values.</p></div>
    <div className="ledger-tabs mb-4" role="group" aria-label="Log category">{[
      ['employees', 'Employee detail changes'], ['loans', 'Loan changes'], ['repayments', 'Repayment changes'], ['issued', 'Loan issue log'], ['paid', 'Repayment log'], ['', 'All activity'],
    ].map(([value, label]) => <button key={value} className={`btn ${category === value ? 'btn-dark' : 'btn-outline-secondary'}`} type="button" aria-pressed={category === value} onClick={() => { setCategory(value); setEntity(''); setPage(1); setSelected(null); }}>{label}</button>)}</div>
    <div className="d-flex flex-wrap justify-content-between gap-3 mb-3"><div className="flex-grow-1"><label htmlFor="audit-search" className="visually-hidden">Search activity</label><input id="audit-search" type="search" className="form-control" placeholder="Search employee, staff name, record number or changed value" value={search} onChange={(event) => { setSearch(event.target.value); setPage(1); }} /></div>
      {!category ? <select className="form-select w-auto" aria-label="Filter audit records" value={entity} onChange={(event) => { setEntity(event.target.value); setPage(1); }}><option value="">All records</option>{Object.entries(entities).map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select> : null}
    </div>
    {error ? <p className="text-danger" role="alert">{error}</p> : null}
    <div className="panel-card p-3 table-responsive"><table className="table align-middle mb-0"><thead><tr><th>When</th><th>Changed by</th><th>Employee / record</th><th>Action</th><th>Changes</th></tr></thead><tbody>
      {entries.map((entry) => <tr key={entry.id}><td>{new Date(entry.createdAt).toLocaleString()}</td><td>{entry.actorName || (entry.actorId ? `User #${entry.actorId}` : 'System / database')}</td><td><div className="fw-semibold">{entry.employeeName || String(entry.newValues?.full_name || entry.oldValues?.full_name || 'Unknown employee')}</div><div className="small text-secondary">{entry.employeeNumber ? `${entry.employeeNumber} / ` : ''}{entities[entry.entityType] || entry.entityType} #{entry.recordId}</div></td><td>{({ INSERT: 'Created', UPDATE: 'Updated', DELETE: 'Deleted' })[entry.action] || entry.action}</td><td><button className="btn btn-sm btn-outline-secondary" type="button" onClick={() => setSelected(entry)}>View changes</button></td></tr>)}
      {!entries.length ? <tr><td colSpan={5} className="text-center text-secondary py-4">{loading ? 'Loading...' : 'No activity matches this view.'}</td></tr> : null}
    </tbody></table></div>
    <div className="d-flex justify-content-between align-items-center mt-3"><span className="small text-secondary">{total} records</span><div className="d-flex gap-2 align-items-center"><button className="btn btn-outline-secondary btn-sm" disabled={loading || page === 1} onClick={() => setPage(page - 1)}>Previous</button><span className="small">{page}</span><button className="btn btn-outline-secondary btn-sm" disabled={loading || page * 25 >= total} onClick={() => setPage(page + 1)}>Next</button></div></div>
    {selected ? <Modal title="Recorded activity" onClose={() => setSelected(null)}>
      <p className="fw-semibold mb-1">{selected.employeeName || entities[selected.entityType]} {selected.employeeNumber ? `/ ${selected.employeeNumber}` : ''}</p>
      <p className="small text-secondary">{selected.actorName || 'System / database'} · {new Date(selected.createdAt).toLocaleString()}</p>
      <div className="table-responsive"><table className="table"><thead><tr><th>Field</th><th>Old value</th><th>New value</th></tr></thead><tbody>{selected.changedFields.map((field) => <tr key={field}><th>{field.replaceAll('_', ' ')}</th><td style={{ whiteSpace: 'pre-wrap', overflowWrap: 'anywhere', maxWidth: 300 }}>{field === 'password' ? '(hidden)' : display(selected.oldValues?.[field])}</td><td style={{ whiteSpace: 'pre-wrap', overflowWrap: 'anywhere', maxWidth: 300 }}>{field === 'password' ? 'Password changed' : display(selected.newValues?.[field])}</td></tr>)}</tbody></table></div>
    </Modal> : null}
  </AppShell>;
}
