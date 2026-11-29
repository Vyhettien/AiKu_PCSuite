// Static audit of translations/vi_VN/strings.json (original Chinese key -> Vietnamese value).
//   audit-vi.js   prints JSON counts and samples; exit code 1 when a hard check fails
// Hard checks: Chinese left in a value (unless value === key: deliberately unchanged), placeholder problems
// (tools/render.js checkPlaceholders), empty values. Soft checks: glossary slips, double spaces, values much longer than
// the Chinese suggests, English-looking values.
'use strict';
const fs = require('fs');
const path = require('path');
const R = require('./render');
const ROOT = path.resolve(__dirname, '..');
const dict = JSON.parse(fs.readFileSync(path.join(ROOT, 'translations', 'vi_VN', 'strings.json'), 'utf8').replace(/^﻿/, ''));
const GLOSS = [[/\bH[àa]ng (ngày|tuần|tháng|năm)\b/i, 'Hằng ngày/tuần/tháng/năm'], [/Trình ghi âm/, 'Ghi âm'], [/\bcredits?\b/i, 'điểm AI'], [/Bộ công cụ Office\b/, 'Bộ công cụ vivo Office']];
const ENGLISHY = /\b(the|to|your|you|and|please|failed|error|select|delete|open|file|phone|device|turn on|ok)\b/i;
const out = { total: 0, empty: [], unchanged: 0, cjk: [], placeholders: [], glossary: [], dblSpace: [], englishLooking: [], long: [] };
for (const [k, v] of Object.entries(dict)) {
  out.total++;
  if (typeof v !== 'string' || v === '') { out.empty.push(k); continue; }
  if (v === k) { out.unchanged++; continue; }
  if (/[㐀-鿿]/.test(v)) out.cjk.push([k, v]);
  const p = R.checkPlaceholders(k, v); if (p) out.placeholders.push([k, v, p]);
  for (const [re, ok] of GLOSS) if (re.test(v)) out.glossary.push([k, v, ok]);
  if (/ {2}/.test(v) && !/ {2}/.test(k)) out.dblSpace.push([k, v]);
  if (!k.startsWith('en:') && ENGLISHY.test(v) && !/[àáạảãâầấậẩẫăằắặẳẵèéẹẻẽêềếệểễìíịỉĩòóọỏõôồốộổỗơờớợởỡùúụủũưừứựửữỳýỵỷỹđ]/i.test(v)) out.englishLooking.push([k, v]);
  const zhLen = k.replace(/\{\$\d+[^}]*\}|@@[\w.\-]+$|^en:/g, '').length;
  if (zhLen && !k.startsWith('en:') && v.length > Math.max(24, zhLen * 6)) out.long.push([k, v]);
}
const lim = a => a.slice(0, 20);
const res = {
  total: out.total, empty: out.empty.length, deliberatelyUnchanged: out.unchanged,
  cjkCount: out.cjk.length, cjk: lim(out.cjk), placeholderCount: out.placeholders.length, placeholders: lim(out.placeholders),
  glossaryCount: out.glossary.length, glossary: lim(out.glossary), dblSpaceCount: out.dblSpace.length,
  englishLookingCount: out.englishLooking.length, englishLooking: lim(out.englishLooking), longCount: out.long.length, long: lim(out.long).slice(0, 8),
};
console.log(JSON.stringify(res, null, 1));
process.exitCode = out.cjk.length || out.placeholders.length || out.empty.length ? 1 : 0;
