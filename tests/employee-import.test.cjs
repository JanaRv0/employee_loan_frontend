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
const catalogueFilename = path.resolve(__dirname, '../lib/employee-designations.ts');
const catalogue = new Module(catalogueFilename, module);
catalogue._compile(ts.transpileModule(fs.readFileSync(catalogueFilename, 'utf8'), {
  compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
}).outputText, catalogueFilename);
const originalRequire = helper.require.bind(helper);
helper.require = (request) => request === './employee-designations' ? catalogue.exports : originalRequire(request);
helper._compile(compiled, filename);
const { parseCsv, rowsToDrafts, mergeEmployee, validateImport, calculateRetirement, employeeErrors } = helper.exports;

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
  assert.equal(result.dateOfRetirement, calculateRetirement(result.dob));
  assert.equal(result.id, undefined);
  assert.equal(existing.fullName, 'Old Name');
});

test('NIC cannot be changed by field selection', () => {
  assert.equal(mergeEmployee(existing, { ...incoming, nicNumber: 'DIFFERENT' }, { nicNumber: 'new' }).nicNumber, existing.nicNumber);
});

test('optional values can be cleared explicitly', () => {
  const result = mergeEmployee(existing, incoming, { photoUrl: 'new', dateOfRetirement: 'new' });
  assert.equal(result.photoUrl, '');
  assert.equal(result.dateOfRetirement, calculateRetirement(result.dob));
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

test('NIC accepts 10 through 12 characters and rejects shorter or longer values', () => {
  for (const value of ['901234567V', '12345678901', '199012345678']) {
    assert.equal(employeeErrors({ ...incoming, nicNumber: value }).nicNumber, undefined);
  }
  for (const value of ['123456789', '1234567890123']) {
    assert.match(employeeErrors({ ...incoming, nicNumber: value }).nicNumber, /10 and 12/);
  }
});

test('phone is exactly ten digits and retains its leading zero', () => {
  assert.equal(incoming.phoneNumber, '0771234567');
  for (const value of ['771234567', '07712345678', '+94771234567', '077 123456', '077123456X', '']) {
    assert.match(employeeErrors({ ...incoming, phoneNumber: value }).phoneNumber, /exactly 10 digits/);
  }
});

test('gender accepts only the three choices; lowercase CSV values normalize', () => {
  for (const value of ['MALE', 'FEMALE', 'OTHER']) assert.equal(employeeErrors({ ...incoming, gender: value }).gender, undefined);
  assert.match(employeeErrors({ ...incoming, gender: 'UNKNOWN' }).gender, /MALE, FEMALE or OTHER/);
  const row = rowsToDrafts(parseCsv('nicNumber,gender\n199012345678,female'))[0];
  assert.equal(row.gender, 'FEMALE');
});

test('retirement always follows the selected DOB in bulk review', () => {
  const uploaded = { ...incoming, dob: '1988-02-29', dateOfRetirement: '2099-01-01' };
  assert.equal(mergeEmployee(existing, uploaded, { dob: 'new' }).dateOfRetirement, '2048-02-29');
  assert.equal(mergeEmployee(existing, uploaded, { dob: 'old' }).dateOfRetirement, '2050-05-15');
  assert.equal(calculateRetirement('1900-02-29'), '');
  assert.equal(calculateRetirement('2000-02-29'), '2060-02-29');
});

test('all rejection reasons are available for a bulk row', () => {
  const message = validateImport({ ...incoming, nicNumber: 'short', phoneNumber: 'bad', gender: 'UNKNOWN' });
  assert.match(message, /NIC Number/);
  assert.match(message, /Phone Number/);
  assert.match(message, /Gender/);
});

test('all 44 designations plus OTHER match the backend catalogue', () => {
  assert.equal(catalogue.exports.employeeDesignations.length, 45);
  const backendCatalogue = fs.readFileSync(path.resolve(__dirname, '../../backend/src/employees/employee-designations.ts'), 'utf8');
  assert.deepEqual([...backendCatalogue.matchAll(/  '([^']+)',/g)].map((match) => match[1]), catalogue.exports.employeeDesignations);
  for (const designation of catalogue.exports.employeeDesignations.filter((value) => value !== 'OTHER')) {
    assert.equal(employeeErrors({ ...incoming, designation }).designation, undefined);
  }
});

test('OTHER requires a custom designation, while listed designations clear stale custom values', () => {
  assert.match(employeeErrors({ ...incoming, designation: 'OTHER', designationOther: ' ' }).designationOther, /2 to 120/);
  assert.equal(validateImport({ ...incoming, designation: 'OTHER', designationOther: 'Research Support Officer' }), null);
  assert.match(employeeErrors({ ...incoming, designation: 'Unknown Title' }).designation, /listed designation/);
  const row = mergeEmployee(existing, { ...incoming, designation: 'OTHER', designationOther: 'Custom Role' }, { designation: 'new', designationOther: 'new' });
  assert.equal(row.designation, 'OTHER');
  assert.equal(row.designationOther, 'Custom Role');
  const preset = mergeEmployee({ ...existing, designation: 'OTHER', designationOther: 'Old Role' }, incoming, { designation: 'new' });
  assert.equal(preset.designationOther, '');
});

test('email and free-text grade validate while preserving valid grade labels', () => {
  for (const email of ['', 'bad-email', 'name@', 'name@domain', 'a..b@example.com', '.name@example.com']) {
    assert.match(employeeErrors({ ...incoming, email }).email, /valid address/);
  }
  assert.equal(employeeErrors({ ...incoming, email: ' employee+test@example.com ' }).email, undefined);
  for (const grade of ['Grade III', 'MS-1', '1']) assert.equal(employeeErrors({ ...incoming, grade }).grade, undefined);
  assert.match(employeeErrors({ ...incoming, grade: ' ' }).grade, /Grade/);
  assert.match(employeeErrors({ ...incoming, grade: 'x'.repeat(51) }).grade, /50/);
});

test('CSV has employee number first and supports OTHER with a separate custom value', () => {
  const template = parseCsv(fs.readFileSync(path.resolve(__dirname, '../public/templates/employee-bulk-upload.csv'), 'utf8'));
  assert.equal(template[0][0], 'employeeId');
  const draft = rowsToDrafts(parseCsv('Employee Number,nicNumber,designation,Other Designation\nEMP-123,199012345678,other,Custom Role'))[0];
  assert.equal(draft.employeeId, 'EMP-123');
  assert.equal(draft.designation, 'OTHER');
  assert.equal(draft.designationOther, 'Custom Role');
});
