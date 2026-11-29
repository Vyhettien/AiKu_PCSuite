// Edit the hand-made Chinese master (patches/zh_CN) safely and regenerate it.
//
//   edit-master.js <archive> <edits.json> [--backup <folder>] [--dry-run] [--accept-loss]
//
// It stops when the current master does not apply cleanly to the original (new vivo version): the regenerated
// master would silently lose every hunk that did not apply. --accept-loss saves anyway.
//
// edits.json: [ { "file": "<path in archive, may contain *>", "find": "<text>" | {"regex": "...", "flags": "g"},
//                 "replace": "<text>", "mark": ["<literal text>", ...], "count": <expected occurrences> }, ... ]
// - "mark" (instead of "replace") puts the UI marker U+FDD0 right after the opening quote of each listed literal
//   inside every occurrence of "find" ("保存" -> "﷐保存"). A literal may also be written already marked in "replace".
// - Every marker must sit right after a quote (U+FDD0/U+FDD2) or right before one (U+FDD1<tag>); the text stays Chinese.
// The tool rebuilds build/zh_CN/<archive>, syntax-checks every changed file and rewrites patches/zh_CN/<patch>.patch.json.
'use strict';
const fs = require('fs'), path = require('path');
process.noAsar = true;
const asar = require('./asar');
const { checkJs } = require('./jscheck');
const { findNewestBackup, runNodeTool, expandFiles } = require('./util');
const ARCHIVES = require('./archives');
const ROOT = path.resolve(__dirname, '..');
const MARK = '﷐';

// "mark": insert MARK after the opening quote of each listed literal inside `find`
function markText(find, texts) {
  let r = find;
  for (const t of texts) {
    let hit = false;
    for (const q of ['"', "'", '`']) {
      const lit = q + t + (q === '`' ? '' : q);
      if (r.includes(lit)) { r = r.split(lit).join(q + MARK + t + (q === '`' ? '' : q)); hit = true; }
    }
    if (!hit) throw new Error('mark: literal ' + JSON.stringify(t) + ' not found inside ' + JSON.stringify(find).slice(0, 80));
  }
  return r;
}
// markers only at literal edges
function badMarkers(src) {
  const bad = [];
  for (const m of src.matchAll(/[﷐﷒]/g)) if (!/["'`>\\]/.test(src[m.index - 1] || '')) bad.push(m.index);
  for (const m of src.matchAll(/﷑[\w.\-]*/g)) if (!/["'`\\]/.test(src[m.index + m[0].length] || '')) bad.push(m.index);
  return bad;
}

// Apply edits to an open archive. text(f) gives the current text of a file (default: the archive's).
// Returns { cur: Map(file -> new text), problems: [messages] }.
function applyEdits(B, edits, text = f => B.text(f)) {
  const cur = new Map(), problems = [];
  for (const e of edits) {
    const files = expandFiles(B, e.file);
    if (!files.length) { problems.push('missing file: ' + e.file); continue; }
    const want = e.count == null ? 1 : e.count, next = new Map();
    let n = 0, replace = e.replace;
    try { if (replace == null && e.mark) { if (typeof e.find !== 'string') throw new Error('mark needs a plain-text find'); replace = markText(e.find, e.mark); } }
    catch (err) { problems.push(e.file + ': ' + err.message); continue; }
    if (replace == null) { problems.push(e.file + ': edit needs "replace" or "mark"'); continue; }
    for (const f of files) {
      let src = cur.has(f) ? cur.get(f) : text(f), k;
      if (typeof e.find === 'object') { const fl = e.find.flags || 'g'; const re = new RegExp(e.find.regex, fl.includes('g') ? fl : fl + 'g'); k = (src.match(re) || []).length; src = src.replace(re, replace); }
      else { k = src.split(e.find).length - 1; src = src.split(e.find).join(replace); }
      if (k) { n += k; next.set(f, src); }
    }
    if (n !== want) { problems.push(`${e.file}: expected ${want} x ${JSON.stringify(e.find).slice(0, 100)}, found ${n}`); continue; }
    for (const [f, src] of next) cur.set(f, src);
  }
  for (const [f, src] of cur) {
    if (/\.js$/.test(f)) { const m = checkJs(src, f); if (m) problems.push('syntax error after edits in ' + f + ': ' + m); }
    const bm = badMarkers(src);
    if (bm.length) problems.push('marker not at a literal edge in ' + f + ' at ' + bm.slice(0, 5).join(', '));
  }
  return { cur, problems };
}

module.exports = { markText, badMarkers, applyEdits };

if (require.main === module) {
  const args = process.argv.slice(2);
  const opt = n => { const i = args.indexOf(n); return i >= 0 ? args[i + 1] : null; };
  const [name, editsFile] = args.filter((a, i) => !a.startsWith('--') && args[i - 1] !== '--backup');
  if (!name || !editsFile || !ARCHIVES[name]) { console.error('usage: edit-master.js <' + Object.keys(ARCHIVES).join('|') + '> <edits.json> [--backup <folder>] [--dry-run] [--accept-loss]'); process.exit(2); }
  let backup = opt('--backup');
  if (!backup) {
    backup = findNewestBackup(ROOT, name);
    if (!backup) { console.error('no backup\\v<version> folder with ' + name); process.exit(2); }
  }
  const orig = path.join(backup, name), patch = path.join(ROOT, 'patches', 'zh_CN', ARCHIVES[name].patch + '.patch.json');
  const out = path.join(ROOT, 'build', 'zh_CN', name);
  fs.mkdirSync(path.dirname(out), { recursive: true }); fs.mkdirSync(path.dirname(patch), { recursive: true });
  const node = (script, ...a) => runNodeTool(__dirname, script, a);

  // 1. current marked build
  const tmp = out + '.base';
  if (fs.existsSync(patch)) {
    const rep = node('patcher.js', orig, patch, tmp);
    console.log('base: ' + rep);
    // The master is regenerated from this base: whatever did not apply would be dropped from it for good.
    const r = JSON.parse(rep);
    if ((r.skipped || r.missingFiles.length || r.revertedFiles.length) && !args.includes('--accept-loss')) {
      const msg = 'the master does not apply cleanly to ' + orig + ' (' + r.skipped + ' hunks not found, ' +
        r.missingFiles.length + ' files missing, ' + r.revertedFiles.length + ' reverted - see "base:" above).';
      // a dry run writes nothing, so it only warns; a real run would drop those marks from the master for good
      if (args.includes('--dry-run')) console.error('WARNING: ' + msg);
      else {
        fs.unlinkSync(tmp);
        console.error(msg + '\nSaving now would drop those marks. Repair them in the same edits file, or pass --accept-loss.');
        process.exit(1);
      }
    }
  } else fs.copyFileSync(orig, tmp);

  // 2. edits
  const edits = JSON.parse(fs.readFileSync(editsFile, 'utf8').replace(/^﻿/, ''));
  const B = asar.open(tmp);
  const { cur, problems } = applyEdits(B, edits);
  if (problems.length) { B.close(); fs.unlinkSync(tmp); for (const p of problems) console.error(p); console.error(problems.length + ' problem(s) - nothing written'); process.exit(1); }
  console.log(`edits: ${edits.length} applied to ${cur.size} file(s)`);
  if (args.includes('--dry-run')) { B.close(); fs.unlinkSync(tmp); process.exit(0); }
  const mods = new Map([...cur].map(([f, s]) => [f, Buffer.from(s, 'utf8')]));
  asar.write(B, out + '.tmp', mods); B.close();
  if (fs.existsSync(out)) fs.unlinkSync(out);
  fs.renameSync(out + '.tmp', out); fs.unlinkSync(tmp);
  try { fs.unlinkSync(out + '.sha'); } catch (e) { /* make-lang cache stamp */ }

  // 3. regenerate the master patch
  console.log('patch: ' + node('mkpatch.js', orig, out, patch, 'PC Suite Chinese master (marked)'));
}
