'use strict';
// Unit tests for tools/render.js (marker renderer).
const path = require('path');
const vm = require('vm');
const { assert, TOOLS, loadAcorn, runSuite } = require('./helpers');
const R = require(path.join(TOOLS, 'render'));

module.exports = () => {
  const acorn = loadAcorn();
  const render = (src, strings, extra = {}) => R.renderSource(src, Object.assign({ acorn, strings }, extra));
  const out = (src, strings, extra) => { const r = render(src, strings, extra); assert.deepStrictEqual(r.errors, []); return r.out; };

  return runSuite('render.js', [
    ['single marked literal keeps its quote', () => {
      assert.strictEqual(out('a("﷐收起")', { 收起: 'Thu gọn' }), 'a("Thu gọn")');
      assert.strictEqual(out("a('﷐收起')", { 收起: 'Thu gọn' }), "a('Thu gọn')");
    }],

    ['missing key keeps Chinese and is reported', () => {
      const r = render('x="﷐保存"', {});
      assert.strictEqual(r.out, 'x="保存"');
      assert.ok(r.missing.has('保存'));
    }],

    ['edge spaces of the original are re-applied', () => {
      assert.strictEqual(out('x=" ﷐保存 "'.replace(' ﷐', '﷐ '), { 保存: 'Lưu' }), 'x=" Lưu "');
    }],

    ['template sentence reorders', () => {
      const src = 'x=`﷐当前已存在此${i}，是否用正在${o}的${i}替换它？`';
      const r = out(src, { '当前已存在此{$1}，是否用正在{$2}的{$1}替换它？': '{$1} này đã tồn tại. Thay bằng {$1} đang {$2}?' });
      assert.strictEqual(r, 'x=`${i} này đã tồn tại. Thay bằng ${i} đang ${o}?`');
    }],

    ['plus chain keeps plus shape', () => {
      assert.strictEqual(out('x="﷐删除"+n+"项"', { '删除{$1}项': '{$1} items deleted' }), 'x=n+" items deleted"');
      assert.strictEqual(out('x="﷐删除"+n+m', { '删除{$1}{$2}': '{$1}{$2} deleted' }), 'x=""+n+m+" deleted"');
    }],

    ['sentence glued to a minified keyword keeps a space (return"..." -> return e+"...")', () => {
      const src = 'function f(e,x){return"﷐显示"+e+"﷐条更多日程"}';
      const r = out(src, { '显示{$1}条更多日程': '{$1} more events' });
      assert.strictEqual(r, 'function f(e,x){return e+" more events"}');
      assert.strictEqual(new vm.Script(r + ';f(3)').runInNewContext(), '3 more events');
      // and at the end: a value ending in an operand before a glued keyword ("..."in o)
      assert.strictEqual(out('x=("﷐共"+n+"﷐项")in o', { '共{$1}项': 'total {$1}' }), 'x=("total "+n)in o');
      assert.strictEqual(out('x="﷐共"+n+"﷐项"in o', { '共{$1}项': 'total {$1}' }), 'x="total "+n in o');
    }],

    ['concat chain', () => {
      assert.strictEqual(out('x="﷐插入表格数量不能超过".concat(n,"个")', { '插入表格数量不能超过{$1}个': 'You can insert up to {$1} tables' }),
        'x="You can insert up to ".concat(n," tables")');
    }],

    ['leading numeric run is one operand', () => {
      const s = out('x=a+1+"﷐项"', { '{$1}项': '{$1} mục' });
      assert.strictEqual(s, 'x=(a+1)+" mục"');
      assert.strictEqual(vm.runInNewContext(s + ';x', { a: 2 }), '3 mục');
    }],

    ['ternary split', () => {
      assert.strictEqual(out('x=("before"===t?"﷐明":"﷐昨")+"天"', { 明天: 'Tomorrow', 昨天: 'Yesterday' }),
        'x=("before"===t?"Tomorrow":"Yesterday")');
    }],

    ['IIFE keeps evaluation order and count', () => {
      const s = out('x=`﷐${f()}和${g()}`', { '{$1}和{$2}': '{$2} and {$1}' });
      const log = [];
      const ctx = { f: () => { log.push('f'); return 'F'; }, g: () => { log.push('g'); return 'G'; } };
      assert.strictEqual(vm.runInNewContext(s + ';x', ctx), 'G and F');
      assert.deepStrictEqual(log, ['f', 'g']);
    }],

    ['tag and filters', () => {
      assert.strictEqual(out('x="﷐日﷑weekday.min"', { '日@@weekday.min': 'CN' }), 'x="CN"');
      const s = out('x=`﷐${n}个文件`', { '{$1}个文件': '{$1|-1} files' });
      assert.strictEqual(vm.runInNewContext(s + ';x', { n: 5 }), '4 files');
      const c = out('x="﷐删除"+w', { '删除{$1}': '{$1|cap} deleted' });
      assert.strictEqual(vm.runInNewContext(c + ';x', { w: 'photo' }), 'Photo deleted');
    }],

    ['codes, formats and en keys', () => {
      assert.strictEqual(out('x="﷐zh_CN"', {}, { codes: { zh_CN: 'vi_VN' } }), 'x="vi_VN"');
      assert.strictEqual(out('x="﷐YYYY/MM/DD﷑fmt"', { 'YYYY/MM/DD@@fmt': 'D/M/YYYY' }), 'x="D/M/YYYY"');
      assert.strictEqual(out('x="﷐@dateFieldOrder"', {}, { formats: { dateFieldOrder: 'dmy' } }), 'x="dmy"');
      assert.strictEqual(out('x="﷐Agents"', { 'en:Agents': 'Tác tử' }), 'x="Tác tử"');
      assert.strictEqual(out('x="﷐zh_CN"', {}, { codes: {} }), 'x="zh_CN"');
    }],

    ['JSON payload leaves', () => {
      const s = out("x=JSON.parse('{\"a\":\"﷐推荐\",\"b\":\"x\"}')", { 推荐: 'Đề xuất' });
      assert.strictEqual(s, "x=JSON.parse('{\"a\":\"Đề xuất\",\"b\":\"x\"}')");
    }],

    ['escaped template bug cannot happen', () => {
      assert.strictEqual(out('x=`﷐此${this.text}已被加密`', { '此{$1}已被加密': 'This {$1} has been encrypted' }),
        'x=`This ${this.text} has been encrypted`');
    }],

    ['nested unit inside a template expression is rendered', () => {
      const s = out('x=`﷐共${n}个，${"﷐来自录音机"}`', { '共{$1}个，{$2}': '{$1} items, {$2}', 来自录音机: 'from Recorder' });
      assert.strictEqual(s, 'x=`${n} items, ${"from Recorder"}`');
    }],

    ['module source', () => {
      assert.strictEqual(out('import x from "y";export const a="﷐保存";', { 保存: 'Lưu' }), 'import x from "y";export const a="Lưu";');
    }],

    ['quotes and backslashes are encoded', () => {
      assert.strictEqual(out('x="﷐说明"', { 说明: 'Say "hi" \\ bye' }), 'x="Say \\"hi\\" \\\\ bye"');
      assert.strictEqual(out('x=`﷐说明${a}`', { '说明{$1}': '`${x}` {$1}' }), 'x=`\\`\\${x}\\` ${a}`');
    }],

    ['unknown placeholder is an error, not silent output', () => {
      const r = render('x="﷐删除"+n', { '删除{$1}': 'Xóa {$2}' });
      assert.ok(r.errors.length > 0);
    }],

    ['parenthesised operands in a leading run keep balanced parentheses', () => {
      const M = '﷐', d = { '{$1}项': '{$1} items' };
      const cases = [
        ['x=(a+b)+c+"' + M + '项"', { a: 1, b: 2, c: 3 }, '6 items'],
        ['x=1+(a?2:3)+"' + M + '项"', { a: true }, '3 items'],
        ['x=(a?1:2)+3+"' + M + '项"', { a: true }, '4 items'],
      ];
      for (const [src, ctx, want] of cases) assert.strictEqual(vm.runInNewContext(out(src, d) + ';x', ctx), want, src);
    }],

    ['reordered sequence-expression operand stays one IIFE argument', () => {
      const s = out('x=`﷐${(a(),b())}和${c()}`', { '{$1}和{$2}': '{$2} and {$1}' });
      assert.strictEqual(vm.runInNewContext(s + ';x', { a: () => 'A', b: () => 'B', c: () => 'C' }), 'C and B');
    }],

    ['{$0} in a translation is reported, not a crash', () => {
      const r = render('x="﷐删除"+n', { '删除{$1}': 'Delete {$0}' });
      assert.ok(r.errors.some(e => e.includes('{$0}')));
    }],

    ['collectUnits lists every key', () => {
      const keys = R.collectUnits('a("﷐保存");b=`﷐删除${n}项`;c=("x"===t?"﷐明":"﷐昨")+"天";d="﷐zh_CN"', { acorn }).map(u => u.key + ':' + u.kind);
      assert.deepStrictEqual(keys, ['保存:str', '删除{$1}项:str', '明天:str', '昨天:str', 'zh_CN:code']);
    }],

    ['checkPlaceholders', () => {
      assert.strictEqual(R.checkPlaceholders('删除{$1}项', 'Xóa mục'), null);   // a language may drop a placeholder
      assert.ok(R.checkPlaceholders('删除{$1}项', 'Xóa {$2} mục'));            // never invent one
      assert.strictEqual(R.checkPlaceholders('{0}个', '{0} mục'), null);
      assert.strictEqual(R.checkPlaceholders('a{$1}b{$2}', '{$2}{$1}{$1}'), null);
      assert.ok(R.checkPlaceholders('<b>{0}</b>', '{0}'));
      assert.strictEqual(R.checkPlaceholders('删除{$1}项', '{$1|-1} mục'), null);
      assert.ok(R.checkPlaceholders('删除{$1}项', '{$1|zz} mục'));
    }],

    ['renderHtml', () => {
      assert.strictEqual(R.renderHtml('<span>﷐设置</span>', { strings: { 设置: 'Cài đặt' } }).out, '<span>Cài đặt</span>');
      assert.strictEqual(R.renderHtml('<b>﷐甲乙</b>', { strings: { 甲乙: 'A & B' } }).out, '<b>A &amp; B</b>');
    }],
  ]);
};
