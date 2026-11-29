// Prints "translated" if the given archive already carries a translation patch, otherwise "original".
// Usage (run with pcsuite.exe as Node):  check.js <app.asar> [vclaw]
//   default: PC Suite app.asar          vclaw: VClaw\resources\app.asar
'use strict';
const asar = require('./asar');
const file = process.argv[2];
if (!file) { console.error('usage: check.js <app.asar> [vclaw]'); process.exit(2); }
const A = asar.open(file);
try {
  if (process.argv[3] === 'vclaw') {
    const files = [...A.ent.keys()].filter(p => /^dist\/assets\/index-[^/]+\.js$/.test(p));
    const re = /isExport=\$\{\w+\}`\),\w+\?\w+:"(\w+)"/;
    for (const f of files) { const m = re.exec(A.text(f)); if (m) { console.log(m[1] === 'zh_CN' ? 'original' : 'translated'); process.exit(0); } }
    console.log('unknown'); process.exit(0);
  }
  const f = 'dist/electron/renderer.js';
  if (!A.has(f)) { console.log('unknown'); process.exit(0); }
  console.log(A.text(f).includes('if(!n)return"zh_CN"') ? 'original' : 'translated');
} finally {
  A.close();
}
