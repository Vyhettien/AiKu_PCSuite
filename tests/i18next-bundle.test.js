'use strict';
const fs = require('fs');
const path = require('path');
const { assert, asar, TOOLS, buildAsar, loadAcorn, makeTempDir, rmDir, runSuite, runTool } = require('./helpers');
const { bundleResources } = require(path.join(TOOLS, 'i18next-bundle'));

const SAMPLE_BUNDLE = `
const title$1 = "VClaw";
const desc$1 = \`就绪\`;
const default$1 = { title: title$1, desc: desc$1, nested: { btn: "发送" } };
const enMod = Object.defineProperty({ __proto__: null, default: default$1 }, Symbol.toStringTag, { value: "Module" });
const viDefault = { title: "VClaw", desc: "Ready", nested: { btn: "" } };
const viMod = Object.defineProperty({ __proto__: null, default: viDefault }, Symbol.toStringTag, { value: "Module" });
const resources = {};
const localeModules = Object.assign({
  "../locales/zh_CN/common.json": enMod,
  "../locales/vi_VN/common.json": viMod
});
injectSupportedLanguageCodes(Object.keys(resources));
`;

module.exports = () => runSuite('i18next-bundle.js', [
  ['bundleResources extracts Vite module objects and template literals', () => {
    const acorn = loadAcorn();
    const res = bundleResources(SAMPLE_BUNDLE, acorn);
    assert.deepStrictEqual(res.zh_CN, {
      common: { title: 'VClaw', desc: '就绪', nested: { btn: '发送' } },
    });
    assert.deepStrictEqual(res.vi_VN, {
      common: { title: 'VClaw', desc: 'Ready', nested: { btn: '' } },
    });
  }],

  ['lang.js extract & build fill vi_VN i18next resources from zh_CN through the Chinese-keyed dictionary', () => {
    const dir = makeTempDir('i18n-');
    try {
      const origPath = buildAsar(path.join(dir, 'orig.asar'), { 'dist/assets/index-abc.js': SAMPLE_BUNDLE });
      const enPath = origPath;   // the marked Chinese build (locale data needs no markers)
      const outPath = path.join(dir, 'vi.asar');
      const langDir = path.join(dir, 'vi_VN');
      fs.mkdirSync(langDir, { recursive: true });
      fs.writeFileSync(path.join(langDir, 'language.json'), JSON.stringify({
        name: 'Tiếng Việt',
        locale: 'xx_TEST',   // keeps the real build/catalog-vi_VN.json untouched
        codes: {},
        asars: {
          'VClaw_app.asar': {
            locales: [{
              type: 'i18next-bundle',
              file: 'dist/assets/index-*.js',
              anchor: 'injectSupportedLanguageCodes(Object.keys(resources));',
              from: 'zh_CN',
              to: 'vi_VN',
            }],
          },
        },
      }));

      const ex = runTool('lang.js', ['extract', langDir, 'VClaw_app.asar', enPath]);
      assert.strictEqual(ex.status, 0, ex.stderr);
      const exRep = JSON.parse(ex.stdout);
      // the Chinese values 就绪 and 发送 are keys; 就绪 starts from vivo's vi_VN text "Ready", 发送 is empty in vi_VN
      assert.strictEqual(exRep.keys, 2);
      assert.strictEqual(exRep.untranslated, 1);
      try { fs.unlinkSync(path.join(__dirname, '..', 'build', 'catalog-xx_TEST.json')); } catch (e) { /* not written */ }

      fs.writeFileSync(path.join(langDir, 'strings.json'), JSON.stringify({
        就绪: 'Sẵn sàng',
        发送: 'Gửi',
      }));

      const bd = runTool('lang.js', ['build', langDir, 'VClaw_app.asar', origPath, enPath, outPath]);
      assert.strictEqual(bd.status, 0, bd.stderr);
      const bdRep = JSON.parse(bd.stdout);
      assert.deepStrictEqual(bdRep.revertedFiles, []);
      assert.ok(bdRep.localeValues >= 2);

      const Out = asar.open(outPath);
      try {
        const js = Out.text('dist/assets/index-abc.js');
        assert.ok(js.includes('injectSupportedLanguageCodes(Object.keys(resources));'));
        // Verify runtime evaluation of the injected i18next merge snippet
        const vm = require('vm');
        let captured = null;
        const ctx = {
          resources: { vi_VN: { common: { title: 'VClaw', desc: 'Ready', nested: { btn: '' } } } },
          injectSupportedLanguageCodes: (codes) => { captured = codes; },
        };
        const injectStart = js.indexOf('(x=>{const m=');
        assert.ok(injectStart > 0, 'injected merge block not found');
        vm.runInNewContext(js.slice(injectStart), ctx);
        assert.deepStrictEqual(Array.from(captured), ['vi_VN']);
        assert.strictEqual(ctx.resources.vi_VN.common.title, 'VClaw');
        assert.strictEqual(ctx.resources.vi_VN.common.desc, 'Sẵn sàng');
        assert.strictEqual(ctx.resources.vi_VN.common.nested.btn, 'Gửi');
      } finally {
        Out.close();
      }
    } finally {
      rmDir(dir);
    }
  }],
]);
