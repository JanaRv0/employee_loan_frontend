'use client';

import { useEffect, useId, useRef, useState } from 'react';
import { apiRequest } from '@/lib/api';
import { employeeStatus } from '@/lib/employee-status';
import type { Employee } from '@/lib/types';

export function EmployeePicker({ selected, onSelect }: { selected?: Employee; onSelect: (employee?: Employee) => void }) {
  const [query, setQuery] = useState('');
  const [rows, setRows] = useState<Employee[]>([]);
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(-1);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const id = useId();
  const root = useRef<HTMLDivElement>(null);
  useEffect(() => { if (open && active >= 0) document.getElementById(`${id}-${active}`)?.scrollIntoView({ block: 'nearest' }); }, [active, open, id]);
  useEffect(() => {
    if (!open) return;
    let current = true;
    setLoading(true); setError(''); setRows([]); setActive(-1);
    const timer = setTimeout(() => {
      apiRequest<{ data: Employee[] }>(`/employees?limit=20&search=${encodeURIComponent(query)}`)
        .then((result) => { if (current) setRows(result.data); })
        .catch((err) => { if (current) setError(err instanceof Error ? err.message : 'Unable to search employees.'); })
        .finally(() => { if (current) setLoading(false); });
    }, 200);
    return () => { current = false; clearTimeout(timer); };
  }, [query, open]);
  function choose(employee: Employee) {
    if (employeeStatus(employee) !== 'Active') return;
    onSelect(employee); setQuery(employee.fullName || employee.employeeId); setOpen(false);
  }
  return <div ref={root} className="employee-picker" onBlur={(event) => { if (!event.currentTarget.contains(event.relatedTarget as Node)) setOpen(false); }}>
    <label className="form-label" htmlFor={id}>Search employee</label>
    <input id={id} role="combobox" aria-expanded={open} aria-controls={`${id}-list`} aria-autocomplete="list"
      aria-activedescendant={open && active >= 0 ? `${id}-${active}` : undefined} aria-describedby={`${id}-help`}
      className="form-control" placeholder="Type name, employee number or NIC" autoComplete="off"
      value={query} required={!selected} onFocus={() => setOpen(true)}
      onChange={(event) => { setQuery(event.target.value); onSelect(undefined); setOpen(true); setActive(-1); }}
      onKeyDown={(event) => {
        if (event.key === 'Escape') { setOpen(false); return; }
        if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
          event.preventDefault(); setOpen(true);
          const direction = event.key === 'ArrowDown' ? 1 : -1;
          let next = active < 0 && direction === -1 ? 0 : active;
          for (let i = 0; i < rows.length; i++) { next = (next + direction + rows.length) % rows.length; if (employeeStatus(rows[next]) === 'Active') { setActive(next); break; } }
        }
        if (event.key === 'Enter' && open) { event.preventDefault(); if (active >= 0 && rows[active]) choose(rows[active]); }
      }} />
    <div id={`${id}-help`} className="form-text">{selected ? <span className="selected-employee"><strong>{selected.fullName || 'Employee'}</strong><span>{selected.employeeId} · {selected.nicNumber}</span></span> : 'Choose an active employee from the results.'}</div>
    {open ? <div className="employee-picker-popup">
      <div role="status" className="small text-secondary px-3 py-2">{loading ? 'Searching...' : error || `${rows.length} matches${rows.length === 20 ? ' · type more to narrow results' : ''}`}</div>
      <ul id={`${id}-list`} role="listbox" aria-label="Employee results" className="employee-picker-list">
        {rows.map((employee, index) => <li key={employee.id} id={`${id}-${index}`} role="option" aria-selected={active === index} aria-disabled={employeeStatus(employee) !== 'Active'}
          className={`employee-picker-option ${active === index ? 'is-active' : ''}`} onMouseDown={(event) => event.preventDefault()}
          onClick={() => choose(employee)}>
          <strong>{employee.fullName || 'Employee'}</strong><span>{employee.employeeId} · {employee.nicNumber}</span>
          {employeeStatus(employee) !== 'Active' ? <span className="text-danger">{employeeStatus(employee)} — unavailable for new loans</span> : null}
        </li>)}
      </ul>
      {!loading && !error && !rows.length ? <p className="small px-3 pb-3 mb-0">No employees match this search.</p> : null}
    </div> : null}
  </div>;
}
