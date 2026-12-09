const { chromium } = require(process.env.PLAYWRIGHT_MODULE || 'playwright');
const assert = require('node:assert/strict');
const { mkdirSync } = require('node:fs');
const { join } = require('node:path');
const output = join(__dirname, '../node_modules/.cache/loan-ui-check');
const origin = process.env.UI_CHECK_ORIGIN || 'http://localhost:3100';

async function main() {
  mkdirSync(output, { recursive: true });
  const browser = await chromium.launch({ channel: 'chrome', headless: true });
  try {
    const page = await browser.newPage({ viewport: { width: 1440, height: 1080 } });
    const errors = [];
    page.on('pageerror', (error) => errors.push(error.message));
    await page.addInitScript(() => {
      localStorage.setItem('authToken', 'directory-test');
      localStorage.setItem('authUser', JSON.stringify({ id: 1, fullName: 'Administrator', email: 'admin@example.test', role: 'ADMIN' }));
      localStorage.setItem('authRole', 'ADMIN');
    });
    const names = ['A. Sanjeev', 'Anandy Jeganathan', 'Ajanthini Arunthavaselvan', 'Akilan Shanmugam', 'Amalakumar Mary Priyantharshini', 'Chaminda Peris', 'Nimali Jayasuriya', 'Ruwan Fernando'];
    const departments = ['Siddha Medicine', 'Technology', 'Civil Engineering', 'Medicine', 'Forensic Medicine', 'Finance', 'Library', null];
    let employees = names.map((fullName, index) => ({ id: index + 1, fullName, department: departments[index], employeeId: String(6554 + index * 14), nicNumber: String(199000000001 + index), isActive: index !== 5, dateOfRetirement: index === 6 ? '2025-01-01' : null }));
    await page.route('**/api/employees**', async (route) => {
      const url = new URL(route.request().url());
      if (route.request().method() === 'PATCH') {
        const id = Number(url.pathname.split('/').at(-2));
        employees = employees.map((employee) => employee.id === id ? { ...employee, isActive: route.request().postDataJSON().isActive } : employee);
        return route.fulfill({ contentType: 'application/json', body: JSON.stringify(employees.find((employee) => employee.id === id)) });
      }
      const status = url.searchParams.get('status');
      const search = (url.searchParams.get('search') || '').toLowerCase();
      const data = employees.filter((employee) => (!search || employee.fullName.toLowerCase().includes(search)) && (status === 'active' ? employee.isActive && !employee.dateOfRetirement : status === 'inactive' ? !employee.isActive && !employee.dateOfRetirement : status === 'retired' ? !!employee.dateOfRetirement : true));
      await route.fulfill({ contentType: 'application/json', body: JSON.stringify({ data, meta: { total: data.length } }) });
    });
    async function capture(name) {
      await page.evaluate(() => Promise.all(document.getAnimations().map((animation) => animation.finished)));
      await page.screenshot({ path: join(output, name), fullPage: !name.includes('mobile-menu') });
    }
    await page.goto(`${origin}/employees`);
    await page.getByRole('link', { name: 'A. Sanjeev', exact: true }).waitFor();
    const row = page.getByRole('row').filter({ hasText: 'A. Sanjeev' });
    const before = await row.boundingBox();
    assert.ok(before.height < 90, 'Employee rows should remain compact');
    await capture('directory-redesign-desktop.png');
    await page.getByRole('button', { name: 'Actions for A. Sanjeev', exact: true }).click();
    await page.getByRole('menuitem', { name: 'Edit employee' }).waitFor();
    assert.equal(await page.locator('.directory-avatar').nth(1).textContent(), 'AJ');
    const after = await row.boundingBox();
    assert.ok(Math.abs(before.height - after.height) < 1, 'Opening actions must not expand the row');
    await capture('directory-redesign-menu.png');
    await page.keyboard.press('ArrowDown');
    await page.keyboard.press('Escape');
    assert.equal(await page.getByRole('menu').count(), 0);
    assert.ok(await page.getByRole('button', { name: 'Actions for A. Sanjeev', exact: true }).evaluate((element) => element === document.activeElement));
    await page.getByRole('button', { name: 'Actions for A. Sanjeev', exact: true }).click();
    await page.getByRole('menuitem', { name: 'Set inactive' }).click();
    await row.getByText('Inactive', { exact: true }).waitFor();
    await page.getByRole('button', { name: 'Filters', exact: true }).click();
    await page.getByRole('combobox', { name: 'Sort employees by' }).waitFor();
    const tableBefore = await page.getByRole('table', { name: 'Employees' }).boundingBox();
    await page.keyboard.press('Escape');
    const tableAfter = await page.getByRole('table', { name: 'Employees' }).boundingBox();
    assert.equal(tableBefore.y, tableAfter.y, 'Filter popover must not shift the table');
    await page.getByRole('button', { name: 'Actions for Nimali Jayasuriya', exact: true }).click();
    assert.equal(await page.getByRole('menuitem', { name: /Set active|Set inactive/ }).count(), 0);
    await page.keyboard.press('Escape');
    await page.setViewportSize({ width: 390, height: 844 });
    await capture('directory-redesign-mobile.png');
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth));
    await page.getByRole('button', { name: 'Actions for Ruwan Fernando', exact: true }).click();
    const menu = await page.getByRole('menu').boundingBox();
    assert.ok(menu.x >= 0 && menu.x + menu.width <= 390 && menu.y >= 0 && menu.y + menu.height <= 844, 'Mobile menu must stay inside the viewport');
    await page.evaluate(() => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve))));
    await page.getByRole('menuitem', { name: 'Edit employee' }).waitFor();
    await capture('directory-redesign-mobile-menu.png');
    await page.keyboard.press('Escape');
    await page.getByRole('searchbox', { name: 'Search employees' }).fill('No such employee');
    await page.getByText('No employees found', { exact: true }).waitFor();
    await page.getByRole('button', { name: 'Clear filters', exact: true }).click();
    await page.getByRole('link', { name: 'A. Sanjeev', exact: true }).waitFor();
    assert.deepEqual(errors, []);
    console.log('PASS: compact directory, floating actions without row expansion, keyboard/outside dismissal, account status action, filters, retired restrictions, mobile overflow/menu position and empty search.');
  } finally { await browser.close(); }
}
main().catch((error) => { console.error(error); process.exitCode = 1; });
