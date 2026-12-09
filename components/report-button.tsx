'use client';
import { useRef, useState } from 'react';
import { Modal } from './modal';
import { getAuthUser } from '@/lib/auth';
import { reportHtml, type PrintReport } from '@/lib/print-report';

type ReportOption = { label: string; load: () => Promise<PrintReport> };
export function ReportButton({ options, monthly = false, label = 'Print / PDF' }: { options: ReportOption[]; monthly?: boolean; label?: string }) {
  const [open, setOpen] = useState(false);
  const [selected, setSelected] = useState(0);
  const [period, setPeriod] = useState('all');
  const [month, setMonth] = useState(() => new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Colombo' }).slice(0, 7));
  const [html, setHtml] = useState('');
  const [busy, setBusy] = useState(false);
  const [ready, setReady] = useState(false);
  const [error, setError] = useState('');
  const frame = useRef<HTMLIFrameElement>(null);
  async function preview() {
    setBusy(true); setError(''); setHtml(''); setReady(false);
    try {
      const report = await options[selected].load();
      if (monthly && period === 'month') {
        const indexes = report.rows.map((_, index) => index).filter(index => report.dates?.[index]?.startsWith(month));
        report.rows = indexes.map(index => report.rows[index]);
        report.title += ` - ${month}`;
        report.subtitle = [report.subtitle, 'Activity dated in the selected month'].filter(Boolean).join(' | ');
      }
      setHtml(reportHtml(report, getAuthUser()?.fullName || 'Staff', window.location.origin));
    } catch (err) { setError(err instanceof Error ? err.message : 'Unable to prepare report.'); }
    finally { setBusy(false); }
  }
  return <><button type="button" className="btn btn-outline-primary report-trigger" onClick={() => { setOpen(true); setHtml(''); setError(''); }}><svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" aria-hidden="true"><path d="M6 9V3h12v6M6 18H3V9h18v9h-3M6 14h12v7H6z" /></svg>{label}</button>{open ? <Modal title="Print & save as PDF" onClose={() => setOpen(false)}>
    <p className="text-secondary small">Preview a report with the union logo, then select your printer or “Save as PDF” in the print dialog.</p>
    <div className="report-controls"><label>Report<select aria-label="Report" className="form-select" disabled={busy} value={selected} onChange={event => { setSelected(Number(event.target.value)); setHtml(''); }}>{options.map((option, index) => <option key={option.label} value={index}>{option.label}</option>)}</select></label>{monthly ? <><label>Period<select aria-label="Period" className="form-select" disabled={busy} value={period} onChange={event => { setPeriod(event.target.value); setHtml(''); }}><option value="all">All dates</option><option value="month">Selected month</option></select></label>{period === 'month' ? <label>Month<input aria-label="Month" type="month" className="form-control" disabled={busy} required value={month} onChange={event => { setMonth(event.target.value); setHtml(''); }} /></label> : null}</> : null}</div>
    {error ? <p role="alert" className="text-danger mt-3">{error}</p> : null}
    <div className="d-flex gap-2 my-3"><button type="button" className="btn btn-dark" disabled={busy || (period === 'month' && !month)} onClick={preview}>{busy ? 'Preparing all records…' : 'Preview report'}</button>{html ? <button type="button" className="btn btn-primary" disabled={!ready} onClick={() => { frame.current?.contentWindow?.focus(); frame.current?.contentWindow?.print(); }}>Print / Save PDF</button> : null}</div>
    {html ? <iframe ref={frame} title="Print report preview" className="report-preview" srcDoc={html} onLoad={() => setReady(true)} /> : null}
  </Modal> : null}</>;
}

