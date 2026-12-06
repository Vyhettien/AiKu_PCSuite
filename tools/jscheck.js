// JavaScript syntax check for patched files. Classic scripts use vm.Script; ES modules (Vite bundles with
// import/export, e.g. VClaw) cannot be compiled by vm.Script, so they are parsed with acorn as a module instead.
// checkJs(src, name) -> null when valid, otherwise the error message.
'use strict';
const vm = require('vm');
const { loadAcorn } = require('./util');
let acorn = null;
function getAcorn() {
  if (acorn) return acorn;
  acorn = loadAcorn();
  return acorn;
}
function checkJs(src, name) {
  try { new vm.Script(src, { filename: name }); return null; }
  catch (e) {
    // module-only syntax: import/export, import.meta, top-level await ("...top level bodies of modules")
    if (!/\b(import|export)\b/.test(e.message) && !/Cannot use import|import\.meta|top level bodies of modules/.test(e.message)) return e.message;
    const a = getAcorn();
    if (!a) return 'ES module, acorn not found: ' + e.message;
    try { a.parse(src, { ecmaVersion: 'latest', sourceType: 'module', allowHashBang: true }); return null; }
    catch (e2) { return e2.message; }
  }
}
module.exports = { checkJs, setAcorn: x => { acorn = x; } };
