// Developer tool: (re)generate patches/<locale>/ for one language, built straight from the original Chinese.
//
//   make-lang.js <locale> [--extract-only] [--prune] [--backup <folder with the original archives>]
//
// Steps (the same for every locale, en_US included):
//   1. original + patches/zh_CN/<patch>.patch.json (the hand-made Chinese master)  -> build/zh_CN/<archive> (marked Chinese)
//   2. lang.js extract: every key of the marked build + vivo's zh_CN locale texts  -> translations/<locale>/strings.json
//   3. lang.js build:   render the marked build with that dictionary               -> build/<locale>/<archive>
//   4. mkpatch.js:      diff against the ORIGINAL                                  -> patches/<locale>/<patch>.patch.json
//   5. copy translations/<locale>/language.json to patches/<locale>/ (read by Translate-PCSuite.ps1)
// The only inputs are backup\v<version>\*, patches/zh_CN and translations/<locale>: no other language is read.
//
// Run with PC Suite's own engine:  set ELECTRON_RUN_AS_NODE=1 & "C:\Program Files (x86)\pcsuite\pcsuite.exe" tools\make-lang.js vi_VN
'use strict';
const fs = require('fs'), path = require('path');
const asar = require('./asar');
const { findNewestBackup, runNodeTool } = require('./util');
const ROOT = path.resolve(__dirname, '..');
const ARCHIVES = Object.fromEntries(Object.entries(require('./archives')).map(([n, a]) => [n, a.patch]));

const args = process.argv.slice(2);
const locale = args.find((a, i) => !a.startsWith('--') && args[i - 1] !== '--backup');
const extractOnly = args.includes('--extract-only'), prune = args.includes('--prune');
let backup = args.includes('--backup') ? path.resolve(args[args.indexOf('--backup') + 1]) : null;
if (!locale || locale === 'zh_CN') { console.error('usage: make-lang.js <locale> [--extract-only] [--prune] [--backup <folder>]   (zh_CN is the hand-made master: edit it with edit-master.js)'); process.exit(2); }
const langDir = path.join(ROOT, 'translations', locale);
if (!fs.existsSync(path.join(langDir, 'language.json'))) { console.error('missing ' + path.join(langDir, 'language.json')); process.exit(2); }
if (!backup) {
  backup = findNewestBackup(ROOT, 'app.asar');
  if (!backup) { console.error('no backup\\v<version> folder - run Translate-PCSuite.ps1 once, or pass --backup'); process.exit(2); }
}
const node = (script, ...a) => runNodeTool(__dirname, script, a);
const have = Object.keys(ARCHIVES).filter(n => fs.existsSync(path.join(backup, n)));
console.log('originals: ' + backup);

// 1. marked Chinese build (cached: rebuilt only when the original or the master changed)
const zhDir = path.join(ROOT, 'build', 'zh_CN'); fs.mkdirSync(zhDir, { recursive: true });
const sha = f => asar.sha(fs.readFileSync(f));
for (const n of have) {
  const master = path.join(ROOT, 'patches', 'zh_CN', ARCHIVES[n] + '.patch.json');
  if (!fs.existsSync(master)) { console.error('missing master ' + master); process.exit(2); }
  const out = path.join(zhDir, n), stamp = out + '.sha', key = sha(path.join(backup, n)) + ' ' + sha(master);
  if (fs.existsSync(out) && fs.existsSync(stamp) && fs.readFileSync(stamp, 'utf8') === key) { console.log('zh_CN ' + n + ': up to date'); continue; }
  const rep = node('patcher.js', path.join(backup, n), master, out);
  console.log('zh_CN ' + n + ': ' + rep);
  const r = JSON.parse(rep);
  // an unclean build gets no stamp, so the warning comes back on every run until the master is repaired
  if (r.skipped || r.missingFiles.length || r.revertedFiles.length) console.error('  WARNING: the master did not apply cleanly to this version (see AGENTS.md, new PC Suite version)');
  else fs.writeFileSync(stamp, key);
}
// --prune drops every key not seen in the scanned archives: with an archive missing it would delete that archive's keys
if (prune && have.length !== Object.keys(ARCHIVES).length) {
  console.error('--prune needs every archive in ' + backup + ' (missing: ' + Object.keys(ARCHIVES).filter(n => !have.includes(n)).join(', ') + ')');
  process.exit(2);
}

// 2. extract
const ex = []; for (const n of have) ex.push(n, path.join(zhDir, n));
console.log('extract: ' + node('lang.js', 'extract', langDir, ...ex, ...(prune ? ['--prune'] : [])));
if (extractOnly) process.exit(0);

// 3 + 4. build and make patches
const outDir = path.join(ROOT, 'build', locale), patchDir = path.join(ROOT, 'patches', locale);
fs.mkdirSync(outDir, { recursive: true }); fs.mkdirSync(patchDir, { recursive: true });
let bad = 0;
const fixesSeen = new Set();
for (const n of have) {
  const rep = node('lang.js', 'build', langDir, n, path.join(backup, n), path.join(zhDir, n), path.join(outDir, n));
  console.log(locale + ' ' + n + ': ' + rep);
  const r = JSON.parse(rep);
  for (const p of r.localeFixesSeen || []) fixesSeen.add(p);
  if (r.markersLeft || r.keysNotInOriginal) { console.error('  ERROR: ' + n + ': markersLeft ' + r.markersLeft + ', keysNotInOriginal ' + r.keysNotInOriginal); bad++; }
}
// a localeFixes path no archive matched is stale (e.g. a VClaw bundle renamed by an update): vivo's text would come back
if (have.length === Object.keys(ARCHIVES).length) {
  const conf = JSON.parse(fs.readFileSync(path.join(langDir, 'language.json'), 'utf8').replace(/^﻿/, ''));
  const stale = (conf.localeFixes || []).filter(p => !fixesSeen.has(p));
  if (stale.length) { console.error('  ERROR: localeFixes paths that match nothing: ' + stale.join('; ')); bad++; }
}
// patches/<locale> is what Translate-PCSuite.ps1 installs: leave it untouched when the build has errors
if (bad) { console.error('not writing ' + patchDir + ': fix the errors above first'); process.exit(1); }
for (const n of have) {
  console.log(locale + ' ' + n + ' patch: ' + node('mkpatch.js', path.join(backup, n), path.join(outDir, n), path.join(patchDir, ARCHIVES[n] + '.patch.json'), 'PC Suite ' + locale + ' patch'));
}
// 5. metadata for Translate-PCSuite.ps1
fs.copyFileSync(path.join(langDir, 'language.json'), path.join(patchDir, 'language.json'));
console.log('done: ' + patchDir);
