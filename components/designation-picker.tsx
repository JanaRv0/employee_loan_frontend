'use client';

import { useId, useState } from 'react';
import { employeeDesignations } from '@/lib/employee-designations';

const labelFor = (value: string) => value === 'OTHER' ? 'வேறு / Other' : value.replaceAll('_', ' ');

export function DesignationPicker({ id, value, onChange, error, describedBy }: {
  id: string;
  value: string;
  onChange: (value: string) => void;
  error?: string;
  describedBy: string;
}) {
  const listId = useId();
  const [query, setQuery] = useState<string | null>(null);
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const search = (query ?? '').toLowerCase().replaceAll('_', ' ').trim();
  const matches = employeeDesignations.filter((item) => item !== 'OTHER' && labelFor(item).toLowerCase().includes(search));
  const options = [...matches, 'OTHER'];
  function select(item: string) {
    onChange(item); setQuery(null); setOpen(false); setActive(0);
  }
  return <div className="position-relative">
    <input id={id} className={`form-control${error ? ' is-invalid' : ''}`} type="text" role="combobox"
      aria-autocomplete="list" aria-expanded={open} aria-controls={listId}
      aria-activedescendant={open ? `${listId}-${active}` : undefined}
      aria-invalid={Boolean(error)} aria-describedby={describedBy} autoComplete="off" required
      placeholder="Type to search or choose Other" value={query ?? labelFor(value)}
      onFocus={() => { setOpen(true); setQuery(''); setActive(0); }}
      onBlur={() => { setOpen(false); setQuery(null); }}
      onChange={(event) => { setQuery(event.target.value); setOpen(true); setActive(0); onChange(''); }}
      onKeyDown={(event) => {
        if (event.key === 'Escape') { event.preventDefault(); setOpen(false); setQuery(null); }
        else if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
          event.preventDefault(); setOpen(true);
          const next = event.key === 'ArrowDown' ? Math.min(active + 1, options.length - 1) : Math.max(active - 1, 0);
          setActive(next);
          document.getElementById(`${listId}-${next}`)?.scrollIntoView({ block: 'nearest' });
        } else if (event.key === 'Enter' && open) { event.preventDefault(); select(options[active]); }
      }} />
    {open ? <ul id={listId} role="listbox" aria-label="Employee designations"
      className="list-group position-absolute w-100 shadow mt-1 mb-0"
      style={{ maxHeight: 280, overflowY: 'auto', zIndex: 1000 }}>
      {!matches.length ? <li role="presentation" className="list-group-item small text-secondary">No matching designation. Choose Other to enter your own.</li> : null}
      {options.map((item, index) => <li key={item} id={`${listId}-${index}`} role="option" aria-selected={index === active}
        className={`list-group-item list-group-item-action${index === active ? ' active' : ''}`}
        style={{ cursor: 'pointer' }} onMouseDown={(event) => event.preventDefault()}
        onMouseEnter={() => setActive(index)} onClick={() => select(item)}>{labelFor(item)}</li>)}
    </ul> : null}
  </div>;
}
