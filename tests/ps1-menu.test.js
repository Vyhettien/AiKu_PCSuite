'use strict';
const fs = require('fs');
const path = require('path');
const { spawnSync } = require('child_process');
const { assert, ROOT, PS1, findBackup, runSuite, runTool } = require('./helpers');


function runInteractivePs(stdinText, extraArgs = []) {
  return spawnSync('powershell.exe', [
    '-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', PS1, ...extraArgs,
  ], {
    cwd: ROOT,
    input: stdinText,
    encoding: 'utf8',
    maxBuffer: 1 << 28,
  });
}

module.exports = () => runSuite('Translate-PCSuite.ps1 interactive menu', [
  // -BuildOnly keeps the test unelevated (the script asks for UAC at start otherwise); that mode hides [3] Restore.
  ['menu (build-only) displays [1] Tieng Viet, [2] English, [Q] Quit, hides [3] Restore, exits 0 on Q', () => {
    const r = runInteractivePs('q\n', ['-BuildOnly']);
    assert.strictEqual(r.status, 0, `stdout:\n${r.stdout}\nstderr:\n${r.stderr}`);
    assert.ok(r.stdout.includes('[1]'), r.stdout);
    assert.ok(r.stdout.includes('[2] English'), r.stdout);
    assert.ok(!r.stdout.includes('[3] Restore'), r.stdout);
    assert.ok(r.stdout.includes('[Q] Quit'), r.stdout);
    assert.ok(r.stdout.includes('Cancelled.'), r.stdout);
  }],

  ['menu reprompts on invalid key and quits cleanly on q', () => {
    const r = runInteractivePs('9\nq\n', ['-BuildOnly']);
    assert.strictEqual(r.status, 0, r.stderr);
    assert.ok(r.stdout.includes("Invalid key '9'"), r.stdout);
    assert.ok(r.stdout.includes('Cancelled.'), r.stdout);
  }],

  ['pressing [1] with -BuildOnly -NoPause selects vi_VN and builds build/vi_VN/', () => {
    const backup = findBackup();
    if (!backup) return;
    const r = runInteractivePs('1\n', ['-BuildOnly', '-NoPause', '-BackupDir', backup]);
    assert.strictEqual(r.status, 0, `stdout:\n${r.stdout}\nstderr:\n${r.stderr}`);
    assert.ok(r.stdout.includes('Language: vi_VN'), r.stdout);
    assert.ok(/PC Suite .+ [0-9]+ changes applied, 0 not found/.test(r.stdout), r.stdout);
    assert.ok(/Phone Mirroring .+ language set to vi-VN/.test(r.stdout), r.stdout);
    assert.ok(/PC Mode .+ language set to vi-VN/.test(r.stdout), r.stdout);
    assert.strictEqual(runTool('check.js', [path.join(ROOT, 'build', 'vi_VN', 'app.asar')]).stdout.trim(), 'translated');
  }],

  ['pressing [2] with -BuildOnly -NoPause selects en_US and builds build/en_US/', () => {
    const backup = findBackup();
    if (!backup) return;
    const r = runInteractivePs('2\n', ['-BuildOnly', '-NoPause', '-BackupDir', backup]);
    assert.strictEqual(r.status, 0, `stdout:\n${r.stdout}\nstderr:\n${r.stderr}`);
    assert.ok(r.stdout.includes('Language: en_US'), r.stdout);
    assert.ok(/PC Suite .+ [0-9]+ changes applied, 0 not found/.test(r.stdout), r.stdout);
    assert.ok(/Phone Mirroring .+ language set to en-US/.test(r.stdout), r.stdout);
    assert.ok(/PC Mode .+ language set to en-US/.test(r.stdout), r.stdout);
    assert.strictEqual(runTool('check.js', [path.join(ROOT, 'build', 'en_US', 'app.asar')]).stdout.trim(), 'translated');
  }],
]);
