// Developer tool: write translations/zh_CN/strings.json, a side-by-side overview of every language keyed by the
// original Chinese text:
//
//   { "<original Chinese>": { "en_US": "<English>", "vi_VN": "<Vietnamese>", ... } }
//
//   make-zh.js
//
// Every language is translated directly from Chinese, so this is only a view of translations/<locale>/strings.json
// (columns = languages with a language.json, sorted). Reference only: zh_CN has no language.json and is never built.
// Run with PC Suite's own engine:  set ELECTRON_RUN_AS_NODE=1 & "C:\Program Files (x86)\pcsuite\pcsuite.exe" tools\make-zh.js
'use strict';
const fs = require('fs'), path = require('path');
const ROOT = path.resolve(__dirname, '..');
const tDir = path.join(ROOT, 'translations');
const locales = fs.readdirSync(tDir).filter(d => fs.existsSync(path.join(tDir, d, 'language.json')) && fs.existsSync(path.join(tDir, d, 'strings.json'))).sort();
const dicts = Object.fromEntries(locales.map(l => [l, JSON.parse(fs.readFileSync(path.join(tDir, l, 'strings.json'), 'utf8').replace(/^\uFEFF/, ''))]));
const keys = [];
const seen = new Set();
for (const l of locales) for (const k of Object.keys(dicts[l])) if (!seen.has(k)) { seen.add(k); keys.push(k); }
const out = {};
let missing = 0;
for (const k of keys) {
  const row = {};
  for (const l of locales) { row[l] = typeof dicts[l][k] === 'string' ? dicts[l][k] : ''; if (!row[l]) missing++; }
  out[k] = row;
}
const outDir = path.join(tDir, 'zh_CN'); fs.mkdirSync(outDir, { recursive: true });
const file = path.join(outDir, 'strings.json');
fs.writeFileSync(file, JSON.stringify(out, null, 1) + '\n');
console.log(JSON.stringify({ keys: keys.length, languages: locales, emptyCells: missing, file }));
