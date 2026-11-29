'use strict';
const fs = require('fs');
const path = require('path');
const { assert, asar, TOOLS, buildAsar, makeTempDir, rmDir, runSuite, runTool } = require('./helpers');
const { diff, makePatch } = require(path.join(TOOLS, 'mkpatch'));

module.exports = () => runSuite('mkpatch.js & patcher.js', [
  ['diff merges adjacent hunks within mergeGap (when gap >= PROBE=48 and < 160)', () => {
    const mid = '_0123456789_0123456789_0123456789_0123456789_0123456789_'; // 56 chars (>= 48, < 160)
    const a = 'prefix_0123456789_' + '你好' + mid + '世界' + '_suffix_0123456789';
    const b = 'prefix_0123456789_' + 'Hello' + mid + 'World' + '_suffix_0123456789';
    const unmerged = diff(a, b, 0);
    const merged = diff(a, b, 160);
    assert.strictEqual(unmerged.length, 2);
    assert.strictEqual(merged.length, 1);
  }],

  ['makePatch + patcher exact replay and added files', () => {
    const dir = makeTempDir('patch-exact-');
    try {
      const origPath = buildAsar(path.join(dir, 'orig.asar'), {
        'dist/main.js': 'const title = "打开文件"; const ok = "确定";',
        'dist/static/en.js': 'console.log("ok");',
      });
      const modPath = buildAsar(path.join(dir, 'mod.asar'), {
        'dist/main.js': 'const title = "Open file"; const ok = "OK";',
        'dist/static/en.js': 'console.log("ok");',
        'dist/static/vi.js': 'console.log("vi");',
      });
      const patchPath = path.join(dir, 'test.patch.json');
      const outPath = path.join(dir, 'out.asar');

      const A = asar.open(origPath);
      const B = asar.open(modPath);
      try {
        const { patch, total } = makePatch(A, B, 'unit-test');
        assert.ok(total >= 1);
        assert.ok(patch.files['dist/main.js']);
        assert.ok(!patch.files['dist/static/en.js']);
        assert.ok(patch.added['dist/static/vi.js']);
        fs.writeFileSync(patchPath, JSON.stringify(patch));
      } finally {
        A.close();
        B.close();
      }

      const r = runTool('patcher.js', [origPath, patchPath, outPath]);
      assert.strictEqual(r.status, 0, r.stderr);
      const rep = JSON.parse(r.stdout);
      assert.strictEqual(rep.exactFiles, 1);
      assert.strictEqual(rep.fuzzyFiles, 0);
      assert.strictEqual(rep.skipped, 0);
      assert.deepStrictEqual(rep.revertedFiles, []);
      assert.deepStrictEqual(rep.missingFiles, []);

      const Out = asar.open(outPath);
      try {
        assert.strictEqual(Out.text('dist/main.js'), 'const title = "Open file"; const ok = "OK";');
        assert.strictEqual(Out.text('dist/static/vi.js'), 'console.log("vi");');
      } finally {
        Out.close();
      }
    } finally {
      rmDir(dir);
    }
  }],

  ['patcher fuzzy matching locates shifted hunks and repeated context', () => {
    const dir = makeTempDir('patch-fuzzy-');
    try {
      // Each filler > 180 chars so the two hunks stay separate in mkpatch.diff(mergeGap=160)
      const filler = '/* padding block for unique context anchoring 0123456789abcdef */ '.repeat(3);
      const seg1 = 'const labelA = "设置";';
      const seg2 = 'const block = { title: "关于我们", flag: true };';
      const origV1 = filler + seg1 + filler + seg2 + filler;
      const transV1 = filler + 'const labelA = "Settings";' + filler + 'const block = { title: "About us", flag: true };' + filler;
      // V2 shifts offsets by inserting extra code at the start and in the middle filler
      const origV2 = '/* new vivo version banner */\n' + origV1.replace(filler + seg2, filler.slice(0, 100) + 'const extra = 99;\n' + filler.slice(100) + seg2);

      const origV1Path = buildAsar(path.join(dir, 'v1.asar'), { 'dist/app.js': origV1 });
      const transV1Path = buildAsar(path.join(dir, 'v1-en.asar'), { 'dist/app.js': transV1 });
      const origV2Path = buildAsar(path.join(dir, 'v2.asar'), { 'dist/app.js': origV2 });
      const patchPath = path.join(dir, 'p.patch.json');
      const outPath = path.join(dir, 'out.asar');

      const A = asar.open(origV1Path);
      const B = asar.open(transV1Path);
      try {
        const { patch } = makePatch(A, B, 'fuzzy-test');
        fs.writeFileSync(patchPath, JSON.stringify(patch));
      } finally {
        A.close();
        B.close();
      }

      const r = runTool('patcher.js', [origV2Path, patchPath, outPath]);
      assert.strictEqual(r.status, 0, r.stderr);
      const rep = JSON.parse(r.stdout);
      assert.strictEqual(rep.exactFiles, 0);
      assert.strictEqual(rep.fuzzyFiles, 1);
      assert.strictEqual(rep.applied, 2);
      assert.strictEqual(rep.skipped, 0);
      assert.deepStrictEqual(rep.revertedFiles, []);

      const Out = asar.open(outPath);
      try {
        const txt = Out.text('dist/app.js');
        assert.ok(txt.includes('const labelA = "Settings";'));
        assert.ok(txt.includes('title: "About us"'));
        assert.ok(txt.includes('const extra = 99;'));
      } finally {
        Out.close();
      }
    } finally {
      rmDir(dir);
    }
  }],

  ['patcher reverts invalid JS file and reports missingFiles', () => {
    const dir = makeTempDir('patch-revert-');
    try {
      const origPath = buildAsar(path.join(dir, 'orig.asar'), {
        'dist/good.js': 'const msg = "你好";',
        'dist/bad.js': 'const msg = "再见";',
      });
      const patchPath = path.join(dir, 'bad.patch.json');
      const outPath = path.join(dir, 'out.asar');
      fs.writeFileSync(patchPath, JSON.stringify({
        files: {
          'dist/good.js': { sha: 'wrong', size: 17, hunks: [{ p: 0, a: 'const msg = "', o: '你好', n: 'Hello', b: '";' }] },
          'dist/bad.js': { sha: 'wrong', size: 17, hunks: [{ p: 0, a: 'const msg = "', o: '再见', n: 'Broken"unterminated', b: '";' }] },
          'dist/gone.js': { sha: 'wrong', size: 10, hunks: [] },
        },
      }));

      const r = runTool('patcher.js', [origPath, patchPath, outPath]);
      assert.strictEqual(r.status, 0, r.stderr);
      const rep = JSON.parse(r.stdout);
      assert.deepStrictEqual(rep.missingFiles, ['dist/gone.js']);
      assert.strictEqual(rep.revertedFiles.length, 1);
      assert.ok(rep.revertedFiles[0].startsWith('dist/bad.js ('));

      const Out = asar.open(outPath);
      try {
        assert.strictEqual(Out.text('dist/good.js'), 'const msg = "Hello";');
        assert.strictEqual(Out.text('dist/bad.js'), 'const msg = "再见";');
      } finally {
        Out.close();
      }
    } finally {
      rmDir(dir);
    }
  }],
]);
