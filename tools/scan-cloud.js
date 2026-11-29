'use strict';
// Texts of the vivo cloud service pages (Contacts, Browser, Spam blocking, Cloud Drive, Find device) that the
// translator in webviewPreload.js does not know yet (AGENTS.md §5, §7.6).
//
//   scan-cloud.js [<out.json>]
//
// Reads the site bundles PC Suite has cached (%APPDATA%\pcsuite\Partitions\login\Cache\Cache_Data: gzip bodies in
// f_* files and inside the data_* block files), rebuilds sentences as whole units ("A"+x+"B" -> "A{0}B", as lang.js
// does), and compares them with the table in build/zh_CN/app.asar. Open the pages in PC Suite first so they are cached.
// Output (default build/cloud-candidates.json): { "<unit>": { files, context, known } } where known = already a
// dictionary key. Suggestions only: skip SVG ids, date formats, data compared in code, company names, licence numbers.
process.noAsar = true;
const fs = require('fs');
const path = require('path');
const zlib = require('zlib');
const root = path.resolve(__dirname, '..');
const A = require(path.join(root, 'tools', 'asar.js'));
const { loadAcorn } = require(path.join(root, 'tools', 'util.js'));

const out = process.argv[2] || path.join(root, 'build', 'cloud-candidates.json');
const cacheDir = path.join(process.env.APPDATA || '', 'pcsuite', 'Partitions', 'login', 'Cache', 'Cache_Data');
const CJK = /[㐀-鿿]/;
const PAGES = /pc-(Clouddisk|Contacts|Browser|MessageIntercept|FindPhone)|^chunk-[0-9a-f]+$|pc-Album-Index-vue~pc-Browser/;

// Read a file even while Chromium holds it open (block files are locked for exclusive write only).
function readShared(file) {
  try { return fs.readFileSync(file); } catch (e) { return null; }
}
function gunzipAt(buf, i) {
  try { return zlib.gunzipSync(buf.subarray(i), { finishFlush: zlib.constants.Z_SYNC_FLUSH }).toString('utf8'); } catch (e) { return null; }
}
function cachedBodies() {
  if (!fs.existsSync(cacheDir)) throw new Error('cache folder not found: ' + cacheDir);
  const bodies = [];
  for (const f of fs.readdirSync(cacheDir)) {
    const b = readShared(path.join(cacheDir, f));
    if (!b) { console.error('skipped (locked): ' + f + ' - close PC Suite or copy the file first'); continue; }
    if (f.startsWith('f_')) { const t = gunzipAt(b, 0); if (t) bodies.push(t); continue; }
    if (!f.startsWith('data_')) continue;
    for (let i = 0; i < b.length - 10; i++) {
      if (b[i] !== 0x1f || b[i + 1] !== 0x8b || b[i + 2] !== 0x08) continue;
      const t = gunzipAt(b, i); if (t && t.length > 200) bodies.push(t);
    }
  }
  return bodies;
}

function walk(node, parent, fn) {
  if (!node || typeof node.type !== 'string') return;
  fn(node, parent);
  for (const k in node) {
    const v = node[k];
    if (Array.isArray(v)) v.forEach(c => c && typeof c.type === 'string' && walk(c, node, fn));
    else if (v && typeof v.type === 'string') walk(v, node, fn);
  }
}
const isStr = n => n && n.type === 'Literal' && typeof n.value === 'string';

function units(bodies, acorn) {
  const res = {};
  const add = (key, chunk, src, node) => {
    key = key.replace(/\s+/g, ' ').trim();
    if (!key || !CJK.test(key)) return;
    const u = res[key] || (res[key] = { files: [], context: src.slice(Math.max(0, node.start - 90), node.end + 50).replace(/\s+/g, ' ') });
    const short = chunk.split('~')[0];
    if (!u.files.includes(short)) u.files.push(short);
  };
  for (const src of bodies) {
    let chunk = (src.match(/push\(\[\["([^"]+)"/) || [])[1];
    if (!chunk && /^\(function\(e\)\{function n\(n\)/.test(src) && /云盘/.test(src)) chunk = 'app';
    if (!chunk || !(chunk === 'app' || PAGES.test(chunk))) continue;
    let ast;
    try { ast = acorn.parse(src, { ecmaVersion: 2020, sourceType: 'script' }); } catch (e) { console.error('parse failed: ' + chunk); continue; }
    const parents = new Map(), done = new Set();
    walk(ast, null, (n, p) => parents.set(n, p));
    const build = parts => {
      let s = '', i = 0;
      for (const x of parts) {
        if (isStr(x)) s += x.value;
        else if (x.type === 'TemplateLiteral') x.quasis.forEach((q, j) => { s += q.value.cooked; if (j < x.expressions.length) s += '{' + i++ + '}'; });
        else s += '{' + i++ + '}';
      }
      return s;
    };
    const plus = n => (n.type === 'BinaryExpression' && n.operator === '+') ? [...plus(n.left), ...plus(n.right)] : [n];
    walk(ast, null, (n, par) => {
      if (n.type === 'CallExpression' && n.callee.type === 'MemberExpression' && n.callee.object.name === 'console') { walk(n, par, m => done.add(m)); return; }
      if (done.has(n)) return;
      if (n.type === 'BinaryExpression' && n.operator === '+' && !(par && par.type === 'BinaryExpression' && par.operator === '+')) {
        const parts = plus(n);
        if (parts.some(x => isStr(x) && CJK.test(x.value))) { parts.forEach(x => done.add(x)); add(build(parts), chunk, src, n); }
        return;
      }
      if (n.type === 'CallExpression' && n.callee.type === 'MemberExpression' && n.callee.property.name === 'concat' && isStr(n.callee.object) && CJK.test(n.callee.object.value)) {
        let parts = [n.callee.object, ...n.arguments], top = n, up = parents.get(n);
        while (up && up.type === 'MemberExpression' && up.property.name === 'concat') {
          const call = parents.get(up); if (!call || call.type !== 'CallExpression') break;
          parts = parts.concat(call.arguments); top = call; up = parents.get(call);
        }
        parts.forEach(x => done.add(x)); done.add(n.callee.object);
        add(build(parts), chunk, src, top);
        return;
      }
      if (n.type === 'TemplateLiteral' && n.quasis.some(q => CJK.test(q.value.cooked))) { add(build([n]), chunk, src, n); return; }
      if (isStr(n) && CJK.test(n.value)) {
        if (par && par.type === 'Property' && par.key === n && !par.computed) return;
        if (par && par.type === 'BinaryExpression' && /[=!]=/.test(par.operator)) return;
        if (par && par.type === 'SwitchCase') return;
        add(n.value, chunk, src, n);
      }
    });
  }
  return res;
}

// Keys already in the translator table of the marked master build
function tableKeys() {
  const file = path.join(root, 'build', 'zh_CN', 'app.asar');
  const keys = new Set();
  if (!fs.existsSync(file)) return keys;
  const a = A.open(file);
  try {
    const t = a.text('dist/electron/webviewPreload.js');
    for (const m of t.matchAll(/\["((?:[^"\\]|\\.)*)","﷐/g)) keys.add(JSON.parse('"' + m[1] + '"'));
  } finally { a.close(); }
  return keys;
}

const acorn = loadAcorn([path.join(root, 'build', 'zh_CN', 'app.asar')]);
const all = units(cachedBodies(), acorn);
const inTable = tableKeys();
const dicts = fs.readdirSync(path.join(root, 'translations')).filter(l => fs.existsSync(path.join(root, 'translations', l, 'language.json')))
  .map(l => JSON.parse(fs.readFileSync(path.join(root, 'translations', l, 'strings.json'), 'utf8')));
const res = {};
for (const [k, u] of Object.entries(all)) {
  if (inTable.has(k)) continue;
  res[k] = { files: u.files, context: u.context, known: dicts.every(d => typeof d[k] === 'string' && d[k] !== '') };
}
fs.writeFileSync(out, JSON.stringify(res, null, 1));
console.log(JSON.stringify({ units: Object.keys(all).length, inTable: inTable.size, candidates: Object.keys(res).length, out }));
