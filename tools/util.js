'use strict';
const fs = require('fs');
const path = require('path');
const { spawnSync } = require('child_process');

function loadAcorn(asarFiles = []) {
  const tries = [];
  for (const a0 of asarFiles) {
    const a = path.resolve(a0);
    tries.push(path.join(a, 'node_modules/terser/node_modules/acorn'), path.join(a, 'node_modules/acorn'));
  }
  const own = path.join(path.dirname(process.execPath), 'resources', 'app.asar');
  tries.push(path.join(own, 'node_modules/terser/node_modules/acorn'), path.join(own, 'node_modules/acorn'), 'acorn');
  for (const t of tries) {
    const prev = process.noAsar;
    process.noAsar = false;
    try {
      return require(t);
    } catch (_) {
    } finally {
      process.noAsar = prev;
    }
  }
  return null;
}

// Original backups live in <main folder>\backup\v<PC Suite version>\ (same rule as Translate-PCSuite.ps1).
// The main folder is the one that contains build-tests\ when this copy sits inside build-tests\<name>\.
function mainRoot(root) {
  let dir = path.resolve(root);
  for (;;) {
    if (path.basename(dir) === 'build-tests') return path.dirname(dir);
    const up = path.dirname(dir);
    if (up === dir) return path.resolve(root);
    dir = up;
  }
}

function backupRoot(root) {
  return path.join(mainRoot(root), 'backup');
}

function findNewestBackup(root, requiredFile = null) {
  const main = mainRoot(root);
  const candidates = [];
  const add = (base, re) => {
    if (!fs.existsSync(base)) return;
    for (const d of fs.readdirSync(base)) {
      const full = path.join(base, d);
      if (re.test(d) && fs.statSync(full).isDirectory()) candidates.push(full);
    }
  };
  add(backupRoot(root), /^v\d/);
  const dirs = candidates
    .filter(d => !requiredFile || fs.existsSync(path.join(d, requiredFile)))
    .sort((x, y) => fs.statSync(y).mtimeMs - fs.statSync(x).mtimeMs);
  return dirs.length ? dirs[0] : null;
}

function runNodeTool(toolsDir, script, args = []) {
  const r = spawnSync(process.execPath, [path.join(toolsDir, script), ...args], {
    env: Object.assign({}, process.env, { ELECTRON_RUN_AS_NODE: '1' }),
    encoding: 'utf8',
    maxBuffer: 1 << 28,
  });
  if (r.stderr) process.stderr.write(r.stderr);
  if (r.status !== 0) {
    console.error(script + ' failed');
    process.exit(1);
  }
  return r.stdout.trim();
}

function expandFiles(B, pat) {
  if (!pat.includes('*')) return B.has(pat) ? [pat] : [];
  const re = new RegExp('^' + pat.split('*').map(s => s.replace(/[.+?^$()|[\]\\{}]/g, '\\$&')).join('[^/]*') + '$');
  return [...B.ent.keys()].filter(p => re.test(p));
}

module.exports = { loadAcorn, mainRoot, backupRoot, findNewestBackup, runNodeTool, expandFiles };
