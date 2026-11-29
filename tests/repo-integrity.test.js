'use strict';
const fs = require('fs');
const path = require('path');
const { assert, ROOT, TOOLS, loadAcorn, runSuite } = require('./helpers');
const jscheck = require(path.join(TOOLS, 'jscheck'));
const lang = require(path.join(TOOLS, 'lang'));
const archives = require(path.join(TOOLS, 'archives'));

module.exports = () => {
  jscheck.setAcorn(loadAcorn());

  return runSuite('Repository integrity', [
    ['Translate-PCSuite.ps1 is UTF-8 with a BOM (Windows PowerShell 5.1 reads BOM-less files as ANSI)', () => {
      const buf = fs.readFileSync(path.join(ROOT, 'Translate-PCSuite.ps1'));
      assert.ok(buf[0] === 0xEF && buf[1] === 0xBB && buf[2] === 0xBF, 'Translate-PCSuite.ps1 has no UTF-8 BOM');
      assert.ok(!buf.toString('utf8').includes('\uFFFD'), 'Translate-PCSuite.ps1 is not valid UTF-8');
    }],

    ['Translate-PCSuite.cmd and script/*.cmd are UTF-8 without a BOM, CRLF, and ASCII until chcp 65001', () => {
      const files = [path.join(ROOT, 'Translate-PCSuite.cmd')].concat(
        fs.readdirSync(path.join(ROOT, 'script')).filter(f => f.endsWith('.cmd')).map(f => path.join(ROOT, 'script', f)));
      assert.ok(files.length >= 4, files.join(', '));
      for (const file of files) {
        const buf = fs.readFileSync(file), text = buf.toString('utf8'), name = path.relative(ROOT, file);
        assert.ok(!(buf[0] === 0xEF && buf[1] === 0xBB), name + ' starts with a BOM (cmd would misread the first line)');
        assert.ok(!text.includes('\uFFFD'), name + ' is not valid UTF-8');
        assert.ok(!/[^\r]\n/.test(text), name + ' has LF-only line endings');
        // cmd decodes lines with the console code page: non-ASCII text is only safe after "chcp 65001"
        const firstNonAscii = text.search(/[^\x00-\x7F]/), chcp = text.search(/^chcp 65001\b/m);
        if (firstNonAscii >= 0) assert.ok(chcp >= 0 && chcp < firstNonAscii, name + ' has non-ASCII text before chcp 65001');
      }
    }],

    ['the main scripts are in the project root, every other script in script/', () => {
      const root = fs.readdirSync(ROOT).filter(f => /\.(ps1|cmd)$/i.test(f)).sort();
      assert.deepStrictEqual(root, ['Translate-PCSuite.cmd', 'Translate-PCSuite.ps1']);
      assert.ok(!fs.readdirSync(path.join(ROOT, 'script')).some(f => /^Translate-PCSuite\./i.test(f)), 'old copy left in script/');
    }],

    ['all tools/*.js pass jscheck syntax check', () => {
      const files = fs.readdirSync(TOOLS).filter(f => f.endsWith('.js'));
      assert.ok(files.length > 0);
      for (const f of files) {
        const src = fs.readFileSync(path.join(TOOLS, f), 'utf8');
        const err = jscheck.checkJs(src, f);
        assert.strictEqual(err, null, `Syntax error in tools/${f}: ${err}`);
      }
    }],

    ['all JSON files in patches/ and translations/ are valid JSON', () => {
      for (const base of ['patches', 'translations']) {
        const dir = path.join(ROOT, base);
        for (const locale of fs.readdirSync(dir)) {
          const ldir = path.join(dir, locale);
          if (!fs.statSync(ldir).isDirectory()) continue;
          for (const f of fs.readdirSync(ldir).filter(x => x.endsWith('.json'))) {
            const p = path.join(ldir, f);
            const raw = fs.readFileSync(p, 'utf8');
            assert.doesNotThrow(() => JSON.parse(raw), `Invalid JSON: ${base}/${locale}/${f}`);
          }
        }
      }
    }],

    ['patches/<locale>/language.json matches translations/<locale>/language.json', () => {
      const transDir = path.join(ROOT, 'translations');
      for (const locale of fs.readdirSync(transDir)) {
        const a = path.join(transDir, locale, 'language.json');
        if (!fs.existsSync(a)) continue;   // reference-only dictionary (zh_CN): never built

        const b = path.join(ROOT, 'patches', locale, 'language.json');
        assert.ok(fs.existsSync(b), `Missing patches/${locale}/language.json`);
        assert.deepStrictEqual(
          JSON.parse(fs.readFileSync(a, 'utf8')),
          JSON.parse(fs.readFileSync(b, 'utf8')),
          `language.json mismatch for ${locale}`
        );
      }
    }],

    ['translations/*/strings.json has 0 placeholder mismatches', () => {
      const transDir = path.join(ROOT, 'translations');
      for (const locale of fs.readdirSync(transDir)) {
        const sfile = path.join(transDir, locale, 'strings.json');
        if (!fs.existsSync(sfile) || !fs.existsSync(path.join(transDir, locale, 'language.json'))) continue;
        const dict = JSON.parse(fs.readFileSync(sfile, 'utf8'));
        const bad = lang.placeholderCheck(dict);
        assert.deepStrictEqual(bad, [], `Placeholder mismatches in ${locale}: ${bad.slice(0, 10).join(', ')}`);
      }
    }],

    ['dictionaries are keyed by the original text (Chinese, or en:/format keys), never by English', () => {
      const transDir = path.join(ROOT, 'translations');
      const CJK = /[　-〿㐀-鿿豈-﫿＀-￯]/;
      for (const locale of fs.readdirSync(transDir)) {
        const sfile = path.join(transDir, locale, 'strings.json');
        if (!fs.existsSync(path.join(transDir, locale, 'language.json')) || !fs.existsSync(sfile)) continue;
        const bad = Object.keys(JSON.parse(fs.readFileSync(sfile, 'utf8'))).filter(k =>
          !CJK.test(k) && !k.startsWith('en:') && !/@@(fmt|date)$/.test(k));
        assert.deepStrictEqual(bad.slice(0, 10), [], `${locale}/strings.json has ${bad.length} key(s) that are not original text`);
      }
    }],

    ['the Chinese master is never installable and installable patches carry no markers', () => {
      assert.ok(fs.existsSync(path.join(ROOT, 'patches', 'zh_CN', 'app.patch.json')), 'missing the Chinese master patches/zh_CN');
      assert.ok(!fs.existsSync(path.join(ROOT, 'patches', 'zh_CN', 'language.json')), 'patches/zh_CN must not have language.json');
      assert.ok(!fs.existsSync(path.join(ROOT, 'translations', 'zh_CN', 'language.json')), 'translations/zh_CN must not have language.json');
      for (const locale of fs.readdirSync(path.join(ROOT, 'patches'))) {
        if (locale === 'zh_CN' || !fs.existsSync(path.join(ROOT, 'patches', locale, 'language.json'))) continue;
        for (const f of fs.readdirSync(path.join(ROOT, 'patches', locale)).filter(x => x.endsWith('.patch.json'))) {
          const raw = fs.readFileSync(path.join(ROOT, 'patches', locale, f), 'utf8');
          assert.ok(!/[﷐﷑﷒]|\\ufdd[012]/i.test(raw), `marker character in patches/${locale}/${f}`);
        }
      }
    }],

    ['translations/zh_CN/strings.json (overview) is current: Chinese keys x every language', () => {
      const transDir = path.join(ROOT, 'translations');
      const zhFile = path.join(transDir, 'zh_CN', 'strings.json');
      assert.ok(fs.existsSync(zhFile), 'missing translations/zh_CN/strings.json - run tools/make-zh.js');
      const zh = JSON.parse(fs.readFileSync(zhFile, 'utf8'));
      const locales = fs.readdirSync(transDir).filter(d => fs.existsSync(path.join(transDir, d, 'language.json'))).sort();
      const dicts = Object.fromEntries(locales.map(l => [l, JSON.parse(fs.readFileSync(path.join(transDir, l, 'strings.json'), 'utf8'))]));
      assert.ok(Object.keys(zh).length > 1000, 'zh_CN/strings.json looks empty');
      for (const [cn, row] of Object.entries(zh)) {
        assert.deepStrictEqual(Object.keys(row), locales, `zh_CN columns for ${cn}`);
        assert.ok(locales.some(l => cn in dicts[l]), `zh_CN/strings.json is out of date ("${cn}") - run tools/make-zh.js`);
        for (const l of locales) assert.strictEqual(row[l], typeof dicts[l][cn] === 'string' ? dicts[l][cn] : '', `zh_CN/strings.json is out of date (${l} "${cn}") - run tools/make-zh.js`);
      }
    }],

    ['every archive in tools/archives.js has patch files for every locale in patches/', () => {
      const patchesDir = path.join(ROOT, 'patches');
      for (const locale of fs.readdirSync(patchesDir)) {
        for (const [name, meta] of Object.entries(archives)) {
          const p = path.join(patchesDir, locale, meta.patch + '.patch.json');
          assert.ok(fs.existsSync(p), `Missing patch for ${name} in patches/${locale}/`);
        }
      }
    }],

    ['.gitignore ignores vivo binaries (/backup/, *.asar, *.exe), build/, and /build-tests/', () => {
      const gi = fs.readFileSync(path.join(ROOT, '.gitignore'), 'utf8');
      const rules = gi.split(/\r?\n/).map(l => l.trim()).filter(l => l && !l.startsWith('#'));
      assert.deepStrictEqual(rules, ['/backup/', 'build/', '*.asar', '*.exe', '/build-tests/'], `.gitignore rules: ${rules.join(', ')}`);
    }],
  ]);
};
