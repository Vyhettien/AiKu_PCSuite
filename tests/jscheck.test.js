'use strict';
const path = require('path');
const { assert, TOOLS, loadAcorn, runSuite } = require('./helpers');
const jscheck = require(path.join(TOOLS, 'jscheck'));

module.exports = () => runSuite('jscheck.js', [
  ['valid classic script returns null', () => {
    assert.strictEqual(jscheck.checkJs('function hello(x){ return x + 1; }', 'classic.js'), null);
  }],

  ['invalid classic script returns syntax error', () => {
    const err = jscheck.checkJs('function broken( { return 1; }', 'broken.js');
    assert.strictEqual(typeof err, 'string');
    assert.ok(err.length > 0);
  }],

  ['valid ES module is parsed with acorn and returns null', () => {
    jscheck.setAcorn(loadAcorn());
    const src = 'import { a } from "./mod.js"; export const b = a + 1;';
    assert.strictEqual(jscheck.checkJs(src, 'esm.js'), null);
  }],

  ['ES module whose first module-only syntax is top-level await returns null', () => {
    jscheck.setAcorn(loadAcorn());
    assert.strictEqual(jscheck.checkJs('await foo(); export const x = 1;', 'tla.js'), null);
  }],

  ['invalid ES module returns syntax error', () => {
    jscheck.setAcorn(loadAcorn());
    const err = jscheck.checkJs('import { a } from ; export const b = 1;', 'bad-esm.js');
    assert.strictEqual(typeof err, 'string');
    assert.ok(err.length > 0);
  }],
]);
