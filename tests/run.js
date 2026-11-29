'use strict';
process.noAsar = true;
const args = process.argv.slice(2);
const runE2E = args.includes('--e2e') || args.includes('--all');
const runRegen = args.includes('--e2e-regen') || args.includes('--all');
const onlyUnit = !runE2E && !runRegen;
const archArg = args.find(a => a.startsWith('--archive='));
const onlyArchive = archArg ? archArg.split('=')[1] : null;

const suites = [];
if (onlyUnit || args.includes('--all') || args.includes('--unit')) {
  suites.push(
    require('./asar.test'),
    require('./jscheck.test'),
    require('./mkpatch-patcher.test'),
    require('./render.test'),
    require('./lang.test'),
    require('./i18next-bundle.test'),
    require('./repo-integrity.test'),
  );
}
const { runE2EBuild, runE2ERegen } = require('./e2e-build.test');
if (runE2E) {
  suites.push(require('./ps1-menu.test'));
  suites.push(runE2EBuild);
}
if (runRegen) suites.push(() => runE2ERegen(onlyArchive));

const results = suites.map(fn => fn());
const totalPassed = results.reduce((s, r) => s + r.passed, 0);
const totalFailed = results.reduce((s, r) => s + r.failed, 0);

console.log('\n==============================');
for (const r of results) {
  console.log(`${r.suiteName}: ${r.passed} passed, ${r.failed} failed`);
}
console.log(`TOTAL: ${totalPassed} passed, ${totalFailed} failed`);
process.exit(totalFailed > 0 ? 1 : 0);
