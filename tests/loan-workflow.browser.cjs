// Browser smoke checks with isolated API fixtures; never writes to the configured app database.
// Set PLAYWRIGHT_MODULE if Playwright is installed outside this project's node_modules.
const { chromium } = require(process.env.PLAYWRIGHT_MODULE || 'playwright');
const assert = require('node:assert/strict');
const { mkdirSync } = require('node:fs');
const { join } = require('node:path');
const output = process.env.UI_CHECK_OUTPUT || join(__dirname, '../node_modules/.cache/loan-ui-check');
const origin = process.env.UI_CHECK_ORIGIN || 'http://localhost:3100';

async function main() {
  mkdirSync(output, { recursive: true });
  const browser = await chromium.launch({ channel: 'chrome', headless: true });
  try {
    const page = await browser.newPage({ viewport: { width: 1440, height: 1080 } });
    const errors = [];
    page.on('pageerror', (error) => errors.push(error.message));
    await page.addInitScript(() => {
      if (localStorage.getItem('authToken')) return;
      localStorage.setItem('authToken', 'isolated-ui-test');
      localStorage.setItem('authUser', JSON.stringify({ id: 2, fullName: 'Maya Perera', email: 'maya@example.test', role: 'USER' }));
      localStorage.setItem('authRole', 'USER');
    });
    const employee = { id: 901, employeeId: 'EMP-0901', nicNumber: '199012345678', fullName: 'Maya Chandrika Perera Jayawardena', isActive: true, marriedStatus: 'SINGLE' };
    const loan = { id: 12, amount: '50000.00', dateIssued: '2025-06-01', employee, loan: { loanName: 'Medical Loan' }, createdBy: { id: 2, fullName: 'Maya Perera' }, dueDate: '2026-06-01', repaymentStatus: 'OVERDUE' };
    let payments = [{ id: 1, amount: '10000.00', datePaid: '2025-07-01', reference: 'RCPT-001', createdAt: '2025-07-01T10:00:00Z', createdBy: { id: 2, fullName: 'Maya Perera' } }];
    const directory = [employee, { ...employee, id: 902, employeeId: 'EMP-0902', fullName: 'Inactive Employee', isActive: false }, { ...employee, id: 903, employeeId: 'EMP-0903', fullName: 'Retired Employee', dateOfRetirement: '2000-01-01' }];
    let users = [{ id: 2, fullName: 'Maya Perera', email: 'maya@example.test', role: 'ADMIN', isActive: true }, { id: 3, fullName: 'Staff Account', email: 'staff@example.test', role: 'USER', isActive: true }];
    let searchSeen = false;
    const summary = () => { const repaid = payments.reduce((total, row) => total + Number(row.amount), 0); return { ...loan, repaidAmount: repaid.toFixed(2), outstandingAmount: (50000 - repaid).toFixed(2), repaymentStatus: repaid >= 50000 ? 'PAID' : 'OVERDUE' }; };
    await page.route('**/api/**', async (route) => {
      const url = new URL(route.request().url());
      const path = url.pathname.replace(/^.*\/api/, '');
      const method = route.request().method();
      let body;
      if (path === '/employees') {
        searchSeen ||= url.searchParams.get('search') === 'Maya';
        const status = url.searchParams.get('status');
        const search = (url.searchParams.get('search') || '').toLowerCase();
        const data = directory.filter((row) => (!search || row.fullName.toLowerCase().includes(search)) && (status === 'retired' ? !!row.dateOfRetirement : status === 'inactive' ? !row.isActive && !row.dateOfRetirement : status === 'active' ? row.isActive && !row.dateOfRetirement : true));
        body = { data, meta: { total: data.length } };
      }
      else if (path === '/users') body = users;
      else if (path === '/users/3/status' && method === 'PATCH') { users = users.map((user) => user.id === 3 ? { ...user, isActive: route.request().postDataJSON().isActive } : user); body = users[1]; }
      else if (path === '/loans/definitions') body = { loans: [{ id: 1, loanName: 'Medical Loan', maxAmount: '50000' }], fundingTypes: [{ id: 1, fundingName: 'Funeral Grant', maxAmount: '25000' }, { id: 2, fundingName: 'Employee Death Fund', maxAmount: '50000' }] };
      else if (path === '/loans/outstanding') { const due = summary(); const data = Number(due.outstandingAmount) > 0 ? [due] : []; body = { data, meta: { total: data.length } }; }
      else if (path === '/loans/medical') body = { data: [summary()], meta: { total: 1 } };
      else if (path === '/loans/death') body = { data: [], meta: { total: 0 } };
      else if (path === '/loans/general/12') body = { ...summary(), payments };
      else if (path === '/loans/general/12/repayments' && method === 'POST') { const payload = route.request().postDataJSON(); payments.push({ ...payload, id: payments.length + 1, createdAt: '2026-12-08T08:00:00Z', createdBy: { id: 2, fullName: 'Maya Perera' } }); body = payments.at(-1); }
      else if (path === '/loans/repayments/2' && method === 'PATCH') { const payload = route.request().postDataJSON(); payments = payments.map((row) => row.id === 2 ? { ...row, ...payload } : row); body = payments.at(-1); }
      else if (path === '/loans/history') {
        const transactions = [
          { id: 'LOAN_ISSUED:12', kind: 'LOAN_ISSUED', recordId: 12, loanId: 12, amount: '50000.00', date: '2025-06-01', recordedAt: '2025-06-01T08:00:00Z', employee, recordedBy: { id: 2, fullName: 'Maya Perera' }, benefitName: 'Medical Loan', reference: null, openingBalance: false },
          { id: 'GRANT_PAYMENT:1', kind: 'GRANT_PAYMENT', recordId: 1, loanId: 7, amount: '15000.00', date: '2026-11-01', recordedAt: '2026-11-01T08:00:00Z', employee, recordedBy: { id: 2, fullName: 'Maya Perera' }, benefitName: 'Funeral Grant', reference: 'DC-001', openingBalance: false },
          { id: 'GRANT_PAYMENT:2', kind: 'GRANT_PAYMENT', recordId: 2, loanId: 8, amount: '50000.00', date: '2026-11-02', recordedAt: '2026-11-02T08:00:00Z', employee, recordedBy: null, benefitName: 'Employee Death Fund', reference: 'DC-002', openingBalance: true },
          { id: 'LOAN_REPAYMENT:2', kind: 'LOAN_REPAYMENT', recordId: 2, loanId: 12, amount: '6000.00', date: '2026-12-01', recordedAt: '2026-12-01T08:00:00Z', employee, recordedBy: { id: 2, fullName: 'Maya Perera' }, benefitName: 'Medical Loan', reference: 'RCPT-002', openingBalance: false },
        ];
        const category = url.searchParams.get('category');
        const data = transactions.filter((row) => category === 'given' ? row.kind !== 'LOAN_REPAYMENT' : category === 'grants' ? row.kind === 'GRANT_PAYMENT' : category === 'repayments' ? row.kind === 'LOAN_REPAYMENT' : true);
        body = { data, meta: { total: data.length } };
      }
      else if (path === '/audit-logs') {
        const category = url.searchParams.get('category');
        const transaction = category === 'issued' || category === 'paid';
        body = { data: [{ id: 1, entityType: category === 'issued' ? 'loan_employee' : 'loan_repayment', recordId: 2, action: transaction ? 'INSERT' : 'UPDATE', actorId: 2, actorName: 'Maya Perera', employeeName: employee.fullName, employeeNumber: employee.employeeId,
          oldValues: transaction ? null : { amount: '5000.00' }, newValues: transaction ? { amount: '6000.00', date_paid: '2026-12-01', date_issued: '2026-12-01', reference: 'RCPT-002' } : { amount: '6000.00' }, changedFields: ['amount'], createdAt: '2026-12-08T08:00:00Z' }], meta: { total: 1 } };
      }
      else throw new Error(`Unexpected fixture request: ${method} ${path}`);
      await route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(body) });
    });
    await page.goto(`${origin}/loans`);
    await page.getByRole('button', { name: 'Assign New Loan' }).click();
    const picker = page.getByRole('combobox', { name: 'Search employee' });
    await picker.fill('Maya');
    await page.getByRole('option', { name: /Maya Chandrika/ }).waitFor();
    assert.equal(await picker.inputValue(), 'Maya');
    await page.evaluate(() => Promise.all(document.getAnimations().map((animation) => animation.finished)));
    await page.screenshot({ path: join(output, 'employee-search-desktop.png'), fullPage: true });
    await picker.press('ArrowDown'); await picker.press('Enter');
    assert.equal(await picker.inputValue(), employee.fullName);
    assert.ok(searchSeen, 'Search must reach the server for employees beyond the initial page');
    await page.getByLabel('Category', { exact: true }).selectOption('funeral');
    assert.ok(await page.locator('option[value="SPOUSE"]').isDisabled());
    await page.getByRole('button', { name: 'Cancel', exact: true }).click();
    await page.getByRole('button', { name: 'Record payment', exact: true }).click();
    await page.getByRole('heading', { name: employee.fullName }).waitFor();
    assert.ok(await page.getByRole('dialog').getByText('Overdue', { exact: true }).isVisible());
    assert.equal(await page.getByRole('searchbox', { name: 'Search payments' }).count(), 0);
    await page.getByRole('textbox', { name: 'Repayment amount', exact: true }).fill('5000');
    await page.getByLabel('Date received', { exact: true }).fill('2026-12-01');
    await page.getByText('Add receipt reference', { exact: true }).click();
    await page.getByLabel('Receipt / reference', { exact: false }).fill('RCPT-002');
    await page.getByRole('button', { name: 'Save payment', exact: true }).click();
    await page.getByText('Payment recorded.', { exact: true }).waitFor();
    await page.locator('.payment-balance').getByText('LKR 35,000.00', { exact: true }).waitFor();
    await page.evaluate(() => Promise.all(document.getAnimations().map((animation) => animation.finished)));
    await page.screenshot({ path: join(output, 'repayment-history-desktop.png'), fullPage: true });
    await page.getByText('Payment history (2)', { exact: true }).click();
    await page.getByRole('row').filter({ hasText: '1 Dec 2026' }).getByRole('button', { name: 'Details', exact: true }).click();
    await page.getByRole('button', { name: 'Edit payment', exact: true }).click();
    await page.getByRole('textbox', { name: 'Repayment amount', exact: true }).fill('6000');
    await page.getByRole('button', { name: 'Save correction' }).click();
    await page.locator('.payment-balance').getByText('LKR 34,000.00', { exact: true }).waitFor();
    await page.getByText('Payment history (2)', { exact: true }).click();
    await page.setViewportSize({ width: 390, height: 844 });
    await page.locator('.repayment-mobile-card').first().scrollIntoViewIfNeeded();
    await page.evaluate(() => Promise.all(document.getAnimations().map((animation) => animation.finished)));
    await page.screenshot({ path: join(output, 'repayment-history-mobile.png'), fullPage: true });
    await page.getByRole('button', { name: 'Close popup' }).click();
    await page.getByRole('button', { name: 'Death Fund & Funeral Grants' }).click();
    assert.equal(await page.getByRole('button', { name: 'Record payment', exact: true }).count(), 0);
    await page.setViewportSize({ width: 1440, height: 1080 });
    await page.getByRole('link', { name: 'Loan Repayments', exact: true }).click();
    await page.getByRole('heading', { name: 'Loan Repayments', exact: true }).waitFor();
    await page.getByRole('button', { name: 'Record payment', exact: true }).waitFor();
    await page.selectOption('select[aria-label="Loan status"]', 'overdue');
    await page.getByRole('button', { name: 'Record payment', exact: true }).waitFor();
    await page.evaluate(() => Promise.all(document.getAnimations().map((animation) => animation.finished)));
    await page.screenshot({ path: join(output, 'outstanding-loans-desktop.png'), fullPage: true });
    await page.getByRole('button', { name: 'Record payment', exact: true }).click();
    await page.getByRole('textbox', { name: 'Repayment amount', exact: true }).waitFor();
    await page.evaluate(() => Promise.all(document.getAnimations().map((animation) => animation.finished)));
    await page.screenshot({ path: join(output, 'compact-record-payment.png'), fullPage: true });
    await page.getByRole('textbox', { name: 'Repayment amount', exact: true }).fill('34000');
    await page.getByRole('button', { name: 'Save payment', exact: true }).click();
    await page.getByRole('dialog').getByText('Fully paid', { exact: true }).waitFor();
    assert.equal(await page.getByRole('button', { name: 'Record payment', exact: true }).count(), 0);
    await page.evaluate(() => Promise.all(document.getAnimations().map((animation) => animation.finished)));
    await page.screenshot({ path: join(output, 'fully-paid-history.png'), fullPage: true });
    await page.getByRole('button', { name: 'Close popup' }).click();
    await page.getByText('No overdue loans.', { exact: true }).waitFor();
    await page.goto(`${origin}/loans`);
    await page.getByText('Fully paid', { exact: true }).waitFor();
    assert.equal(await page.getByRole('button', { name: 'Record payment', exact: true }).count(), 0);
    assert.equal(await page.getByRole('button', { name: 'History', exact: true }).count(), 1);
    await page.getByRole('button', { name: 'History', exact: true }).click();
    await page.getByRole('dialog').getByText('Fully paid', { exact: true }).waitFor();
    assert.equal(await page.getByRole('dialog').getByRole('button', { name: 'Record payment', exact: true }).count(), 0);
    await page.getByRole('button', { name: 'Close popup' }).click();
    await page.goto(`${origin}/employees`);
    await page.getByRole('link', { name: 'Retired Employee', exact: true }).waitFor();
    assert.equal(await page.getByRole('columnheader').count(), 4);
    const retiredResponse = page.waitForResponse((response) => response.url().includes('/api/employees?') && new URL(response.url()).searchParams.get('status') === 'retired');
    await page.selectOption('select[aria-label="Employee status"]', 'retired');
    await retiredResponse;
    await page.waitForFunction(() => document.querySelectorAll('tbody > tr').length === 1);
    await page.getByRole('link', { name: 'Retired Employee', exact: true }).waitFor();
    assert.equal(await page.getByRole('link', { name: 'Inactive Employee', exact: true }).count(), 0);
    await page.evaluate(() => Promise.all(document.getAnimations().map((animation) => animation.finished)));
    await page.screenshot({ path: join(output, 'employees-simple.png'), fullPage: true });
    await page.evaluate(() => { localStorage.setItem('authRole', 'ADMIN'); });
    await page.goto(`${origin}/audit-logs`);
    for (const label of ['Employee detail changes', 'Loan changes', 'Payment changes']) {
      await page.getByRole('button', { name: label, exact: true }).click();
      await page.getByRole('button', { name: 'View changes' }).waitFor();
    }
    await page.getByRole('button', { name: 'Payment changes', exact: true }).click();
    await page.getByRole('button', { name: 'View changes' }).click();
    await page.getByRole('cell', { name: '5000.00', exact: true }).waitFor();
    await page.evaluate(() => Promise.all(document.getAnimations().map((animation) => animation.finished)));
    await page.screenshot({ path: join(output, 'admin-change-detail-mobile.png'), fullPage: true });
    await page.getByRole('button', { name: 'Close popup' }).click();
    await page.setViewportSize({ width: 1440, height: 1080 });
    await page.evaluate(() => Promise.all(document.getAnimations().map((animation) => animation.finished)));
    await page.screenshot({ path: join(output, 'admin-logs-desktop.png'), fullPage: true });
    assert.equal(await page.locator('a[href="/requests"]').count(), 0);
    await page.getByRole('link', { name: 'Loan History', exact: true }).click();
    await page.getByRole('heading', { name: 'Loan History', exact: true }).waitFor();
    await page.getByRole('cell', { name: /Funeral Grant/ }).waitFor();
    await page.getByRole('cell', { name: /Employee Death Fund/ }).waitFor();
    assert.equal(await page.getByText('Details', { exact: true }).count(), 4);
    for (const [label, category, count] of [['Loans & grants given', 'given', 3], ['Funeral & death-fund payments', 'grants', 2], ['Loan repayments', 'repayments', 1], ['All transactions', 'all', 4]]) {
      const response = page.waitForResponse((response) => response.url().includes('/api/loans/history?') && new URL(response.url()).searchParams.get('category') === category);
      await page.getByRole('button', { name: label, exact: true }).click();
      await response;
      await page.waitForFunction((expectedCount) => document.querySelectorAll('tbody > tr').length === expectedCount, count);
      await page.getByText('Details', { exact: true }).first().waitFor();
      assert.equal(await page.getByText('Details', { exact: true }).count(), count);
    }
    assert.equal(await page.locator('a[href="/loan-issue-logs"], a[href="/payment-logs"], a[href="/requests"]').count(), 0);
    await page.evaluate(() => Promise.all(document.getAnimations().map((animation) => animation.finished)));
    await page.screenshot({ path: join(output, 'loan-history-desktop.png'), fullPage: true });
    for (const route of ['loan-issue-logs', 'payment-logs']) {
      await page.goto(`${origin}/${route}`);
      await page.waitForURL('**/loan-history');
    }
    await page.goto(`${origin}/requests`);
    await page.waitForURL('**/audit-logs');
    await page.getByRole('heading', { name: 'Change Logs', exact: true }).waitFor();
    assert.equal(await page.getByRole('button', { name: /approve|reject/i }).count(), 0);
    await page.goto(`${origin}/users`);
    await page.getByText('Staff Account', { exact: true }).waitFor();
    assert.equal(await page.getByRole('button', { name: /remove|delete/i }).count(), 0);
    await page.getByRole('row').filter({ hasText: 'Staff Account' }).getByText('Manage', { exact: true }).click();
    await page.getByRole('combobox', { name: 'Status for Staff Account' }).selectOption('inactive');
    await page.getByRole('row').filter({ hasText: 'Staff Account' }).locator('.badge').getByText('Inactive', { exact: true }).waitFor();
    await page.evaluate(() => Promise.all(document.getAnimations().map((animation) => animation.finished)));
    await page.screenshot({ path: join(output, 'users-active-inactive.png'), fullPage: true });
    assert.deepEqual(errors, []);
    console.log('PASS: employee search typing/keyboard selection, compact staff repayment/correction, overdue late payment, grant separation, separate Change Logs and Loan History, funeral and death-fund payments, incoming/outgoing filters, outstanding workspace, fully paid history only, compact employee list, active/inactive users without deletion, spouse eligibility and legacy URL redirect, desktop/mobile screenshots');
  } finally { await browser.close(); }
}
main().catch((error) => { console.error(error); process.exitCode = 1; });
