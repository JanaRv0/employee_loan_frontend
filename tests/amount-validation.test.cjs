const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const ts = require('typescript');
const Module = require('node:module');
const filename = path.resolve(__dirname, '../lib/amount-validation.ts');
const helper = new Module(filename, module);
helper._compile(ts.transpileModule(fs.readFileSync(filename, 'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } }).outputText, filename);
const { amountEntryError } = helper.exports;

test('maximum and remaining due allow their exact value but reject larger entries and pasted text', () => {
  assert.equal(amountEntryError('50000', 50000), null);
  assert.match(amountEntryError('50000.01', 50000), /Cannot exceed/);
  assert.equal(amountEntryError('123.45', 123.45), null);
  assert.match(amountEntryError('123.46', 123.45), /Cannot exceed/);
  for (const value of ['-1', '1e6', '1,000', 'abc', '10.001']) assert.ok(amountEntryError(value, 50000));
});

test('typing can clear and build a decimal, while zero due cannot accept a payment', () => {
  for (const value of ['', '1.', '1.2', '1.23']) assert.equal(amountEntryError(value, 50000), null);
  assert.ok(amountEntryError('1', 0));
  assert.ok(amountEntryError('1', NaN));
});
