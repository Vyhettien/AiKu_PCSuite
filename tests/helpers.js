'use strict';
process.noAsar = true;
const assert = require('assert');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { spawnSync } = require('child_process');

const ROOT = path.resolve(__dirname, '..');
const REPO_ROOT = path.resolve(ROOT, '..');
// Original backups: <main folder>/backup/v<version>/ (see tools/util.js; works from build-tests/<name>/ too).
const findBackup = () => require(path.join(ROOT, 'tools', 'util')).findNewestBackup(ROOT, 'app.asar');
const TOOLS = path.join(ROOT, 'tools');
// The main end-user scripts (Translate-PCSuite.ps1 / .cmd) live in the project root; the shortcuts in script/.
const SCRIPT_DIR = path.join(ROOT, 'script');
const PS1 = path.join(ROOT, 'Translate-PCSuite.ps1');
const asar = require(path.join(TOOLS, 'asar'));

function makeTempDir(prefix = 'aiku-test-') {
  return fs.mkdtempSync(path.join(os.tmpdir(), prefix));
}

function rmDir(dir) {
  if (dir && fs.existsSync(dir)) {
    fs.rmSync(dir, { recursive: true, force: true });
  }
}

/**
 * Create a valid Electron .asar archive on disk from a flat map of relative paths -> string|Buffer.
 */
function buildAsar(outPath, filesMap) {
  fs.mkdirSync(path.dirname(outPath), { recursive: true });
  const hdr = { files: {} };
  const chunks = [];
  let offset = 0;

  for (const relPath of Object.keys(filesMap)) {
    const raw = filesMap[relPath];
    const buf = Buffer.isBuffer(raw) ? raw : Buffer.from(String(raw), 'utf8');
    const parts = relPath.split('/');
    let node = hdr;
    for (let i = 0; i < parts.length - 1; i++) {
      const dir = parts[i];
      if (!node.files[dir]) node.files[dir] = { files: {} };
      node = node.files[dir];
    }
    const fileName = parts[parts.length - 1];
    node.files[fileName] = {
      size: buf.length,
      offset: String(offset),
      integrity: asar.integrity(buf),
    };
    chunks.push(buf);
    offset += buf.length;
  }

  const hj = Buffer.from(JSON.stringify(hdr), 'utf8');
  const p2 = Math.ceil((4 + hj.length) / 4) * 4;
  const hd = Buffer.alloc(16);
  hd.writeUInt32LE(4, 0);
  hd.writeUInt32LE(4 + p2, 4);
  hd.writeUInt32LE(p2, 8);
  hd.writeUInt32LE(hj.length, 12);

  const fd = fs.openSync(outPath, 'w');
  try {
    fs.writeSync(fd, hd);
    fs.writeSync(fd, hj);
    fs.writeSync(fd, Buffer.alloc(p2 - 4 - hj.length));
    for (const buf of chunks) fs.writeSync(fd, buf);
  } finally {
    fs.closeSync(fd);
  }
  return outPath;
}

function loadAcorn() {
  const own = path.join(path.dirname(process.execPath), 'resources', 'app.asar');
  const tries = [
    path.join(own, 'node_modules/terser/node_modules/acorn'),
    path.join(own, 'node_modules/acorn'),
    ...(findBackup() ? [path.join(findBackup(), 'app.asar', 'node_modules/terser/node_modules/acorn')] : []),
    'acorn',
  ];
  for (const candidate of tries) {
    const prev = process.noAsar;
    process.noAsar = false;
    try {
      return require(candidate);
    } catch (_) {
    } finally {
      process.noAsar = prev;
    }
  }
  throw new Error('Could not locate acorn from pcsuite.exe resources/app.asar');
}

function runTool(toolName, args = [], opts = {}) {
  const script = path.join(TOOLS, toolName);
  return spawnSync(process.execPath, [script, ...args], {
    cwd: opts.cwd || ROOT,
    env: Object.assign({}, process.env, { ELECTRON_RUN_AS_NODE: '1' }, opts.env || {}),
    encoding: 'utf8',
    maxBuffer: 1 << 28,
  });
}

function runSuite(suiteName, cases) {
  let passed = 0;
  let failed = 0;
  console.log(`\n=== ${suiteName} (${cases.length} tests) ===`);
  for (const [name, fn] of cases) {
    try {
      fn();
      passed++;
      console.log(`  [PASS] ${name}`);
    } catch (err) {
      failed++;
      console.error(`  [FAIL] ${name}`);
      console.error('   ', err && err.stack ? err.stack : err);
    }
  }
  return { suiteName, passed, failed };
}

module.exports = {
  ROOT,
  REPO_ROOT,
  findBackup,
  TOOLS,
  SCRIPT_DIR,
  PS1,
  assert,
  asar,
  buildAsar,
  loadAcorn,
  makeTempDir,
  rmDir,
  runSuite,
  runTool,
};
