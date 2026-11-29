// Translation layer: renders the marked Chinese build (original archive + patches/zh_CN master) into ONE language with a
// dictionary keyed by the original Chinese text, and fills vivo's own locale files from zh_CN through the same
// dictionary. English is never an input of another language.
//
//   lang.js extract <langDir> <name> <marked.asar> [<name> <marked.asar> ...] [--prune]
//   lang.js build   <langDir> <name> <original.asar> <marked.asar> <out.asar>
//
// <name> is the archive name used in language.json: "app.asar", "vivoControl_app.asar" or "VClaw_app.asar".
// Run with PC Suite's own engine:  ELECTRON_RUN_AS_NODE=1 pcsuite.exe tools/lang.js ...
'use strict';
const fs = require('fs'), path = require('path'), vm = require('vm');
const asar = require('./asar');
const R = require('./render');
const { checkJs } = require('./jscheck');
const { loadAcorn: loadAcornShared, expandFiles } = require('./util');

let acorn = null;
function loadAcorn(asarFiles) {
  const a = loadAcornShared(asarFiles);
  if (!a) throw new Error('acorn (JavaScript parser) not found - expected inside app.asar/node_modules/terser/node_modules/acorn');
  return a;
}
const ROOT = path.resolve(__dirname, '..');
const readJson = (f, d) => fs.existsSync(f) ? JSON.parse(fs.readFileSync(f, 'utf8').replace(/^﻿/, '')) : d;
const CJK = R.CJK;
const MARKER_BYTES = [Buffer.from(R.MARK), Buffer.from(R.ATOM), Buffer.from(R.TAG)];
const hasMarker = buf => MARKER_BYTES.some(m => buf.includes(m));

// ---------- dictionary lookup (edge whitespace of the source is kept unless the translation brings its own) ----------
function makeTranslator(dict) {
  const used = new Set(), missing = new Set();
  const tr = s => {
    const [l, core, r] = R.splitWs(s);
    if (!core) return undefined;
    const t = dict[core];
    if (typeof t === 'string' && t !== '') {
      used.add(core);
      const [tl, tc, tr2] = R.splitWs(t);
      return tc ? (tl || l) + tc + (tr2 || r) : l + r;
    }
    missing.add(core);
    return undefined;
  };
  return { tr, used, missing };
}
function placeholderCheck(dict) {
  return Object.keys(dict).filter(k => R.checkPlaceholders(k, dict[k]));
}

// ---------- locale files ----------
const MOD_RE = /(\d+):function\((\w)\)\{\2\.exports=JSON\.parse\(/g;
function parseWebpackLocale(src) {
  const mods = {};
  for (const m of src.matchAll(MOD_RE)) {
    const at = m.index + m[0].length;
    const t = acorn.tokenizer(src.slice(at), { ecmaVersion: 'latest' }).getToken();
    if (t.type.label !== 'string') continue;
    mods[m[1]] = { s: at, e: at + t.end, quote: src[at], obj: JSON.parse(t.value) };
  }
  let map = null;
  for (const m of src.matchAll(/\{"\.\/[\w-]+\.json":\d+(?:,"\.\/[\w-]+\.json":\d+)*\}/g)) {
    const obj = {}; for (const x of m[0].matchAll(/"\.\/([\w-]+)\.json":(\d+)/g)) obj[x[1]] = x[2];
    if (!map || Object.keys(obj).length > Object.keys(map.obj).length) map = { s: m.index, e: m.index + m[0].length, obj };
  }
  return { mods, map };
}
function webpackLocaleObject(src) { const p = parseWebpackLocale(src), r = {}; if (p.map) for (const ns in p.map.obj) if (p.mods[p.map.obj[ns]]) r[ns] = p.mods[p.map.obj[ns]].obj; return r; }

function tinymceLang(src) {
  const m = /^\s*tinymce\.addI18n\(\s*(['"])([^'"]+)\1\s*,\s*/.exec(src); if (!m) throw new Error('not a TinyMCE language pack');
  const j = src.lastIndexOf('}');
  return { code: m[2], obj: JSON.parse(src.slice(m[0].length, j + 1)), tail: src.slice(j + 1) };
}
function tinymceSets(B, L) {
  const name = p => p.slice(p.lastIndexOf('/') + 1);
  return expandFiles(B, L.base).map(base => { const dir = base.slice(0, base.lastIndexOf('/') + 1); return { base, from: dir + name(L.from), to: dir + name(L.to) }; })
    .filter(s => B.has(s.from));
}

// Fill a target locale object from the zh_CN one. For every zh leaf path: a `keep` path keeps vivo's target value;
// otherwise the dictionary translation of the zh value; otherwise vivo's target value when it is non-empty and not
// still Chinese; otherwise the zh value (reported as missing when it is Chinese). Paths missing from the target are
// appended in zh order; target-only paths stay. `skipMissing` leaves a path out instead of writing Chinese.
// opts.preferVivo(fullPath) -> true: vivo's own non-empty, non-Chinese target text wins over the dictionary there
// (language.json "localeSource": "vivo"); fullPath = opts.prefix + path. `keep` accepts short or full paths.
function fillFromZh(zhObj, targetObj, tr, keep = new Set(), opts = {}) {
  const prefix = opts.prefix || '';
  const obj = targetObj && typeof targetObj === 'object' ? JSON.parse(JSON.stringify(targetObj)) : {};
  let changed = 0; const missing = [];
  (function walk(z, t, pre) {
    for (const k in z) {
      const zv = typeof z[k] === 'string' ? R.stripMarkers(z[k]) : z[k], p = pre ? pre + '.' + k : k;   // the zh file may carry master markers
      if (zv && typeof zv === 'object') {
        if (!t[k] || typeof t[k] !== 'object') { t[k] = Array.isArray(zv) ? [] : {}; }
        walk(zv, t[k], p);
        continue;
      }
      const cur = t[k];
      if (typeof zv !== 'string') { if (!(k in t)) { t[k] = zv; changed++; } continue; }
      const vivoText = typeof cur === 'string' && cur !== '' && !CJK.test(cur);
      if ((keep.has(p) || keep.has(prefix + p)) && typeof cur === 'string' && cur !== '') continue;
      if (vivoText && opts.preferVivo && opts.preferVivo(prefix + p)) continue;
      const v = CJK.test(zv) ? tr(zv) : undefined;
      if (v !== undefined) { if (cur !== v) { t[k] = v; changed++; } continue; }
      if (typeof cur === 'string' && cur !== '' && !CJK.test(cur)) continue;
      if (CJK.test(zv)) { missing.push(p); if (opts.skipMissing && cur === undefined) continue; }
      if (cur !== zv) { t[k] = zv; changed++; }
    }
  })(zhObj, obj, '');
  return { obj, changed, missing };
}

// Every Chinese locale text an archive needs: [{zh, path, file, official}] (official = vivo's target-language value)
function localeTexts(conf, name, B) {
  const out = [];
  const leaves = (z, t, file, pre = '') => {
    for (const k in z) {
      const zv = typeof z[k] === 'string' ? R.stripMarkers(z[k]) : z[k], p = pre ? pre + '.' + k : k, tv = t && typeof t === 'object' ? t[k] : undefined;
      if (zv && typeof zv === 'object') leaves(zv, tv, file, p);
      else if (typeof zv === 'string' && CJK.test(zv)) out.push({ zh: R.splitWs(zv)[1], path: p, file, official: typeof tv === 'string' && tv && !CJK.test(tv) ? tv : undefined });
    }
  };
  for (const L of ((conf.asars || {})[name] || {}).locales || []) {
    if (L.type === 'i18next-bundle') {
      for (const p of expandFiles(B, L.file)) {
        const src = B.text(p);
        if (!src.includes(L.anchor)) continue;
        const res = require('./i18next-bundle').bundleResources(src, acorn);
        leaves(res[L.from] || {}, L.mode === 'replace' ? null : res[L.to], p);
      }
      continue;
    }
    if (L.type === 'tinymce') {
      for (const s of tinymceSets(B, L)) leaves(tinymceLang(B.text(s.from)).obj, B.has(s.base) ? tinymceLang(B.text(s.base)).obj : null, s.to);
      continue;
    }
    if (!B.has(L.from)) continue;
    const get = p => L.type === 'webpack' ? webpackLocaleObject(B.text(p)) : JSON.parse(B.text(p).replace(/^﻿/, ''));
    leaves(get(L.from), L.mode !== 'replace' && B.has(L.to) ? get(L.to) : null, L.to);
  }
  return out;
}

// ---------- extract ----------
function scanArchive(name, marked, conf, add) {
  const B = asar.open(marked);
  try {
    for (const [p] of B.ent) {
      if (!/\.(js|html)$/.test(p)) continue;
      const buf = B.read(p);
      if (!hasMarker(buf)) continue;
      const src = buf.toString('utf8');
      let units;
      try { units = /\.html$/.test(p) ? R.collectHtml(src) : R.collectUnits(src, { acorn }); }
      catch (e) { console.error('  could not parse ' + p + ': ' + e.message); continue; }
      for (const u of units) if (u.kind !== 'code' && u.kind !== 'slot') add(u.key, name + ':' + p, u.ctx, undefined);
    }
    for (const x of localeTexts(conf, name, B)) add(x.zh, name + ':' + x.file + '#' + x.path, '', x.official);
  } finally { B.close(); }
}

function cmdExtract(dir, sets, prune) {
  const conf = readJson(path.join(dir, 'language.json'), {});
  const locale = conf.locale || path.basename(dir);
  const file = path.join(dir, 'strings.json'), old = readJson(file, {});
  const seen = new Map();
  const add = (key, at, ctx, official) => {
    if (!key) return;
    let e = seen.get(key);
    if (!e) { e = { n: 0, at: [], ctx: '', official: undefined }; seen.set(key, e); }
    e.n++;
    if (e.at.length < 6 && !e.at.includes(at)) e.at.push(at);
    if (!e.ctx && ctx) e.ctx = ctx.slice(0, 240);
    if (official && !e.official) e.official = official;
  };
  for (let i = 0; i < sets.length; i += 2) { console.error('scanning ' + sets[i] + ' ...'); scanArchive(sets[i], sets[i + 1], conf, add); }
  const out = {}; let kept = 0, fresh = 0, prefilled = 0;
  for (const [k, e] of seen) {
    if (typeof old[k] === 'string') { out[k] = old[k]; if (old[k]) kept++; else fresh++; continue; }
    // new key: vivo's own target-language text (written by vivo from Chinese) is the starting value, unless it breaks
    // the placeholders of the Chinese text (then vivo's text still shows, but the key stays open for translation)
    out[k] = e.official && !R.checkPlaceholders(k, e.official) ? e.official : '';
    if (out[k]) prefilled++; else fresh++;
  }
  const obsolete = Object.keys(old).filter(k => !seen.has(k));
  if (!prune) for (const k of obsolete) out[k] = old[k];
  fs.writeFileSync(file, JSON.stringify(out, null, 1) + '\n');
  const catalog = {};
  for (const [k, e] of seen) catalog[k] = e;
  const catFile = path.join(ROOT, 'build', 'catalog-' + locale + '.json');
  fs.mkdirSync(path.dirname(catFile), { recursive: true });
  fs.writeFileSync(catFile, JSON.stringify(catalog, null, 1) + '\n');
  const bad = placeholderCheck(out);
  console.log(JSON.stringify({ keys: seen.size, translated: kept + prefilled, prefilledFromVivo: prefilled, untranslated: Object.keys(out).filter(k => seen.has(k) && !out[k]).length, obsolete: obsolete.length, pruned: prune ? obsolete.length : 0, placeholderMismatches: bad.length, file, catalog: catFile }));
  if (bad.length) console.error('placeholder mismatches:\n  ' + bad.slice(0, 30).map(k => k + '  (' + R.checkPlaceholders(k, out[k]) + ')').join('\n  '));
}

// ---------- build ----------
function cmdBuild(dir, name, orig, marked, out) {
  const conf = readJson(path.join(dir, 'language.json'), {});
  const dict = readJson(path.join(dir, 'strings.json'), {});
  const codes = conf.codes || {}, formats = conf.formats || {};
  const T = makeTranslator(dict);
  // "localeSource": "vivo" keeps vivo's own target-language locale texts except at "localeFixes" paths (the dictionary
  // fills gaps everywhere); the default "dictionary" makes the dictionary the single source for locale texts too.
  const fixes = new Set(conf.localeFixes || []);
  const fixesSeen = new Set();                         // reported, so make-lang can flag stale (renamed-bundle) paths
  const preferVivo = conf.localeSource === 'vivo' ? (p => { if (fixes.has(p)) { fixesSeen.add(p); return false; } return true; }) : null;
  const A = asar.open(orig), B = asar.open(marked);
  try {
    const mods = new Map(), added = {};
    const report = { files: 0, units: 0, localeValues: 0, untranslated: 0, untranslatedSample: [], revertedFiles: [], markersLeft: 0, placeholderMismatches: 0, keysNotInOriginal: 0, keysNotInOriginalSample: [], localeMissing: 0, localeMissingSample: [], sourceReplace: 0 };
    const kni = [];
    const missingKeys = new Set(), usedKeys = new Map();

    // 1. marked units in .js and .html files
    for (const [p] of B.ent) {
      if (!/\.(js|html|css|json)$/.test(p)) continue;
      const buf = B.read(p);
      if (!hasMarker(buf)) continue;
      const src = buf.toString('utf8');
      if (!/\.(js|html)$/.test(p)) { mods.set(p, Buffer.from(R.stripMarkers(src), 'utf8')); report.revertedFiles.push(p + ' (marker in a ' + path.extname(p) + ' file)'); continue; }
      let r, reason = null;
      try {
        r = /\.html$/.test(p) ? R.renderHtml(src, { strings: dict }) : R.renderSource(src, { acorn, strings: dict, codes, formats });
        if (r.errors.length) reason = r.errors.slice(0, 2).join('; ');
        else if (/\.js$/.test(p)) reason = checkJs(r.out, p);
      } catch (e) { reason = e.message; }
      if (reason) { mods.set(p, Buffer.from(R.stripMarkers(src), 'utf8')); report.revertedFiles.push(p + ' (' + reason + ')'); continue; }
      for (const k of r.missing) missingKeys.add(k);
      for (const k of r.used) { if (!usedKeys.has(k)) usedKeys.set(k, new Set()); usedKeys.get(k).add(p); }
      report.units += r.units || r.used.size;
      mods.set(p, Buffer.from(r.out, 'utf8'));
      report.files++;
    }
    const text = p => mods.has(p) ? mods.get(p).toString('utf8') : B.text(p);

    // 2. exact source replacements (vendor file names); run on the rendered text
    for (const Rp of ((conf.asars || {})[name] || {}).sourceReplace || []) {
      const list = [].concat(...(Rp.files || [Rp.file]).map(p => p.includes('*') ? expandFiles(B, p).filter(x => text(x).includes(Rp.find)) : [p]));
      if (!list.length) report.revertedFiles.push((Rp.files || [Rp.file]).join(',') + ' (sourceReplace: no file contains: ' + Rp.find.slice(0, 40) + ')');
      for (const file of list) {
        if (!B.has(file)) { report.revertedFiles.push(file + ' (sourceReplace: file missing)'); continue; }
        const cur = text(file), n = cur.split(Rp.find).length - 1;
        if (!n) { report.revertedFiles.push(file + ' (sourceReplace: text not found: ' + Rp.find.slice(0, 40) + ')'); continue; }
        const next = cur.split(Rp.find).join(Rp.replace);
        const bad = /\.js$/.test(file) ? checkJs(next, file) : null;
        if (bad) { report.revertedFiles.push(file + ' (sourceReplace: ' + bad + ')'); continue; }
        mods.set(file, Buffer.from(next, 'utf8')); report.sourceReplace += n;
      }
    }

    // 3. locale files: every zh_CN value through the dictionary
    const lmiss = [];
    for (const L of ((conf.asars || {})[name] || {}).locales || []) {
      const keep = new Set(L.keep || []);
      if (L.type === 'i18next-bundle') {
        let hit = 0;
        for (const p of expandFiles(B, L.file)) {
          const src = text(p);
          if (!src.includes(L.anchor)) continue;
          hit++;
          const res = require('./i18next-bundle').bundleResources(B.text(p), acorn);
          const target = L.mode === 'replace' ? null : res[L.to];
          const f = fillFromZh(res[L.from] || {}, target, T.tr, keep, { prefix: p + "#", preferVivo });
          lmiss.push(...f.missing.map(x => p + '#' + x));
          const diff = diffObject(target || {}, f.obj);
          const n = countLeaves(diff);
          if (!n) continue;
          const to = JSON.stringify(L.to);
          const code = '(x=>{const m=(a,b)=>{for(const k in b)a[k]=b[k]&&typeof b[k]=="object"?m(a[k]&&typeof a[k]=="object"?{...a[k]}:{},b[k]):b[k];return a};' +
            'const r=resources[' + to + ']=resources[' + to + ']||{};for(const n in x)r[n]=m({...(r[n]||{})},x[n])})(JSON.parse(' + R.encode(JSON.stringify(diff), 'str', '"') + '));';
          const outSrc = src.split(L.anchor).join(code + L.anchor), bad = checkJs(outSrc, p);
          if (bad) { report.revertedFiles.push(p + ' (' + bad + ')'); continue; }
          mods.set(p, Buffer.from(outSrc, 'utf8')); report.localeValues += n;
        }
        if (!hit) report.revertedFiles.push(L.file + ' (i18next bundle not found)');
        continue;
      }
      if (L.type === 'tinymce') {
        const sets = tinymceSets(B, L);
        if (!sets.length) report.revertedFiles.push(L.to + ' (tinymce: ' + L.from + ' / ' + L.base + ' missing)');
        for (const s of sets) {
          const base = B.has(s.base) ? tinymceLang(text(s.base)) : { code: L.code, obj: {}, tail: ');\n' };
          const f = fillFromZh(tinymceLang(B.text(s.from)).obj, base.obj, T.tr, keep, { skipMissing: true, prefix: s.to + "#", preferVivo });
          lmiss.push(...f.missing.map(x => s.to + '#' + x));
          report.localeValues += f.changed;
          const js = "tinymce.addI18n('" + (L.code || base.code) + "', " + JSON.stringify(f.obj, null, 2) + base.tail;
          const bad = checkJs(js, s.to); if (bad) { report.revertedFiles.push(s.to + ' (' + bad + ')'); continue; }
          if (B.has(s.to)) mods.set(s.to, Buffer.from(js, 'utf8')); else added[s.to] = Buffer.from(js, 'utf8');
        }
        continue;
      }
      if (!B.has(L.from)) { report.revertedFiles.push(L.from + ' (locale file missing)'); continue; }
      if (!B.has(L.to)) { report.revertedFiles.push(L.to + ' (locale file missing; use mode "replace" on a shipped locale)'); continue; }
      if (L.type === 'json') {
        const raw = text(L.to), ind = (/\n([ \t]+)"/.exec(raw) || [])[1];
        const zh = JSON.parse(B.text(L.from).replace(/^﻿/, '')), to = L.mode === 'replace' ? null : JSON.parse(raw.replace(/^﻿/, ''));
        const f = fillFromZh(zh, to, T.tr, keep, { prefix: L.to + "#", preferVivo });
        lmiss.push(...f.missing.map(x => L.to + '#' + x));
        if (!f.changed) continue;
        report.localeValues += f.changed;
        let js = ind ? JSON.stringify(f.obj, null, ind) : JSON.stringify(f.obj);
        if (raw.includes('\r\n')) js = js.replace(/\n/g, '\r\n');
        mods.set(L.to, Buffer.from((raw.charCodeAt(0) === 0xFEFF ? '﻿' : '') + js, 'utf8'));
      } else {
        const fromObj = webpackLocaleObject(B.text(L.from));
        let src = text(L.to); const P = parseWebpackLocale(src);
        const edits = [], newMods = {};
        let nextId = 990000; const allIds = new Set(Object.keys(P.mods));
        for (const ns in fromObj) {
          const id = P.map && P.map.obj[ns];
          if (id && P.mods[id]) {
            const f = fillFromZh(fromObj[ns], L.mode === 'replace' ? null : P.mods[id].obj, T.tr, keep, { prefix: L.to + "#" + ns + ".", preferVivo });
            lmiss.push(...f.missing.map(x => L.to + '#' + ns + '.' + x));
            if (f.changed) { report.localeValues += f.changed; edits.push([P.mods[id].s, P.mods[id].e, R.encode(JSON.stringify(f.obj), 'str', P.mods[id].quote)]); }
          } else if (P.map) {
            const f = fillFromZh(fromObj[ns], null, T.tr, keep);
            lmiss.push(...f.missing.map(x => L.to + '#' + ns + '.' + x));
            report.localeValues += f.changed;
            while (allIds.has(String(nextId)) || src.includes(nextId + ':function')) nextId++;
            allIds.add(String(nextId)); newMods[ns] = nextId++;
            P.map.obj[ns] = String(newMods[ns]);
            edits.push([-1, -1, newMods[ns] + ':function(e){e.exports=JSON.parse(' + R.encode(JSON.stringify(f.obj), 'str', "'") + ')},']);
          }
        }
        if (Object.keys(newMods).length) edits.push([P.map.s, P.map.e, '{' + Object.keys(P.map.obj).map(k => '"./' + k + '.json":' + P.map.obj[k]).join(',') + '}']);
        if (!edits.length) continue;
        const ins = edits.filter(x => x[0] < 0).map(x => x[2]).join('');
        edits.filter(x => x[0] >= 0).sort((x, y) => y[0] - x[0]).forEach(([s, e, raw]) => { src = src.slice(0, s) + raw + src.slice(e); });
        if (ins) { const at = src.indexOf(']).push([[') >= 0 ? src.indexOf('{', src.indexOf('push([[')) + 1 : -1; if (at > 0) src = src.slice(0, at) + ins + src.slice(at); }
        try { new vm.Script(src, { filename: L.to }); mods.set(L.to, Buffer.from(src, 'utf8')); }
        catch (e) { report.revertedFiles.push(L.to + ' (' + e.message + ')'); }
      }
    }

    // 4. checks
    for (const [p, b] of mods) if (hasMarker(b)) report.markersLeft++;
    for (const p in added) if (hasMarker(added[p])) report.markersLeft++;
    for (const [k, files] of usedKeys) {                 // a key without Chinese must be vivo's own text
      if (CJK.test(k)) continue;
      const base = k.replace(/^en:/, '').replace(/@@[\w.\-]+$/, '').replace(/\{\$\d+(?:\|[\w+-]+)?\}/g, '\u0000');
      const pieces = base.split('\u0000').filter(x => x.trim());
      const ok = [...files].some(f => A.has(f) && pieces.every(x => A.text(f).includes(x) || A.text(f).includes(JSON.stringify(x).slice(1, -1))));
      if (!ok) kni.push(k);
    }
    report.keysNotInOriginal = kni.length; report.keysNotInOriginalSample = kni.slice(0, 30);
    for (const k of usedKeys.keys()) if (R.checkPlaceholders(k, dict[k])) report.placeholderMismatches++;
    report.untranslated = missingKeys.size; report.untranslatedSample = [...missingKeys].slice(0, 15);
    report.localeMissing = lmiss.length; report.localeMissingSample = lmiss.slice(0, 15);
    report.localeFixesSeen = [...fixesSeen];
    asar.write(B, out, mods, added);
    report.output = out;
    console.log(JSON.stringify(report));
  } finally {
    A.close(); B.close();
  }
}
function diffObject(a, b) {                          // the leaves of b that differ from a
  let out = null;
  for (const k in b) {
    const x = b[k], y = a && typeof a === 'object' ? a[k] : undefined;
    if (x && typeof x === 'object') { const d = diffObject(y && typeof y === 'object' ? y : {}, x); if (d && Object.keys(d).length) (out = out || {})[k] = d; }
    else if (x !== y) (out = out || {})[k] = x;
  }
  return out || {};
}
const countLeaves = o => { let n = 0; for (const k in o) n += o[k] && typeof o[k] === 'object' ? countLeaves(o[k]) : 1; return n; };

if (require.main === module) {
  const argv = process.argv.slice(2);
  const prune = argv.includes('--prune');
  const [cmd, dir, ...rest] = argv.filter(a => a !== '--prune');
  if (cmd === 'extract' && rest.length >= 2 && rest.length % 2 === 0) {
    acorn = loadAcorn(rest.filter((_, i) => i % 2 === 1));
    require('./jscheck').setAcorn(acorn);
    cmdExtract(dir, rest, prune);
  } else if (cmd === 'build' && rest.length === 4) {
    acorn = loadAcorn([rest[1]]);
    require('./jscheck').setAcorn(acorn);
    cmdBuild(dir, rest[0], rest[1], rest[2], rest[3]);
  } else {
    console.error('usage:\n  lang.js extract <langDir> <name> <marked.asar> [<name> <marked.asar> ...] [--prune]\n  lang.js build <langDir> <name> <original.asar> <marked.asar> <out.asar>');
    process.exit(2);
  }
}
module.exports = { _setAcorn: x => { acorn = x; }, fillFromZh, localeTexts, parseWebpackLocale, webpackLocaleObject, tinymceLang, placeholderCheck, makeTranslator, diffObject };
