'use strict';
// Chinese left in the builds, and candidates for the Chinese master after a vivo update.
//
//   scan-cjk.js <out.json>                 count CJK runs in the original vs build/<locale> archives (en_US, vi_VN)
//   scan-cjk.js --candidates [<out.json>]  list Chinese string literals in app code of build/zh_CN/* that are not marked:
//                                          each with a "likelyUi" guess (the text is already a dictionary key and the
//                                          literal is not in a protected spot) and a ready-made edit-master entry.
//                                          Default output: build/candidates.json. Suggestions only - review each one.
process.noAsar = true;
const fs = require('fs');
const path = require('path');
const root = path.resolve(__dirname, '..');
const A = require(path.join(root, 'tools', 'asar.js'));
const R = require(path.join(root, 'tools', 'render.js'));
const { findNewestBackup, loadAcorn } = require(path.join(root, 'tools', 'util.js'));
const archives = ['app.asar', 'vivoControl_app.asar', 'VClaw_app.asar'];
const args = process.argv.slice(2);

if (args[0] === '--candidates') {
  const out = args[1] || path.join(root, 'build', 'candidates.json');
  const acorn = loadAcorn([path.join(root, 'build', 'zh_CN', 'app.asar')]);
  const dicts = fs.readdirSync(path.join(root, 'translations')).filter(l => fs.existsSync(path.join(root, 'translations', l, 'language.json')))
    .map(l => JSON.parse(fs.readFileSync(path.join(root, 'translations', l, 'strings.json'), 'utf8')));
  const known = k => dicts.some(d => typeof d[k] === 'string' && d[k] !== '');
  const SKIP_FILE = /node_modules|locales?[-/]|\/lang\/|moment|dayjs|element|tinymce\/.*\/langs|formatjs/i;
  const LOG = /(^|\.)(_log|log|logger|console|mpLog|report|track|sendEvent)\.?\w*\($/;
  const res = [];
  for (const name of archives) {
    const file = path.join(root, 'build', 'zh_CN', name);
    if (!fs.existsSync(file)) continue;
    const a = A.open(file);
    for (const [p] of a.order) {
      if (!/\.js$/.test(p) || SKIP_FILE.test(p)) continue;
      const src = a.text(p);
      if (!R.CJK.test(src)) continue;
      let toks;
      try { toks = [...acorn.tokenizer(src, { ecmaVersion: 'latest', allowHashBang: true, allowReturnOutsideFunction: true, allowAwaitOutsideFunction: true, allowImportExportEverywhere: true })]; } catch (e) { continue; }
      for (let i = 0; i < toks.length; i++) {
        const t = toks[i];
        if (t.type.label !== 'string' && t.type.label !== 'template') continue;
        const v = t.value;
        if (typeof v !== 'string' || !/[㐀-鿿]/.test(v) || /^[﷐﷒]/.test(v) || /^[\[{]/.test(v)) continue;
        if (t.type.label === 'template' && toks[i - 1] && toks[i - 1].type.label !== '`') continue;   // only first quasis
        const before = src.slice(Math.max(0, t.start - 40), t.start), after = src.slice(t.end, t.end + 4);
        const objKey = /^\s*:/.test(after) && /[{,]\s*$/.test(before);
        const protectedSpot = objKey || /(?:\bcase\s*|[=!]==?\s*)$/.test(before) || /^\s*[=!]==?/.test(after) || LOG.test(before.replace(/["'`]$/, ''));
        const core = R.splitWs(v)[1];
        const q = src[t.start - (t.type.label === 'template' ? 1 : 0)];
        // edit-master matches raw source text: use the literal as written (escapes kept) and never cut it short
        const isTpl = t.type.label === 'template';
        // a template token starts after its backtick, so take the context from before the backtick (else it is doubled)
        const litStart = t.start - (isTpl ? 1 : 0);
        const lit = src.slice(litStart, t.end);
        const raw = isTpl ? src.slice(t.start, t.end) : src.slice(t.start + 1, t.end - 1);
        res.push({ archive: name, file: p, text: v.slice(0, 200), likelyUi: !protectedSpot && known(core), protected: protectedSpot,
          edit: { file: p, find: src.slice(Math.max(0, litStart - 24), litStart) + lit, mark: [raw], count: 1 } });
      }
    }
    a.close();
  }
  fs.mkdirSync(path.dirname(out), { recursive: true });
  fs.writeFileSync(out, JSON.stringify(res, null, 1));
  console.log(JSON.stringify({ candidates: res.length, likelyUi: res.filter(x => x.likelyUi).length, file: out }));
  process.exit(0);
}

const backup = findNewestBackup(root, 'app.asar');
if (!backup) { console.error('no backup\\v<version> folder - run Translate-PCSuite.ps1 once'); process.exit(2); }
const out = args[0];
if (!out) { console.error('usage: scan-cjk.js <out.json> | --candidates [<out.json>]'); process.exit(2); }
const RE = /[一-鿿]+/g;
const TEXT = /\.(js|html|json|css|vue)$/;
// Intentional Chinese per AGENTS.md section 9 (rough filter, only for sampling).
const SKIP_PATH = /node_modules|locale|lang\/|moment|dayjs|element|tinymce|zh[-_]|ja\.|ko\.|mock|test/i;

function scan(file) {
  const a = A.open(file);
  const files = {}; let total = 0;
  for (const [p] of a.order) {
    if (!TEXT.test(p)) continue;
    const t = a.text(p);
    const m = t.match(RE);
    if (!m) continue;
    files[p] = { n: m.length, skipped: SKIP_PATH.test(p), sample: [...new Set(m)].slice(0, 6) };
    total += m.length;
  }
  a.close();
  return { total, files };
}

const res = {};
for (const ar of archives) {
  if (!fs.existsSync(path.join(backup, ar))) continue;
  res[ar] = { zh: scan(path.join(backup, ar)) };
  for (const l of ['en_US', 'vi_VN']) if (fs.existsSync(path.join(root, 'build', l, ar))) res[ar][l] = scan(path.join(root, 'build', l, ar));
}
const summary = {};
for (const ar of Object.keys(res)) {
  summary[ar] = {};
  for (const k of Object.keys(res[ar])) {
    const f = res[ar][k].files;
    const core = Object.entries(f).filter(([, v]) => !v.skipped);
    summary[ar][k] = {
      totalRuns: res[ar][k].total,
      files: Object.keys(f).length,
      runsOutsideLocaleLibs: core.reduce((s, [, v]) => s + v.n, 0),
      topFiles: core.sort((x, y) => y[1].n - x[1].n).slice(0, 8).map(([p, v]) => [p, v.n, v.sample]),
    };
  }
}
fs.writeFileSync(out, JSON.stringify(summary, null, 1));
console.log('written', out);
