'use strict';
const fs = require('fs');
const path = require('path');
const { spawnSync } = require('child_process');
const { assert, asar, ROOT, PS1, findBackup, makeTempDir, rmDir, runSuite, runTool } = require('./helpers');
const archives = require(path.join(ROOT, 'tools', 'archives'));


function runPsBuild(locale, backup) {
  return spawnSync('powershell.exe', [
    '-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', PS1,
    '-Language', locale, '-BuildOnly', '-NoPause', '-BackupDir', backup,
  ], { cwd: ROOT, encoding: 'utf8', maxBuffer: 1 << 28 });
}

// The Qt default "<code>\0\0\0en-US" that Set-QtLanguage writes into vivoScreen.exe and PCMode.exe.
const qtDefault = code => Buffer.concat([Buffer.from(code, 'ascii'), Buffer.from([0, 0, 0]), Buffer.from('en-US', 'ascii')]);

function runE2EBuild() {
  const backup = findBackup();
  if (!backup) {
    console.log('\n=== E2E Build Tests (SKIPPED: no backup/v<version> folder) ===');
    return { suiteName: 'E2E Build', passed: 0, failed: 0 };
  }

  return runSuite(`E2E Full Build (${path.basename(backup)})`, [
    ['backup originals report "original" via tools/check.js', () => {
      const appCheck = runTool('check.js', [path.join(backup, 'app.asar')]);
      assert.strictEqual(appCheck.status, 0, appCheck.stderr);
      assert.strictEqual(appCheck.stdout.trim(), 'original');

      const vclawOrig = path.join(backup, 'VClaw_app.asar');
      if (fs.existsSync(vclawOrig)) {
        const vclawCheck = runTool('check.js', [vclawOrig, 'vclaw']);
        assert.strictEqual(vclawCheck.status, 0, vclawCheck.stderr);
        assert.strictEqual(vclawCheck.stdout.trim(), 'original');
      }
    }],

    // Runs before the real builds: it writes build\vi_VN from a fake PCMode.exe, which the vi_VN build below replaces
    ['Qt language patch leaves an exe without the default unchanged', () => {
      const dir = makeTempDir('e2e-qt-');
      try {
        for (const f of fs.readdirSync(backup)) if (f !== 'PCMode.exe') fs.copyFileSync(path.join(backup, f), path.join(dir, f));
        const exe = fs.readFileSync(path.join(backup, 'vivoScreen.exe'));
        const at = exe.indexOf(qtDefault('zh-CN'));
        assert.ok(at > 0, 'vivoScreen.exe original default not found');
        exe.write('xx-XX', at, 'ascii');                     // no default left: the patch must not touch the file
        fs.writeFileSync(path.join(dir, 'PCMode.exe'), exe);
        const r = runPsBuild('vi_VN', dir);
        assert.strictEqual(r.status, 0, `stdout:\n${r.stdout}\nstderr:\n${r.stderr}`);
        assert.ok(/PC Mode .+ language default not found \(0 matches\) - unchanged/.test(r.stdout), r.stdout);
        assert.ok(fs.readFileSync(path.join(ROOT, 'build', 'vi_VN', 'PCMode.exe')).equals(exe), 'PCMode.exe was modified');
      } finally {
        rmDir(dir);
      }
    }],

    ['Translate-PCSuite.ps1 -Language en_US -BuildOnly produces clean build with 0 not found', () => {
      const r = runPsBuild('en_US', backup);
      assert.strictEqual(r.status, 0, `stdout:\n${r.stdout}\nstderr:\n${r.stderr}`);
      assert.ok(r.stdout.includes('DONE - translated files are in'), r.stdout);
      const builtLines = r.stdout.split(/\r?\n/).filter(l => l.includes('changes applied'));
      assert.ok(builtLines.length >= 3, `Expected 'changes applied' lines, got:\n${r.stdout}`);
      for (const line of builtLines) {
        if (line.includes('changes applied')) {
          assert.ok(/0 not found/.test(line), `Unexpected skipped hunks: ${line}`);
          assert.ok(!line.includes('left untranslated'), `Reverted file reported: ${line}`);
          assert.ok(!line.includes('files missing'), `Patched files missing from the archive: ${line}`);
        }
      }
      assert.ok(/Phone Mirroring .+ language set to en-US/.test(r.stdout), r.stdout);
      assert.ok(/PC Mode .+ language set to en-US/.test(r.stdout), r.stdout);
      assert.ok(!fs.existsSync(path.join(ROOT, 'translate_log.txt')), 'translate_log.txt must not be written');
    }],

    ['Translate-PCSuite.ps1 -Language vi_VN -BuildOnly produces clean build with 0 not found', () => {
      const r = runPsBuild('vi_VN', backup);
      assert.strictEqual(r.status, 0, `stdout:\n${r.stdout}\nstderr:\n${r.stderr}`);
      assert.ok(r.stdout.includes('DONE - translated files are in'), r.stdout);
      const builtLines = r.stdout.split(/\r?\n/).filter(l => l.includes('changes applied'));
      assert.ok(builtLines.length >= 3, `Expected 'changes applied' lines, got:\n${r.stdout}`);
      for (const line of builtLines) {
        if (line.includes('changes applied')) {
          assert.ok(/0 not found/.test(line), `Unexpected skipped hunks: ${line}`);
          assert.ok(!line.includes('left untranslated'), `Reverted file reported: ${line}`);
          assert.ok(!line.includes('files missing'), `Patched files missing from the archive: ${line}`);
        }
      }
      assert.ok(/Phone Mirroring .+ language set to vi-VN/.test(r.stdout), r.stdout);
      assert.ok(/PC Mode .+ language set to vi-VN/.test(r.stdout), r.stdout);
    }],

    ['built en_US & vi_VN archives pass check.js ("translated"), compare.js integrity (0 failures), and vivoScreen byte patch', () => {
      for (const locale of ['en_US', 'vi_VN']) {
        const dir = path.join(ROOT, 'build', locale);
        assert.strictEqual(runTool('check.js', [path.join(dir, 'app.asar')]).stdout.trim(), 'translated');
        if (fs.existsSync(path.join(dir, 'VClaw_app.asar'))) {
          assert.strictEqual(runTool('check.js', [path.join(dir, 'VClaw_app.asar'), 'vclaw']).stdout.trim(), 'translated');
        }
        for (const name of Object.keys(archives)) {
          const p = path.join(dir, name);
          if (!fs.existsSync(p)) continue;
          const cmp = runTool('compare.js', [p, p]);
          assert.strictEqual(cmp.status, 0, cmp.stderr);
          assert.ok(cmp.stdout.includes('content differences: 0 | integrity failures in first: 0'), `${locale}/${name}: ${cmp.stdout}`);
        }
        for (const exe of ['vivoScreen.exe', 'PCMode.exe']) {
          if (!fs.existsSync(path.join(backup, exe))) continue;
          const code = locale === 'en_US' ? 'en-US' : 'vi-VN';
          assert.ok(fs.readFileSync(path.join(dir, exe)).includes(qtDefault(code)), `${locale}/${exe} missing ${code} language default`);
        }
        const vs = fs.readFileSync(path.join(dir, 'vivoScreen.exe'));
        const expectedCode = locale === 'en_US' ? 'en-US' : 'vi-VN';
        const pat = Buffer.concat([Buffer.from(expectedCode, 'ascii'), Buffer.from([0, 0, 0]), Buffer.from('en-US', 'ascii')]);
        assert.ok(vs.includes(pat), `${locale}/vivoScreen.exe missing expected ${expectedCode} language tag`);
      }
    }],

    ['tools/edit-master.js --dry-run succeeds on the Chinese master (app.asar)', () => {
      const dir = makeTempDir('e2e-edit-');
      try {
        const editsFile = path.join(dir, 'edits.json');
        fs.writeFileSync(editsFile, JSON.stringify([
          { file: 'dist/electron/renderer.js', find: 'if(!n)return"', replace: 'if(!n)return"', count: 1 },
        ]));
        const r = runTool('edit-master.js', ['app.asar', editsFile, '--backup', backup, '--dry-run']);
        assert.strictEqual(r.status, 0, `stdout:\n${r.stdout}\nstderr:\n${r.stderr}`);
        assert.ok(r.stdout.includes('edits: 1 applied to 1 file(s)'), r.stdout);
      } finally {
        rmDir(dir);
      }
    }],

    ['tools/lang.js extract on the marked Chinese build: 0 untranslated & 0 placeholder mismatches (en_US, vi_VN)', () => {
      for (const locale of ['en_US', 'vi_VN']) {
        const dir = makeTempDir('e2e-extract-');
        try {
          const langDir = path.join(dir, locale);
          fs.mkdirSync(langDir, { recursive: true });
          for (const f of ['language.json', 'strings.json']) fs.copyFileSync(path.join(ROOT, 'translations', locale, f), path.join(langDir, f));
          const exArgs = ['extract', langDir];
          for (const n of Object.keys(archives)) if (fs.existsSync(path.join(ROOT, 'build', 'zh_CN', n))) exArgs.push(n, path.join(ROOT, 'build', 'zh_CN', n));
          const ex = runTool('lang.js', exArgs);
          assert.strictEqual(ex.status, 0, ex.stderr);
          const exRep = JSON.parse(ex.stdout);
          assert.strictEqual(exRep.untranslated, 0, `${locale}: untranslated keys: ${ex.stdout}`);
          assert.strictEqual(exRep.placeholderMismatches, 0, `${locale}: ${ex.stderr}`);
        } finally {
          rmDir(dir);
        }
      }
    }],

    ['no marker bytes in any built archive file or installable patch', () => {
      const markers = ['﷐', '﷑', '﷒'].map(c => Buffer.from(c, 'utf8'));
      for (const locale of ['en_US', 'vi_VN']) {
        for (const n of Object.keys(archives)) {
          const p = path.join(ROOT, 'build', locale, n);
          if (!fs.existsSync(p)) continue;
          // only files the build changed or added can carry a marker (vivo's own binaries may contain the byte sequence)
          const A = asar.open(p), O = asar.open(path.join(backup, n));
          try {
            for (const [f] of A.ent) {
              const b = A.read(f);
              if (O.has(f) && O.read(f).equals(b)) continue;
              for (const m of markers) assert.ok(!b.includes(m), `marker in build/${locale}/${n}:${f}`);
            }
          } finally { A.close(); O.close(); }
        }
      }
    }],

    ['IS_EXPORT and build-config.json untouched in every built archive', () => {
      for (const locale of ['en_US', 'vi_VN']) {
        for (const n of Object.keys(archives)) {
          const p = path.join(ROOT, 'build', locale, n);
          if (!fs.existsSync(p) || !fs.existsSync(path.join(backup, n))) continue;
          const O = asar.open(path.join(backup, n)), B = asar.open(p);
          try {
            for (const [f] of B.ent) {
              if (!O.has(f)) continue;
              const b = B.read(f), o = O.read(f);
              if (/build-config\.json$/.test(f)) { assert.ok(b.equals(o), `${locale}/${n}:${f} changed`); continue; }
              if (b.equals(o) || !/\.js$/.test(f)) continue;
              const cnt = s => (s.match(/IS_EXPORT/g) || []).length;
              const def = s => (s.match(/IS_EXPORT\s*[:=][^=]/g) || []).join('|');
              assert.strictEqual(def(b.toString('utf8')), def(o.toString('utf8')), `${locale}/${n}:${f}: IS_EXPORT definition changed`);
              assert.ok(cnt(b.toString('utf8')) <= cnt(o.toString('utf8')), `${locale}/${n}:${f}: IS_EXPORT added`);
            }
          } finally { O.close(); B.close(); }
        }
      }
    }],
  ]);
}

function runE2ERegen(onlyArchive) {
  const backup = findBackup();
  if (!backup) {
    console.log('\n=== E2E Patch Regen Tests (SKIPPED: no backup/v<version> folder) ===');
    return { suiteName: 'E2E Regen', passed: 0, failed: 0 };
  }
  const have = Object.keys(archives)
    .filter(n => fs.existsSync(path.join(backup, n)) && fs.existsSync(path.join(ROOT, 'build', 'zh_CN', n)))
    .filter(n => !onlyArchive || n === onlyArchive);
  const cases = [];
  // Comparing nothing must not pass: the marked Chinese build comes from tools/make-lang.js
  if (onlyArchive && !archives[onlyArchive]) cases.push([`--archive=${onlyArchive} is a known archive`, () => assert.fail(`unknown archive ${onlyArchive}; known: ${Object.keys(archives).join(', ')}`)]);
  else if (!have.length) cases.push(['build/zh_CN holds the marked Chinese archives', () => assert.fail('build/zh_CN is missing - run tools/make-lang.js <locale> first')]);
  for (const locale of ['en_US', 'vi_VN']) for (const n of have) cases.push([
    `lang.js build + mkpatch.js for ${n} reproduce patches/${locale}/${archives[n].patch}.patch.json`,
    () => {
      const dir = makeTempDir('e2e-regen-');
      try {
        const langDir = path.join(dir, locale);
        fs.mkdirSync(langDir, { recursive: true });
        for (const f of ['language.json', 'strings.json']) fs.copyFileSync(path.join(ROOT, 'translations', locale, f), path.join(langDir, f));
        const outAsar = path.join(dir, n);
        const bd = runTool('lang.js', ['build', langDir, n, path.join(backup, n), path.join(ROOT, 'build', 'zh_CN', n), outAsar]);
        assert.strictEqual(bd.status, 0, bd.stderr);
        const bdRep = JSON.parse(bd.stdout);
        assert.deepStrictEqual(bdRep.revertedFiles, [], `${locale} ${n} revertedFiles: ${bd.stdout}`);
        assert.strictEqual(bdRep.markersLeft, 0, `${locale} ${n} markersLeft`);
        assert.strictEqual(bdRep.keysNotInOriginal, 0, `${locale} ${n} keysNotInOriginal: ${bd.stdout}`);
        const genPatch = path.join(dir, archives[n].patch + '.patch.json');
        const mk = runTool('mkpatch.js', [path.join(backup, n), outAsar, genPatch, 'e2e check']);
        assert.strictEqual(mk.status, 0, mk.stderr);
        const expected = JSON.parse(fs.readFileSync(path.join(ROOT, 'patches', locale, archives[n].patch + '.patch.json'), 'utf8'));
        const actual = JSON.parse(fs.readFileSync(genPatch, 'utf8'));
        assert.deepStrictEqual(Object.keys(actual.files).sort(), Object.keys(expected.files).sort(), `Patched file list differs for ${locale} ${n}`);
        assert.deepStrictEqual(Object.keys(actual.added).sort(), Object.keys(expected.added).sort(), `Added file list differs for ${locale} ${n}`);
        for (const f of Object.keys(expected.files)) assert.strictEqual(actual.files[f].newSha, expected.files[f].newSha, `Output SHA differs for ${locale} ${n}:${f}`);
      } finally {
        rmDir(dir);
      }
    },
  ]);
  // No English intermediary: build vi_VN in a copy of the project that has no en_US data at all
  cases.push(['no-intermediary build: vi_VN rebuilt without any en_US file gives the same patches', () => {
    const dir = makeTempDir('e2e-noen-');
    try {
      const copy = (rel) => { const s = path.join(ROOT, rel), d = path.join(dir, rel); fs.mkdirSync(path.dirname(d), { recursive: true }); fs.cpSync(s, d, { recursive: true }); };
      copy('tools'); copy(path.join('patches', 'zh_CN')); copy(path.join('translations', 'vi_VN'));
      const r = spawnSync(process.execPath, [path.join(dir, 'tools', 'make-lang.js'), 'vi_VN', '--backup', backup], {
        cwd: dir, env: Object.assign({}, process.env, { ELECTRON_RUN_AS_NODE: '1' }), encoding: 'utf8', maxBuffer: 1 << 28 });
      assert.strictEqual(r.status, 0, r.stdout + r.stderr);
      assert.ok(!fs.existsSync(path.join(dir, 'translations', 'en_US')) && !fs.existsSync(path.join(dir, 'patches', 'en_US')), 'en_US data appeared');
      for (const n of have) {
        const p = archives[n].patch + '.patch.json';
        const a = JSON.parse(fs.readFileSync(path.join(dir, 'patches', 'vi_VN', p), 'utf8')), e = JSON.parse(fs.readFileSync(path.join(ROOT, 'patches', 'vi_VN', p), 'utf8'));
        for (const f of Object.keys(e.files)) assert.strictEqual(a.files[f] && a.files[f].newSha, e.files[f].newSha, `vi_VN ${n}:${f} differs without en_US`);
      }
    } finally {
      rmDir(dir);
    }
  }]);
  return runSuite(`E2E Patch Regeneration (${have.join(', ')})`, cases);
}

module.exports = { runE2EBuild, runE2ERegen };
