'use strict';
// Unit tests for tools/lang.js (Chinese-keyed build + locale fill) and the edit-master / make-lang plumbing.
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const { assert, asar, ROOT, TOOLS, buildAsar, loadAcorn, makeTempDir, rmDir, runSuite, runTool } = require('./helpers');
const lang = require(path.join(TOOLS, 'lang'));
const { checkJs } = require(path.join(TOOLS, 'jscheck'));

const M = '﷐';
const dictTr = d => lang.makeTranslator(d).tr;

function langDir(dir, strings, conf = {}) {
  const d = path.join(dir, 'xx_TEST');
  fs.mkdirSync(d, { recursive: true });
  fs.writeFileSync(path.join(d, 'language.json'), JSON.stringify(Object.assign({ name: 'Test', locale: 'xx_TEST' }, conf)));
  fs.writeFileSync(path.join(d, 'strings.json'), JSON.stringify(strings));
  return d;
}
function build(dir, d, files, markedFiles, name = 'app.asar') {
  const o = path.join(dir, 'orig.asar'), m = path.join(dir, 'marked.asar'), out = path.join(dir, 'out.asar');
  buildAsar(o, files); buildAsar(m, markedFiles);
  const r = runTool('lang.js', ['build', d, name, o, m, out]);
  assert.strictEqual(r.status, 0, r.stderr);
  const rep = JSON.parse(r.stdout);
  const A = asar.open(out); const text = p => { try { return A.text(p); } finally { /* keep open */ } };
  const res = { rep, read: p => text(p), close: () => A.close() };
  return res;
}

module.exports = () => {
  lang._setAcorn(loadAcorn());

  return runSuite('lang.js', [
    ['fillFromZh translates through the dictionary', () => {
      const f = lang.fillFromZh({ a: '保存', b: { c: '取消' } }, { a: 'Lưu lại', b: {} }, dictTr({ 保存: 'Lưu', 取消: 'Hủy' }));
      assert.deepStrictEqual(f.obj, { a: 'Lưu', b: { c: 'Hủy' } });
      assert.strictEqual(f.changed, 2);
      assert.deepStrictEqual(f.missing, []);
    }],

    ['fillFromZh keeps vivo text when the dictionary has none', () => {
      const f = lang.fillFromZh({ a: '保存', b: { c: '取消' } }, { a: 'Lưu lại', b: {} }, dictTr({}));
      assert.deepStrictEqual(f.obj, { a: 'Lưu lại', b: { c: '取消' } });
      assert.deepStrictEqual(f.missing, ['b.c']);
    }],

    ['fillFromZh replaces a still-Chinese target value and keeps non-Chinese zh values', () => {
      const f = lang.fillFromZh({ a: '保存', v: 'vivo', n: 3 }, { a: '保存' }, dictTr({}));
      assert.deepStrictEqual(f.missing, ['a']);
      assert.deepStrictEqual(f.obj, { a: '保存', v: 'vivo', n: 3 });
    }],

    ['keep paths win', () => {
      const f = lang.fillFromZh({ a: '保存' }, { a: 'Lưu lại' }, dictTr({ 保存: 'Lưu' }), new Set(['a']));
      assert.deepStrictEqual(f.obj, { a: 'Lưu lại' });
    }],

    ['build renders marked units only and reports a clean result', () => {
      const dir = makeTempDir('lang-build-');
      try {
        const d = langDir(dir, { 保存: 'Lưu' });
        const b = build(dir, d, { 'a.js': 'x("保存");y("日志")' }, { 'a.js': 'x("' + M + '保存");y("日志")' });
        try {
          assert.strictEqual(b.read('a.js'), 'x("Lưu");y("日志")');
          assert.strictEqual(b.rep.markersLeft, 0);
          assert.deepStrictEqual(b.rep.revertedFiles, []);
          assert.strictEqual(b.rep.untranslated, 0);
        } finally { b.close(); }
      } finally { rmDir(dir); }
    }],

    ['build falls back to the marked file without markers on a render error', () => {
      const dir = makeTempDir('lang-fallback-');
      try {
        const d = langDir(dir, { '删除{$1}项': 'Xóa {$1|zz} mục' });
        const b = build(dir, d, { 'a.js': 'x="删除"+n+"项"' }, { 'a.js': 'x="' + M + '删除"+n+"项"' });
        try {
          assert.strictEqual(b.read('a.js'), 'x="删除"+n+"项"');
          assert.strictEqual(b.rep.revertedFiles.length, 1);
          assert.strictEqual(b.rep.markersLeft, 0);
        } finally { b.close(); }
      } finally { rmDir(dir); }
    }],

    ['keysNotInOriginal catches English keys', () => {
      const dir = makeTempDir('lang-kni-');
      try {
        const d = langDir(dir, { 'en:Agents': 'Tác tử', 'en:Model': 'Mô hình' });
        const b = build(dir, d, { 'a.js': 'x("Model")' }, { 'a.js': 'x("' + M + 'Model");y("' + M + 'Agents")' });
        try { assert.strictEqual(b.rep.keysNotInOriginal, 1); assert.deepStrictEqual(b.rep.keysNotInOriginalSample, ['en:Agents']); } finally { b.close(); }
      } finally { rmDir(dir); }
    }],

    ['webpack locale filled from zh_CN, missing namespace added as a new module', () => {
      const dir = makeTempDir('lang-webpack-');
      try {
        const chunk = (mods, map) => '(window.webpackJsonp=window.webpackJsonp||[]).push([[9],{' + mods + '}]);var m=' + map + ';';
        const zh = chunk('1:function(e){e.exports=JSON.parse(\'{"ok":"确定","x":"取消"}\')},2:function(e){e.exports=JSON.parse(\'{"t":"标题"}\')}', '{"./common.json":1,"./note.json":2}');
        const vi = chunk('5:function(e){e.exports=JSON.parse(\'{"ok":"OK"}\')}', '{"./common.json":5}');
        const files = { 'dist/electron/locales-zh_CN.js': zh, 'dist/electron/locales-vi_VN.js': vi };
        const d = langDir(dir, { 确定: 'Đồng ý', 取消: 'Hủy', 标题: 'Tiêu đề' },
          { asars: { 'app.asar': { locales: [{ type: 'webpack', from: 'dist/electron/locales-zh_CN.js', to: 'dist/electron/locales-vi_VN.js' }] } } });
        const b = build(dir, d, files, files);
        try {
          const out = b.read('dist/electron/locales-vi_VN.js');
          assert.doesNotThrow(() => new vm.Script(out));
          lang._setAcorn(loadAcorn());
          const obj = lang.webpackLocaleObject(out);
          assert.deepStrictEqual(obj, { common: { ok: 'Đồng ý', x: 'Hủy' }, note: { t: 'Tiêu đề' } });
          assert.ok(/99\d{4}:function/.test(out), out);
          assert.strictEqual(b.rep.localeMissing, 0);
        } finally { b.close(); }
      } finally { rmDir(dir); }
    }],

    ['tinymce _in pack built from vivo base + zh_CN_in keys', () => {
      const dir = makeTempDir('lang-tiny-');
      try {
        const files = {
          'static/tinymce/1/langs/zh_CN_in.js': 'tinymce.addI18n(\'zh_CN_in\',{"A":"甲","B":"乙","C":"丙"});',
          'static/tinymce/1/langs/vi_VN.js': 'tinymce.addI18n(\'vi_VN\',{"A":"a"});',
        };
        const d = langDir(dir, { 乙: 'Ất' }, { asars: { 'app.asar': { locales: [{ type: 'tinymce', from: 'static/tinymce/*/langs/zh_CN_in.js', base: 'static/tinymce/*/langs/vi_VN.js', to: 'static/tinymce/*/langs/vi_VN_in.js', code: 'vi_VN_in' }] } } });
        const b = build(dir, d, files, files);
        try {
          const out = b.read('static/tinymce/1/langs/vi_VN_in.js');
          lang._setAcorn(loadAcorn());
          const t = lang.tinymceLang(out);
          assert.strictEqual(t.code, 'vi_VN_in');
          assert.deepStrictEqual(t.obj, { A: 'a', B: 'Ất' });   // C has no translation and no vivo text: left out (TinyMCE shows its key)
        } finally { b.close(); }
      } finally { rmDir(dir); }
    }],

    ['build from a modified original stays valid and marker-free', () => {
      const dir = makeTempDir('lang-fuzzy-');
      try {
        const o = path.join(dir, 'o.asar'), m = path.join(dir, 'm.asar'), o2 = path.join(dir, 'o2.asar'), m2 = path.join(dir, 'm2.asar'), out = path.join(dir, 'out.asar'), p = path.join(dir, 'master.json');
        const pad = 'var padding_for_context_matching_' + 'x'.repeat(80) + ';';
        buildAsar(o, { 'a.js': pad + 'x("保存");y("日志");' + pad });
        buildAsar(m, { 'a.js': pad + 'x("' + M + '保存");y("日志");' + pad });
        assert.strictEqual(runTool('mkpatch.js', [o, m, p]).status, 0);
        buildAsar(o2, { 'a.js': 'var newer=1;' + pad + 'x("保存");z();y("日志");' + pad });
        const ap = runTool('patcher.js', [o2, p, m2]);
        assert.strictEqual(ap.status, 0, ap.stderr);
        const d = langDir(dir, { 保存: 'Lưu' });
        const r = runTool('lang.js', ['build', d, 'app.asar', o2, m2, out]);
        assert.strictEqual(r.status, 0, r.stderr);
        const A = asar.open(out);
        try {
          const t = A.text('a.js');
          assert.strictEqual(checkJs(t, 'a.js'), null);
          assert.ok(!/[﷐﷑﷒]/.test(t), t);
          assert.ok(t.includes('x("Lưu");z();y("日志")'), t);
        } finally { A.close(); }
      } finally { rmDir(dir); }
    }],

    ['extract lists keys, prefills vivo locale text and writes the catalog', () => {
      const dir = makeTempDir('lang-extract-');
      const cat = path.join(ROOT, 'build', 'catalog-xx_TEST.json');
      try {
        const files = { 'a.js': 'x("' + M + '保存")', 'locales/zh_CN/f.json': '{"k":"取消"}', 'locales/xx/f.json': '{"k":"Hủy bỏ"}' };
        const d = langDir(dir, {}, { asars: { 'test.asar': { locales: [{ type: 'json', from: 'locales/zh_CN/f.json', to: 'locales/xx/f.json' }] } } });
        const m = path.join(dir, 'marked.asar'); buildAsar(m, files);
        const r = runTool('lang.js', ['extract', d, 'test.asar', m]);
        assert.strictEqual(r.status, 0, r.stderr);
        const strings = JSON.parse(fs.readFileSync(path.join(d, 'strings.json'), 'utf8'));
        assert.deepStrictEqual(strings, { 保存: '', 取消: 'Hủy bỏ' });
        const catalog = JSON.parse(fs.readFileSync(cat, 'utf8'));
        assert.ok(catalog['保存'].at[0].startsWith('test.asar:a.js'), JSON.stringify(catalog['保存']));
        assert.strictEqual(catalog['取消'].official, 'Hủy bỏ');
      } finally { rmDir(dir); try { fs.unlinkSync(cat); } catch (e) { /* not written */ } }
    }],

    ['edit-master mark (dry run) marks literals and writes nothing', () => {
      const dir = makeTempDir('lang-edit-');
      try {
        buildAsar(path.join(dir, 'app.asar'), { 'dist/electron/a.js': 'x("保存");y("日志")' });
        const edits = path.join(dir, 'edits.json');
        fs.writeFileSync(edits, JSON.stringify([{ file: 'dist/electron/a.js', find: 'y("日志")', mark: ['日志'] }]));
        const before = fs.existsSync(path.join(ROOT, 'patches', 'zh_CN', 'app.patch.json')) ? fs.readFileSync(path.join(ROOT, 'patches', 'zh_CN', 'app.patch.json')) : null;
        const r = runTool('edit-master.js', ['app.asar', edits, '--backup', dir, '--dry-run']);
        assert.strictEqual(r.status, 0, r.stdout + r.stderr);
        assert.ok(r.stdout.includes('edits: 1 applied to 1 file(s)'), r.stdout);
        // the real master does not fit this tiny archive: a dry run warns (a real run would refuse to save)
        assert.ok(r.stderr.includes('WARNING: the master does not apply cleanly'), r.stderr);
        const after = fs.existsSync(path.join(ROOT, 'patches', 'zh_CN', 'app.patch.json')) ? fs.readFileSync(path.join(ROOT, 'patches', 'zh_CN', 'app.patch.json')) : null;
        assert.ok(before === after || (before && after && before.equals(after)), 'dry run changed the master');
        fs.writeFileSync(edits, JSON.stringify([{ file: 'dist/electron/a.js', find: 'y("日志")', replace: 'y("日' + M + '志")' }]));
        const bad = runTool('edit-master.js', ['app.asar', edits, '--backup', dir, '--dry-run']);
        assert.notStrictEqual(bad.status, 0, 'a marker in the middle of a literal must be rejected');
      } finally { rmDir(dir); }
    }],
  ]);
};
