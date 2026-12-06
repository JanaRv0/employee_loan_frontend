const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const ts = require('typescript');
const Module = require('node:module');

// Compile this pure TypeScript helper in memory using the project's compiler.
const filename = path.resolve(__dirname, '../lib/employee-import.ts');
const compiled = ts.transpileModule(fs.readFileSync(filename, 'utf8'), {
  compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
}).outputText;
const helper = new Module(filename, module);
helper._compile(compiled, filename);
const { parseCsv, rowsToDrafts, mergeEmployee, validateImport } = helper.exports;

const incoming = rowsToDrafts(parseCsv(fs.readFileSync(path.resolve(__dirname, '../public/templates/employee-bulk-upload.csv'), 'utf8')))[0];
const existing = { ...incoming, id: 42, fullName: 'Old Name', marriedStatus: 'MARRIED', department: 'Old Department', photoUrl: '/uploads/employees/old.png', dateOfRetirement: '2050-05-15' };

test('downloadable template produces a valid new employee', () => {
  assert.equal(validateImport(mergeEmployee(null, incoming, {})), null);
});

test('CSV handles BOM, quoted commas, multiline values and escaped quotes', () => {
  assert.deepEqual(parseCsv('\uFEFFname,nic\r\n"Jane, ""JJ""\nDoe",00123\r\n\r\n'), [
    ['name', 'nic'], ['Jane, "JJ"\nDoe', '00123'],
  ]);
});

test('malformed CSV is rejected instead of shifting employee fields', () => {
  assert.throws(() => parseCsv('name,nic\n"Jane,123'), /unclosed/);
  assert.throws(() => parseCsv('name,nic\n"Jane"extra,123'), /Unexpected/);
  assert.throws(() => rowsToDrafts(parseCsv('fullName,nicNumber\nJane,123,unexpected')), /too many/);
});

test('old values remain unless each attribute is selected for replacement', () => {
  const result = mergeEmployee(existing, incoming, { fullName: 'new', department: 'old' });
  assert.equal(result.fullName, incoming.fullName);
  assert.equal(result.marriedStatus, 'MARRIED');
  assert.equal(result.department, 'Old Department');
  assert.equal(result.photoUrl, existing.photoUrl);
  assert.equal(result.dateOfRetirement, existing.dateOfRetirement);
  assert.equal(result.id, undefined);
  assert.equal(existing.fullName, 'Old Name');
});

test('NIC cannot be changed by field selection', () => {
  assert.equal(mergeEmployee(existing, { ...incoming, nicNumber: 'DIFFERENT' }, { nicNumber: 'new' }).nicNumber, existing.nicNumber);
});

test('optional values can be cleared explicitly', () => {
  const result = mergeEmployee(existing, incoming, { photoUrl: 'new', dateOfRetirement: 'new' });
  assert.equal(result.photoUrl, '');
  assert.equal(result.dateOfRetirement, '');
  assert.equal(validateImport(result), null);
});

test('invalid dates, enum values and missing required values are caught before saving', () => {
  assert.match(validateImport({ ...incoming, dob: '1990-02-31' }), /valid YYYY-MM-DD/);
  assert.match(validateImport({ ...incoming, marriedStatus: 'UNKNOWN' }), /Marital Status/);
  assert.match(validateImport({ ...incoming, employeeId: '' }), /Employee ID/);
});

test('partial existing-employee upload preserves fields omitted from the file', () => {
  const partial = rowsToDrafts(parseCsv('nic_number,Full Name\n199012345678,Updated Name'))[0];
  const result = mergeEmployee(existing, partial, { fullName: 'new' });
  assert.equal(result.fullName, 'Updated Name');
  assert.equal(result.employeeId, existing.employeeId);
  assert.equal(result.marriedStatus, existing.marriedStatus);
  assert.equal(validateImport(result), null);
});

test('missing NIC headers and duplicate headers produce useful errors', () => {
  assert.throws(() => rowsToDrafts(parseCsv('fullName\nJane')), /nicNumber/);
  assert.throws(() => rowsToDrafts(parseCsv('nicNumber,NIC Number\n123,456')), /duplicate column/);
});
