// Marker renderer: turns a "marked Chinese" JavaScript/HTML source into one target language.
//
// The Chinese master (patches/zh_CN) keeps vivo's original text and puts an invisible marker on every literal that is
// UI text (AGENTS.md, "Marker grammar"):
//   MARK (U+FDD0) at the start of a string literal / of a template literal's first quasi  -> UI unit
//   ATOM (U+FDD2) instead of MARK                                                        -> this literal alone
//   TAG  (U+FDD1)<tag> at the end of a literal                                           -> key "<text>@@<tag>"
// A marked string literal that is an operand of a sentence root (a + chain, a "...".concat() chain) makes the whole
// sentence one unit; a marked template literal is one unit. Sentence keys use {$1}..{$n} for the non-text operands
// (numbered by distinct source text, first appearance first), so every language can use its own word order.
// Non-Chinese marked literals: language codes (looked up in `codes`), "@name" format slots (`formats`), "...@@fmt"
// date patterns (dictionary), anything else is text that is English in vivo's own build (key "en:<text>").
'use strict';

const MARK = '﷐', TAG = '﷑', ATOM = '﷒';
const CJK = /[　-〿㐀-鿿豈-﫿＀-￯]/;   // ideographs + CJK punctuation (。，、（）：)
const CODE_RE = /^(?:[a-z]{2,3}(?:[-_][A-Za-z]{2,4})?(?:_in)?|v[a-z]{2}(?:_r[A-Z]{2})?)$/;
const PH = /\{\$(\d+)(?:\|([\w+-]+))?\}/g;
const PARSE = { ecmaVersion: 'latest', allowHashBang: true, allowReturnOutsideFunction: true, allowAwaitOutsideFunction: true };
const SAFE_OPERAND = new Set(['Identifier', 'Literal', 'TemplateLiteral', 'MemberExpression', 'CallExpression', 'ThisExpression']);
const FILTERS = {
  lower: s => 'String(' + s + ').toLowerCase()',
  upper: s => 'String(' + s + ').toUpperCase()',
  cap: s => '(x=>x.charAt(0).toUpperCase()+x.slice(1))(String(' + s + '))',
  '-1': s => '(' + s + '-1)',
  '+1': s => '(Number(' + s + ')+1)',
};

const splitWs = s => { const m = /^(\s*)([\s\S]*?)(\s*)$/.exec(s); return [m[1], m[2], m[3]]; };
const stripMarkers = s => s.replace(/﷑[\w.\-]*/g, '').replace(/[﷐﷒]/g, '');

// JS string / template body encoding (same rules as the old lang.js encode()).
function encode(value, kind, quote) {
  let r = '';
  for (const c of value) {
    if (c === '\\') r += '\\\\';
    else if (c === '\n') r += '\\n';
    else if (c === '\r') r += '\\r';
    else if (c === ' ' || c === ' ') r += '\\u' + c.charCodeAt(0).toString(16);
    else if (kind === 'str' && c === quote) r += '\\' + c;
    else if (kind === 'tpl' && c === '`') r += '\\`';
    else r += c;
  }
  if (kind === 'tpl') r = r.replace(/\$\{/g, '\\${');
  return kind === 'str' ? quote + r + quote : r;
}

function parse(src, acorn, module) {
  const mod = () => acorn.parse(src, Object.assign({}, PARSE, { sourceType: 'module', allowImportExportEverywhere: true }));
  if (module === true) return mod();
  try { return acorn.parse(src, Object.assign({}, PARSE, { sourceType: 'script' })); } catch (e) { return mod(); }
}

// Visit every node with its ancestor stack; cb returns nothing.
function walk(root, cb) {
  const stack = [];
  (function go(n) {
    cb(n, stack);
    stack.push(n);
    for (const k in n) {
      if (k === 'type' || k === 'start' || k === 'end' || k === 'loc' || k === 'range') continue;
      const v = n[k];
      if (Array.isArray(v)) { for (const x of v) if (x && typeof x.type === 'string') go(x); }
      else if (v && typeof v.type === 'string') go(v);
    }
    stack.pop();
  })(root);
}

const isStr = n => n && n.type === 'Literal' && typeof n.value === 'string';
const isPiece = n => isStr(n) || (n && n.type === 'TemplateLiteral' && n.expressions.length === 0);
const pieceValue = n => n.type === 'Literal' ? n.value : n.quasis[0].value.cooked;
const startsMarked = v => typeof v === 'string' && (v[0] === MARK || v[0] === ATOM);

// "<MARK>text<TAG>tag" -> { text, tag }
function splitMarked(v) {
  let body = v[0] === MARK || v[0] === ATOM ? v.slice(1) : v;
  const t = body.indexOf(TAG);
  return t < 0 ? { text: body, tag: '' } : { text: body.slice(0, t), tag: body.slice(t + 1) };
}
function hasSideEffects(node) {
  let found = false;
  walk(node, n => { if (/^(CallExpression|NewExpression|AssignmentExpression|UpdateExpression|AwaitExpression|YieldExpression|TaggedTemplateExpression)$/.test(n.type)) found = true; });
  return found;
}
function hasAwaitOrYield(node) {
  let found = false;
  walk(node, n => { if (n.type === 'AwaitExpression' || n.type === 'YieldExpression') found = true; });
  return found;
}

// Key of a single marked literal: { key, kind, text, tag }
function literalKey(v) {
  const { text, tag } = splitMarked(v);
  const core = splitWs(text)[1];                    // keys are trimmed; edge spaces are re-applied when rendering
  if (!CJK.test(core)) {
    if (CODE_RE.test(core) && !tag) return { key: core, kind: 'code', text, tag };
    if (core[0] === '@' && /^@[\w.]+$/.test(core)) return { key: core.slice(1), kind: 'slot', text, tag };
    if (tag === 'fmt') return { key: core + '@@fmt', kind: 'fmt', text, tag };
    return { key: 'en:' + core + (tag ? '@@' + tag : ''), kind: 'en', text, tag };
  }
  return { key: tag ? core + '@@' + tag : core, kind: 'str', text, tag };
}

// ---------- unit discovery ----------
// Returns sorted, de-duplicated units: {kind:'lit'|'json'|'sentence', s, e, node, ...}
function findUnits(src, ast) {
  const units = new Map();
  const add = u => { const id = u.s + ':' + u.e; if (!units.has(id)) units.set(id, u); };
  walk(ast, (n, stack) => {
    if (isStr(n)) {
      const v = n.value;
      if (startsMarked(v)) add(rootOfLiteral(n, stack));
      else if (v.includes(MARK) && /^[\[{]/.test(v)) add({ kind: 'json', s: n.start, e: n.end, node: n });
    } else if (n.type === 'TemplateLiteral' && startsMarked(n.quasis[0].value.cooked)) {
      add(templateSentence(n));
    }
  });
  return [...units.values()].sort((a, b) => a.s - b.s || b.e - a.e);
}

function rootOfLiteral(node, stack) {
  const single = { kind: 'lit', s: node.start, e: node.end, node };
  if (node.value[0] === ATOM) return single;
  const lk = literalKey(node.value);
  if (lk.kind === 'code' || lk.kind === 'slot' || lk.kind === 'fmt') return single;
  let i = stack.length - 1, child = node, p = stack[i];
  // a Chinese ternary inside a sentence: ("a"===t?"明":"昨")+"天"
  if (p && p.type === 'ConditionalExpression' && p.test !== child && isStr(p.consequent) && isStr(p.alternate)) { child = p; p = stack[--i]; }
  if (p && p.type === 'BinaryExpression' && p.operator === '+') {
    let root = p;
    while (i - 1 >= 0) {
      const gp = stack[i - 1];
      if (gp.type === 'BinaryExpression' && gp.operator === '+' && gp.left === root) { root = gp; i--; } else break;
    }
    return plusSentence(root) || single;
  }
  if (p && (p.type === 'CallExpression' || p.type === 'MemberExpression')) {
    const s = concatSentence(child, stack, i);
    if (s) return s;
  }
  return single;
}

// operand / piece items of a sentence
function itemOf(n) {
  if (isPiece(n)) return { t: 'str', node: n, value: pieceValue(n) };
  if (n.type === 'ConditionalExpression' && isStr(n.consequent) && isStr(n.alternate) &&
      (startsMarked(n.consequent.value) || startsMarked(n.alternate.value))) {
    return { t: 'var', node: n, test: n.test, a: n.consequent.value, b: n.alternate.value };
  }
  return { t: 'op', s: n.start, e: n.end, node: n };
}

function plusSentence(root) {
  // flatten the left spine of the + chain (a+b+c parses as ((a+b)+c)); a + child on the right was parenthesised in the
  // source and stays one operand
  const rights = [], spine = [];
  let n = root;
  while (n.type === 'BinaryExpression' && n.operator === '+') { spine.push(n); rights.push(n.right); n = n.left; }
  const ops = [n, ...rights.reverse()];
  spine.reverse();                               // spine[k] is the + node that spans ops[0..k+1]
  const items = ops.map(itemOf);
  const f = items.findIndex(x => x.t !== 'op');
  if (f < 0) return null;
  if (f > 1) {                                   // leading non-text run: a+1+"项" -> one operand (a+1)
    // take the range of the + node that spans the run, not ops[0].start..ops[f-1].end: acorn leaves the parentheses
    // of a parenthesised operand outside the operand's own range, so (a?1:2)+3 would be cut to a?1:2)+3
    const g = { t: 'op', s: spine[f - 2].start, e: spine[f - 2].end, node: null, group: true };
    items.splice(0, f, g);
  }
  if (!items.some(x => (x.t === 'str' && startsMarked(x.value)) || x.t === 'var')) return null;
  const q = items.find(x => x.t === 'str' && x.node.type === 'Literal');
  return { kind: 'sentence', shape: 'plus', s: root.start, e: root.end, node: root, items, quote: q ? q.node.raw[0] : '"' };
}

function concatSentence(child, stack, i) {
  // find the outermost "<piece>".concat(...).concat(...) call that contains `child` as base or argument
  let call = null;
  for (let k = i; k >= 0; k--) {
    const n = stack[k];
    if (n.type === 'CallExpression' && n.callee.type === 'MemberExpression' && !n.callee.computed && n.callee.property.name === 'concat') { call = n; break; }
    if (n.type !== 'MemberExpression') return null;
  }
  if (!call) return null;
  let root = call;
  for (let k = stack.indexOf(call) - 1; k >= 1; k -= 2) {
    const m = stack[k], c = stack[k - 1];
    if (m.type === 'MemberExpression' && m.object === root && !m.computed && m.property.name === 'concat' && c.type === 'CallExpression' && c.callee === m) root = c; else break;
  }
  const calls = [];
  let base = root;
  while (base.type === 'CallExpression' && base.callee.type === 'MemberExpression' && !base.callee.computed && base.callee.property.name === 'concat') { calls.unshift(base); base = base.callee.object; }
  if (!isPiece(base)) return null;
  const items = [itemOf(base)];
  for (const c of calls) for (const a of c.arguments) items.push(a.type === 'SpreadElement' ? { t: 'op', s: a.start, e: a.end, node: a, spread: true } : itemOf(a));
  if (items.some(x => x.spread)) return null;
  if (!items.some(x => (x.t === 'str' && startsMarked(x.value)) || x.t === 'var')) return null;
  return { kind: 'sentence', shape: 'concat', s: root.start, e: root.end, node: root, items, quote: base.type === 'Literal' ? base.raw[0] : '"' };
}

function templateSentence(n) {
  const items = [];
  n.quasis.forEach((q, k) => {
    items.push({ t: 'str', value: q.value.cooked, quasi: true, s: q.start, e: q.end });
    if (k < n.expressions.length) items.push(itemOf(n.expressions[k]));
  });
  // a template expression that is a plain marked literal stays a nested unit (operand), not a piece
  for (const x of items) if (x.t === 'str' && !x.quasi && x.node && x.node.type === 'Literal') { x.t = 'op'; x.s = x.node.start; x.e = x.node.end; }
  return { kind: 'sentence', shape: 'tpl', s: n.start, e: n.end, node: n, items, quote: '`' };
}

// Sentence -> variants [{key, text, tag, ops:[{s,e,src,node,group}], seq:[op index per placeholder], tests:[{node,branch}]}]
function sentenceVariants(src, u) {
  const opsIdx = new Map(), ops = [];
  const vars = u.items.filter(x => x.t === 'var');
  const split = vars.length <= 2;
  const variants = [];
  const combos = split ? 1 << vars.length : 1;
  for (let c = 0; c < combos; c++) {
    let text = '', tag = '';
    const seq = [], tests = [], parts = [];
    let vi = 0;
    for (const x of u.items) {
      if (x.t === 'str') {
        const m = splitMarked(x.value); text += m.text; if (m.tag && !tag) tag = m.tag;
        parts.push({ t: 'str', s: x.quasi ? x.s : x.node.start, e: x.quasi ? x.e : x.node.end, value: m.text });
        continue;
      }
      if (x.t === 'var' && split) {
        const branch = (c >> vi) & 1; vi++;
        const bn = branch ? x.node.alternate : x.node.consequent;
        const m = splitMarked(branch ? x.b : x.a); text += m.text; if (m.tag && !tag) tag = m.tag;
        parts.push({ t: 'str', s: bn.start, e: bn.end, value: m.text });
        tests.push({ node: x.test, branch });
        continue;
      }
      const s = x.t === 'var' ? x.node.start : x.s, e = x.t === 'var' ? x.node.end : x.e;
      const key = src.slice(s, e);
      if (!opsIdx.has(key)) { opsIdx.set(key, ops.length); ops.push({ s, e, src: key, node: x.node, group: !!x.group }); }
      const k = opsIdx.get(key);
      seq.push(k);
      text += '{$' + (k + 1) + '}';
      parts.push({ t: 'ph', n: k + 1 });
    }
    variants.push({ text, tag, seq, tests, parts });
  }
  for (const v of variants) {
    const [, core] = splitWs(v.text);
    v.core = core;
    v.key = (CJK.test(core) || v.tag === 'fmt' || v.tag === 'date' ? '' : 'en:') + core + (v.tag ? '@@' + v.tag : '');
  }
  return { variants, ops, split: split && vars.length > 0 };
}

// ---------- rendering ----------
function renderSource(src, opts) {
  const { acorn } = opts;
  const strings = opts.strings || {}, codes = opts.codes || {}, formats = opts.formats || {};
  const ast = parse(src, acorn, opts.module);
  const units = findUnits(src, ast);
  const used = new Set(), missing = new Set(), errors = [];
  let count = 0;

  const lookup = (key, kind) => {
    let v;
    if (kind === 'code') v = codes[key];
    else if (kind === 'slot') v = formats[key];
    else v = strings[key];
    // `used` lists dictionary keys only: code and slot names come from language.json and are master additions
    // (an @slot literal is not in the original), so they must not reach the keysNotInOriginal check
    if (typeof v === 'string' && v !== '') { if (kind !== 'code' && kind !== 'slot') used.add(key); return v; }
    if (kind !== 'code') missing.add(key);
    return null;
  };
  // re-apply the edge whitespace of the original text, unless the translation brings its own
  const edges = (orig, t) => { const [l, , r] = splitWs(orig), [tl, tc, tr] = splitWs(t); return tc ? (tl || l) + tc + (tr || r) : l + r; };

  function emit(s, e) {
    let out = '', pos = s;
    let lo = 0, hi = units.length;
    while (lo < hi) { const m = (lo + hi) >> 1; if (units[m].s < s) lo = m + 1; else hi = m; }
    for (let k = lo; k < units.length && units[k].s < e; k++) {
      const u = units[k];
      if (u.s < pos || u.e > e) continue;          // nested in a unit already emitted / outside the range
      out += src.slice(pos, u.s) + unit(u);
      pos = u.e;
    }
    return out + src.slice(pos, e);
  }

  function unit(u) {
    count++;
    if (u.kind === 'lit') {
      const lk = literalKey(u.node.value), q = u.node.raw[0];
      const t = lookup(lk.key, lk.kind);
      if (t === null) return stripMarkers(u.node.raw);        // untranslated: the original bytes
      return encode(lk.kind === 'code' || lk.kind === 'slot' ? t : edges(lk.text, t), 'str', q);
    }
    if (u.kind === 'json') {
      let o;
      try { o = JSON.parse(u.node.value); } catch (e) { errors.push('marker inside a non-JSON string at ' + u.s); return u.node.raw; }
      const fix = x => {
        if (typeof x === 'string') {
          if (!startsMarked(x)) return x;
          const lk = literalKey(x), t = lookup(lk.key, lk.kind);
          return t === null ? lk.text : edges(lk.text, t);
        }
        if (Array.isArray(x)) return x.map(fix);
        if (x && typeof x === 'object') { for (const k in x) x[k] = fix(x[k]); }
        return x;
      };
      return encode(JSON.stringify(fix(o)), 'str', u.node.raw[0]);
    }
    return sentence(u);
  }

  function sentence(u) {
    const { variants, ops, split } = sentenceVariants(src, u);
    const vals = variants.map(v => {
      const t = lookup(v.key, 'str');
      return t === null ? { value: v.text, missing: true } : { value: edges(v.text, t), missing: false };
    });
    // all variants missing and nothing nested: keep the original bytes (markers stripped)
    if (vals.every(x => x.missing) && !units.some(n => n !== u && n.s >= u.s && n.e <= u.e)) return stripMarkers(src.slice(u.s, u.e));
    // a grouped leading run (a+b+"x") has no single node: treat calls, assignments and ++/-- in it as side effects
    const effects = ops.map(o => (o.node ? hasSideEffects(o.node) : /[(=]|\+\+|--/.test(o.src)));
    let iife = false;
    vals.forEach((x, k) => {
      const seq = [...x.value.matchAll(PH)].map(m => +m[1] - 1);
      for (const n of seq) if (n < 0 || n >= ops.length) errors.push('placeholder {$' + (n + 1) + '} not in ' + variants[k].key);
      const same = seq.length === variants[k].seq.length && seq.every((n, j) => n === variants[k].seq[j]);
      if (!same && effects.some((f, j) => f && (seq.includes(j) || variants[k].seq.includes(j)))) iife = true;
    });
    if (iife && u.items.some(x => x.t === 'var' && hasAwaitOrYield(x.test))) iife = false;
    const params = ops.map((_, j) => '__' + (j + 1));
    const opText = j => iife ? params[j] : emit(ops[j].s, ops[j].e);
    const renderOne = value => shape(u, value, opText, ops);
    let body;
    if (split) {
      const tests = variants[0].tests.map(t => emit(t.node.start, t.node.end));
      const nest = (level, c) => level === tests.length ? renderOne(vals[c].value)
        : '(' + tests[level] + '?' + nest(level + 1, c) + ':' + nest(level + 1, c | (1 << level)) + ')';
      body = nest(0, 0);
    } else body = renderOne(vals[0].value);
    // an operand with a top-level comma ((a(),b())) must stay one argument
    const arg = o => (o.node && o.node.type === 'SequenceExpression' ? '(' + emit(o.s, o.e) + ')' : emit(o.s, o.e));
    if (iife) body = '((' + params.join(',') + ')=>' + body + ')(' + ops.map(arg).join(',') + ')';
    // Minified code glues keywords to strings (return"..."): a value that now starts or ends with an operand
    // would merge into one identifier (returne+"..."), so keep a space there.
    if (u.s > 0 && /[\w$]/.test(src[u.s - 1]) && /^[\w$]/.test(body)) body = ' ' + body;
    if (u.e < src.length && /[\w$]/.test(src[u.e]) && /[\w$]$/.test(body)) body += ' ';
    return body;
  }

  const out = emit(0, src.length);
  if (/[﷐﷑﷒]/.test(out)) errors.push('marker left in output');
  return { out, units: count, used, missing, errors };
}

// Render one sentence value in the unit's original shape. opText(j) = source of operand j.
function shape(u, value, opText, ops) {
  const segs = [];
  let last = 0;
  for (const m of value.matchAll(PH)) {
    segs.push({ text: value.slice(last, m.index) });
    const j = +m[1] - 1;
    let s = j >= 0 && j < ops.length ? opText(j) : 'undefined';
    const f = m[2];
    if (f) { if (!FILTERS[f]) throw new Error('unknown filter |' + f); s = FILTERS[f](paren(s, ops[j])); }
    segs.push({ op: s, raw: !!f, j });
    last = m.index + m[0].length;
  }
  segs.push({ text: value.slice(last) });
  if (u.shape === 'tpl') {
    return '`' + segs.map(x => x.op !== undefined ? '${' + x.op + '}' : encode(x.text, 'tpl')).join('') + '`';
  }
  const q = u.quote === '`' ? '"' : u.quote;
  if (u.shape === 'concat') {
    const parts = segs.filter(x => x.op !== undefined || x.text);
    const first = parts.length && parts[0].op === undefined ? encode(parts.shift().text, 'str', q) : encode('', 'str', q);
    if (!parts.length) return first;
    return first + '.concat(' + parts.map(x => x.op !== undefined ? (ops[x.j] && ops[x.j].node && ops[x.j].node.type === 'SequenceExpression' ? '(' + x.op + ')' : x.op) : encode(x.text, 'str', q)).join(',') + ')';
  }
  // plus: the chain must start with a string so every + concatenates (""+a+b, never a+b)
  const parts = segs.filter(x => x.op !== undefined || x.text);
  if (!parts.length) return encode('', 'str', q);
  const out = [];
  // a leading operand needs "" only when another operand follows it directly (a+b would add numbers)
  if (parts[0].op !== undefined && !(parts[1] && parts[1].op === undefined)) out.push(encode('', 'str', q));
  for (const x of parts) out.push(x.op !== undefined ? (x.raw ? x.op : paren(x.op, ops[x.j])) : encode(x.text, 'str', q));
  return out.join('+');
}
// Operands other than simple primaries are parenthesised so + and filters keep their meaning.
function paren(s, op) {
  return op && !op.group && op.node && SAFE_OPERAND.has(op.node.type) ? s : '(' + s + ')';
}

// ---------- extraction ----------
// Every key the source asks for: [{key, kind:'str'|'en'|'fmt'|'code'|'slot'|'json', s, e, ctx}]
function collectUnits(src, opts) {
  const ast = parse(src, opts.acorn, opts.module);
  const out = [];
  const ctx = (s, e) => stripMarkers(src.slice(Math.max(0, s - 60), Math.min(src.length, e + 60))).replace(/\s+/g, ' ');
  for (const u of findUnits(src, ast)) {
    if (u.kind === 'lit') { const lk = literalKey(u.node.value); out.push({ key: lk.key, kind: lk.kind, s: u.s, e: u.e, ctx: ctx(u.s, u.e) }); continue; }
    if (u.kind === 'json') {
      let o; try { o = JSON.parse(u.node.value); } catch (e) { continue; }
      const walkJ = x => { if (typeof x === 'string') { if (startsMarked(x)) { const lk = literalKey(x); out.push({ key: lk.key, kind: 'json', s: u.s, e: u.e, ctx: '' }); } }
        else if (Array.isArray(x)) x.forEach(walkJ); else if (x && typeof x === 'object') for (const k in x) walkJ(x[k]); };
      walkJ(o);
      continue;
    }
    const { variants } = sentenceVariants(src, u);
    for (const v of variants) out.push({ key: v.key, kind: v.key.startsWith('en:') ? 'en' : 'str', s: u.s, e: u.e, ctx: ctx(u.s, u.e) });
  }
  return out;
}

// Structure of every unit (used by maintainer/migration scripts):
// [{kind:'lit', s, e, key, keyKind, text, tag} | {kind:'json', s, e} |
//  {kind:'sentence', shape, s, e, variants:[{key, text, parts:[{t:'str', s, e, value} | {t:'ph', n}]}]}]
function describeUnits(src, opts) {
  const ast = parse(src, opts.acorn, opts.module);
  return findUnits(src, ast).map(u => {
    if (u.kind === 'lit') { const lk = literalKey(u.node.value); return { kind: 'lit', s: u.s, e: u.e, key: lk.key, keyKind: lk.kind, text: lk.text, tag: lk.tag }; }
    if (u.kind === 'json') return { kind: 'json', s: u.s, e: u.e };
    const { variants } = sentenceVariants(src, u);
    return { kind: 'sentence', shape: u.shape, s: u.s, e: u.e, variants: variants.map(v => ({ key: v.key, text: v.text, parts: v.parts })) };
  });
}

// ---------- HTML ----------
function renderHtml(src, opts) {
  const strings = opts.strings || {}, used = new Set(), missing = new Set();
  const esc = s => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  const out = src.replace(/﷐([^<"﷐]*)/g, (m, text) => {
    const [l, core, r] = splitWs(text);
    const t = strings[core];
    if (typeof t === 'string' && t !== '') { used.add(core); const [tl, tc, tr] = splitWs(t); return (tl || l) + esc(tc) + (tr || r); }
    missing.add(core); return text;
  });
  const errors = /[﷐﷑﷒]/.test(out) ? ['marker left in output'] : [];
  return { out, used, missing, errors };
}
function collectHtml(src) {
  return [...src.matchAll(/﷐([^<"﷐]*)/g)].map(m => ({ key: splitWs(m[1])[1], kind: 'str', s: m.index, e: m.index + m[0].length, ctx: '' })).filter(x => x.key);
}

// ---------- placeholders ----------
// null when `value` is a valid translation of `key`; otherwise a short reason. Sentence placeholders {$n} may be
// repeated, moved or dropped (a language may leave out what it does not say, e.g. the Chinese stem-branch year), never
// invented; vivo's own placeholders ({0}, {name}, {{x}}, %s), HTML tags and line breaks must match exactly.
const VENDOR_PH = /\{[\w.]*\}|\{\{[\w.\s]+\}\}|%\d*\$?[sdf@]|<\/?[a-zA-Z][^>]*>|\n/g;
function checkPlaceholders(key, value) {
  if (typeof value !== 'string' || value === '') return null;
  const k = splitWs(key.replace(/@@[\w.\-]+$/, '').replace(/^en:/, ''))[1];
  value = splitWs(value)[1];                       // edge whitespace (incl. line breaks) is not a placeholder
  const need = new Set([...k.matchAll(PH)].map(m => m[1])), have = new Set([...value.matchAll(PH)].map(m => m[1]));
  for (const n of have) if (!need.has(n)) return 'unknown {$' + n + '}';
  for (const m of value.matchAll(PH)) if (m[2] && !FILTERS[m[2]]) return 'unknown filter |' + m[2];
  const a = (k.replace(PH, '').match(VENDOR_PH) || []).sort().join(' '), b = (value.replace(PH, '').match(VENDOR_PH) || []).sort().join(' ');
  return a === b ? null : 'placeholders differ: [' + a + '] vs [' + b + ']';
}

module.exports = { MARK, TAG, ATOM, CJK, encode, splitWs, stripMarkers, literalKey, renderSource, collectUnits, describeUnits, renderHtml, collectHtml, checkPlaceholders, parse };
