'use strict';
const fs = require('fs');
const path = require('path');
const { assert, asar, buildAsar, makeTempDir, rmDir, runSuite } = require('./helpers');

module.exports = () => runSuite('asar.js', [
  ['open, has, read, text, sha work on synthetic archive', () => {
    const dir = makeTempDir('asar-');
    try {
      const p = buildAsar(path.join(dir, 'test.asar'), {
        'dist/hello.txt': 'xin chào',
        'dist/nested/empty.txt': '',
        'raw.bin': Buffer.from([0, 1, 2, 255]),
      });
      const A = asar.open(p);
      try {
        assert.strictEqual(A.has('dist/hello.txt'), true);
        assert.strictEqual(A.has('dist/missing.txt'), false);
        assert.strictEqual(A.text('dist/hello.txt'), 'xin chào');
        assert.strictEqual(A.text('dist/nested/empty.txt'), '');
        assert.deepStrictEqual(A.read('raw.bin'), Buffer.from([0, 1, 2, 255]));
        const meta = A.ent.get('dist/hello.txt');
        assert.strictEqual(meta.integrity.hash, asar.sha(Buffer.from('xin chào', 'utf8')));
        assert.strictEqual(A.ent.get('dist/nested/empty.txt').integrity.blocks.length, 1);
      } finally {
        A.close();
      }
    } finally {
      rmDir(dir);
    }
  }],

  ['integrity splits buffers > 4MB into multiple 4MB SHA256 blocks', () => {
    const buf = Buffer.alloc(4 * 1024 * 1024 + 123, 0x41);
    const info = asar.integrity(buf);
    assert.strictEqual(info.algorithm, 'SHA256');
    assert.strictEqual(info.blockSize, 4 * 1024 * 1024);
    assert.strictEqual(info.blocks.length, 2);
    assert.strictEqual(info.hash, asar.sha(buf));
  }],

  ['write updates modified files, adds new files into existing dir, and reports missing parent dir', () => {
    const dir = makeTempDir('asar-w-');
    try {
      const srcPath = buildAsar(path.join(dir, 'src.asar'), {
        'dist/a.js': 'const a = 1;',
        'dist/b.js': 'const b = 2;',
      });
      const outPath = path.join(dir, 'out.asar');
      const A = asar.open(srcPath);
      try {
        const mods = new Map([['dist/a.js', Buffer.from('const a = 1000;', 'utf8')]]);
        const res = asar.write(A, outPath, mods, {
          'dist/c.js': Buffer.from('const c = 3;', 'utf8'),
          'no_such_dir/d.js': Buffer.from('ignored', 'utf8'),
        });
        assert.deepStrictEqual(res.missing, ['no_such_dir/d.js']);
      } finally {
        A.close();
      }

      const B = asar.open(outPath);
      try {
        assert.strictEqual(B.text('dist/a.js'), 'const a = 1000;');
        assert.strictEqual(B.text('dist/b.js'), 'const b = 2;');
        assert.strictEqual(B.text('dist/c.js'), 'const c = 3;');
        assert.strictEqual(B.has('no_such_dir/d.js'), false);
        for (const [name, meta] of B.ent) {
          assert.strictEqual(asar.sha(B.read(name)), meta.integrity.hash, `integrity mismatch for ${name}`);
        }
      } finally {
        B.close();
      }
    } finally {
      rmDir(dir);
    }
  }],
]);
