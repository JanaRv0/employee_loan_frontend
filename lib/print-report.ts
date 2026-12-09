import { apiRequest } from './api';
import type { LoanItem, LoanRepayment } from './types';

export interface PrintReport {
  title: string;
  subtitle?: string;
  columns: string[];
  rows: string[][];
  dates?: string[];
  totalColumns?: number[];
  summary?: [string, string][];
  note?: string;
}
export const reportMoney = (value: string | number = 0) => Number(value).toLocaleString('en-LK', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
export async function allReportPages<T>(endpoint: string): Promise<T[]> {
  const rows: T[] = [];
  for (let page = 1; ; page++) {
    const result = await apiRequest<{ data: T[]; meta: { total: number } }>(`${endpoint}${endpoint.includes('?') ? '&' : '?'}page=${page}&limit=200`);
    rows.push(...result.data);
    if (rows.length >= result.meta.total) return rows;
    if (!result.data.length) throw new Error('The report could not load all records. Please try again.');
  }
}
export function loanReport(rows: LoanItem[], title: string): PrintReport {
  return { title, totalColumns: [3, 4, 5], columns: ['Employee / number', 'Loan / benefit', 'Issued', 'Amount (LKR)', 'Repaid / disbursed (LKR)', 'Remaining (LKR)', 'Recorded by'],
    dates: rows.map(row => row.dateIssued),
    rows: rows.map(row => [ `${row.employee?.fullName || ''} / ${row.employee?.employeeId || ''}`, `${row.loan?.loanName || row.fundingType?.fundingName || ''} #${row.id}`, row.dateIssued?.slice(0, 10),
      reportMoney(row.fundingType ? Number(row.amount) + Number(row.dueAmount || 0) : row.amount), reportMoney(row.fundingType ? row.amount : row.repaidAmount || 0), reportMoney(row.fundingType ? row.dueAmount || 0 : row.outstandingAmount ?? row.amount), row.createdBy?.fullName || 'Not recorded' ]),
    note: 'Loans show repayments received and outstanding balance. Grants show funds disbursed and the remaining benefit payable. Balances are current as of report generation.' };
}
export function repaymentReport(loan: LoanItem & { payments: LoanRepayment[] }): PrintReport {
  let balance = Math.round(Number(loan.amount) * 100);
  return { title: `Loan #${loan.id} - Repayment history`, subtitle: `${loan.employee?.fullName || ''} / ${loan.employee?.employeeId || ''} / ${loan.loan?.loanName || ''}`,
    summary: [['Loan amount (LKR)', reportMoney(loan.amount)], ['Repaid (LKR)', reportMoney(loan.repaidAmount || 0)], ['Outstanding (LKR)', reportMoney(loan.outstandingAmount || 0)], ['Issued / due', `${loan.dateIssued.slice(0, 10)} / ${loan.dueDate || '-'}`], ['Loan recorded by', loan.createdBy?.fullName || 'Not recorded']],
    columns: ['Payment date', 'Receipt / reference', 'Paid (LKR)', 'Balance (LKR)', 'Recorded by'],
    rows: [...loan.payments].sort((a,b) => a.datePaid.localeCompare(b.datePaid) || a.id - b.id).map(payment => { balance -= Math.round(Number(payment.amount) * 100); return [payment.datePaid.slice(0, 10), payment.reference || '-', reportMoney(payment.amount), reportMoney(balance / 100), payment.createdBy?.fullName || 'Not recorded']; }) };
}
const escape = (value: string) => String(value).replace(/[&<>"']/g, char => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[char]!));
export function reportHtml(report: PrintReport, preparedBy: string, origin: string): string {
  const totals = (report.totalColumns || []).map(index => [report.columns[index], reportMoney(report.rows.reduce((sum, row) => sum + Math.round(Number(row[index].replaceAll(',', '')) * 100), 0) / 100)]);
  const generated = new Date().toLocaleString('en-GB', { timeZone: 'Asia/Colombo' });
  return `<!doctype html><html><head><meta charset="utf-8"><title>${escape(report.title)}</title><style>
  @page{size:A4 landscape;margin:14mm}*{box-sizing:border-box}body{font:12px Arial,sans-serif;color:#253345;margin:24px}header{display:flex;align-items:center;gap:16px;border-bottom:3px solid #966b42;padding-bottom:16px}header img{width:68px;height:68px;object-fit:contain}h1{font-size:20px;margin:24px 0 8px}h2{font-size:17px;margin:0 0 6px}p{line-height:1.5;color:#526174}.summary{display:flex;flex-wrap:wrap;gap:12px;margin:18px 0}.summary div{border:1px solid #dce1e6;border-radius:6px;padding:12px;min-width:180px}.summary strong{display:block;margin-top:6px}table{width:100%;border-collapse:collapse;margin-top:20px;font-size:11px}th{background:#f0ede8;text-align:left}th,td{padding:10px 8px;border-bottom:1px solid #dce1e6;overflow-wrap:anywhere}thead{display:table-header-group}tr{break-inside:avoid}footer{margin-top:22px;border-top:1px solid #dce1e6;padding-top:12px;color:#526174;font-size:10px} @media print{body{margin:0}th{-webkit-print-color-adjust:exact;print-color-adjust:exact}}
  </style></head><body><header><img src="${escape(origin)}/assets/university-employees-union-jaffna.jpeg" alt="Union logo"><div><h2>University Employees Union - Jaffna</h2><span>Employee loans &amp; benefits</span></div></header><h1>${escape(report.title)}</h1>${report.subtitle ? `<p>${escape(report.subtitle)}</p>` : ''}<div class="summary">${([...(report.summary || []), ...totals]).map(([key, value]) => `<div>${escape(key)}<strong>${escape(value)}</strong></div>`).join('')}</div><p>${report.rows.length} records</p><table><thead><tr>${report.columns.map(col => `<th>${escape(col)}</th>`).join('')}</tr></thead><tbody>${report.rows.length ? report.rows.map(row => `<tr>${row.map(cell => `<td>${escape(cell)}</td>`).join('')}</tr>`).join('') : `<tr><td colspan="${report.columns.length}">No records for this period.</td></tr>`}</tbody></table>${report.note ? `<p>${escape(report.note)}</p>` : ''}<footer>Prepared by ${escape(preparedBy)} | Generated ${escape(generated)} (Asia/Colombo)<br>Internal financial report</footer></body></html>`;
}
