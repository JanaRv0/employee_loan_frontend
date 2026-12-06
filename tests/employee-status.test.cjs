const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const ts = require('typescript');
const Module = require('node:module');
const filename = path.resolve(__dirname, '../lib/employee-status.ts');
const helper = new Module(filename, module);
helper._compile(ts.transpileModule(fs.readFileSync(filename, 'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } }).outputText, filename);
const { employeeStatus } = helper.exports;

test('retired status overrides the Active/Inactive switch', () => {
  for (const isActive of [true, false]) assert.equal(employeeStatus({ isActive, dateOfRetirement: '1900-01-01' }), 'Retired');
});

test('retirement starts on the retirement day in Sri Lanka', () => {
  const today = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Colombo', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date());
  assert.equal(employeeStatus({ isActive: true, dateOfRetirement: today }), 'Retired');
});

test('future retirement remains Active and manually inactive records remain Inactive', () => {
  assert.equal(employeeStatus({ isActive: true, dateOfRetirement: '2199-01-01' }), 'Active');
  assert.equal(employeeStatus({ isActive: false, dateOfRetirement: null }), 'Inactive');
});
