// Review-only runner; no installation, network, push, reset or deployment.
import { spawnSync } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { isAbsolute, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const BASE = '60996ba8dde7e38a43aded51b7fb6a4cc8ae1749';
const PATCH = 'be7a1352a7ca8d9cee366ee91989aa2eb99abc49';
const PINS = [
  ['shared/craft-queue.ts','a2150aaeaae7d7517494c963bc8ddecca39d064a','67c7d2da7c4853655fb7362f8e7ecb7f7a299679'],
  ['shared/resale.ts','8cd5a3ec75157f35d4defda1374c4ea24de0bf1a','60d9abcb1b7c067524ba985327dbe201f8809cc4'],
  ['shared/orderbook.ts','b6ae9c64f0533c33886a0be43defb74255a14185','7dbe9b358a570bee7e8ff300d20d13fdd7bf9ad1'],
  ['tests/items-craft-queue.test.ts','400559bf22156a5a83efddedd6309bf70149a13a','0e28a38a3dcfb877e4226d6055353048554325e8'],
  ['tests/items-i7.test.ts','346b64c35e10fb30e26b165baa5a5d1fa8a97ac0','4fd8c56a4e6aec9c125e326a919304915fb5a901'],
  ['tests/items-e05.test.ts','5b2c3c6e6ab789ebe4391855d0bd92d4b5953af1','9c6f140b3f8dcef660b2fb4fa5d46f86f59061b1'],
];
const need = (ok, message) => { if (!ok) throw new Error(message); };
const suite = [
  ['items-craft-queue.test.ts', 8], ['items-i7.test.ts', 1], ['items-e05.test.ts', 2],
];
function entries(report) {
  need(Array.isArray(report.testResults) && report.testResults.length === 3, 'expected three suite results');
  const result = new Map();
  const counts = new Map(suite.map(([name]) => [name, 0]));
  const red = new Map(suite.map(([name]) => [name, 0]));
  const seen = new Set();
  for (const file of report.testResults) {
    const name = String(file.name).split(/[\\/]/).at(-1);
    need(counts.has(name) && !seen.has(name), `unexpected/duplicate suite: ${name}`);
    seen.add(name);
    need(Array.isArray(file.assertionResults) && file.assertionResults.length > 0, `missing assertions: ${name}`);
    for (const a of file.assertionResults) {
      const title = a.fullName ?? [...(a.ancestorTitles ?? []), a.title].join(' ');
      const key = `${name} :: ${title}`;
      need(!result.has(key), `duplicate assertion: ${key}`);
      const added = /Agent07:/.test(title);
      need(['passed','failed','pending','skipped','todo'].includes(a.status), `unknown result: ${key}`);
      if (added) {
        counts.set(name, counts.get(name) + 1);
        need(['passed','failed'].includes(a.status), `new test skipped: ${key}`);
        if (a.status === 'failed') red.set(name, red.get(name) + 1);
      } else need(a.status !== 'failed', `pre-existing test failed: ${key}`);
      if (a.status === 'failed') {
        const failure = (a.failureMessages ?? []).join('\n');
        need(/AssertionError|expected .* to /i.test(failure) && !/timed out|timeout|unhandled|cannot find module/i.test(failure), `not a clean assertion failure: ${key}`);
      }
      result.set(key, { added, status: a.status });
    }
  }
  for (const [name,n] of suite) need(counts.get(name) === n, `wrong new-test count: ${name}`);
  return { result, red };
}
export function checkReports(before, after, beforeExit, afterExit) {
  need(beforeExit === 1 && afterExit === 0, `unexpected exits: ${beforeExit}/${afterExit}`);
  need(before.success === false && after.success === true, 'unexpected report success flags');
  const b = entries(before), a = entries(after);
  need(b.result.size === a.result.size, 'test population changed');
  for (const [name] of suite) need(b.red.get(name) > 0, `baseline did not reproduce: ${name}`);
  for (const [key, old] of b.result) {
    const now = a.result.get(key);
    need(now && now.added === old.added, `missing test: ${key}`);
    need(now.status === (old.added ? 'passed' : old.status), `candidate status changed unexpectedly: ${key}`);
  }
  return { total: a.result.size, newPassed: 11, baselineNewFailures: [...b.red.values()].reduce((x,y) => x+y,0) };
}
function run(bin, args, options = {}) {
  const p = spawnSync(bin, args, { encoding:'utf8', maxBuffer: 64*1024*1024, ...options });
  need(!p.error && p.signal === null && Number.isInteger(p.status), `process error: ${bin}: ${p.error ?? p.signal}`);
  return p;
}
function git(args, expected = 0) {
  const p = run('git', args);
  need(p.status === expected, `git ${args.join(' ')} failed: ${p.stderr}`);
  return p.stdout.trim();
}
function verify(stage) {
  for (const [path,base,candidate] of PINS) {
    const expected = stage === 'candidate' || (stage === 'baseline' && path.startsWith('tests/')) ? candidate : base;
    need(git(['hash-object',path]) === expected, `blob mismatch: ${stage} ${path}`);
  }
}
function main() {
  need(process.env.TF_AGENT07_OWNER_APPROVED === '1', 'owner approval required; set TF_AGENT07_OWNER_APPROVED=1 only after private intake authorization');
  const patch = process.argv[2];
  need(process.argv.length === 3 && patch && isAbsolute(patch) && existsSync(patch), 'pass absolute path to exact review patch');
  need(resolve(git(['rev-parse','--show-toplevel'])) === resolve(process.cwd()), 'run at checkout root');
  need(git(['rev-parse','HEAD']) === BASE, 'wrong base; re-pin through review before running');
  git(['symbolic-ref','-q','HEAD'],1); // detached private checkout only
  need(git(['status','--porcelain','--untracked-files=all']) === '', 'checkout must be clean');
  need(git(['hash-object',patch]) === PATCH, 'wrong patch identity');
  verify('original');
  const vitest = join(process.cwd(),'node_modules','vitest','vitest.mjs');
  need(existsSync(vitest), 'install pinned dependencies separately in approved private checkout');
  const files = PINS.filter(([p]) => p.startsWith('tests/')).map(([p]) => p);
  const out = mkdtempSync(join(tmpdir(),'agent07-ab-'));
  console.log(`Evidence directory: ${out}`);
  const apply = (scope) => {
    git(['apply','--check',`--include=${scope}/*`,patch]);
    git(['apply',`--include=${scope}/*`,patch]);
  };
  const execute = (label, json) => {
    const report = join(out,`${label}.json`);
    const args = [vitest,'run',...files,...(json ? ['--reporter=json',`--outputFile=${report}`] : [])];
    const p = run(process.execPath,args);
    writeFileSync(join(out,`${label}.stdout.log`),p.stdout);
    writeFileSync(join(out,`${label}.stderr.log`),p.stderr);
    writeFileSync(join(out,`${label}.exit`),`${p.status}\n`);
    console.log(`${label}: exit ${p.status}`);
    return { exit:p.status, report:json ? JSON.parse(readFileSync(report,'utf8')) : null };
  };
  apply('tests'); verify('baseline');
  const before = execute('baseline',true);
  // Fail closed before changing runtime if baseline did not reproduce all three groups.
  need(before.exit === 1 && before.report.success === false, 'baseline did not produce expected red result');
  const b = entries(before.report);
  for (const [name] of suite) need(b.red.get(name) > 0, `baseline did not reproduce: ${name}`);
  apply('shared'); verify('candidate');
  const after = execute('candidate',true);
  const comparison = checkReports(before.report,after.report,before.exit,after.exit);
  // JSON reporter may replace repository custom reporter; run default config as separate gate.
  const normal = execute('candidate-project-config',false);
  need(normal.exit === 0,'candidate failed with normal project reporter/config');
  verify('candidate');
  writeFileSync(join(out,'receipt.json'),JSON.stringify({base:BASE,patch:PATCH,node:process.version,...comparison,projectConfigExit:normal.exit},null,2)+'\n');
  console.log('PASS focused A/B only; full tsc/build/CI, device and real origin remain separate. Private checkout left patched for review.');
}
if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try { main(); } catch (e) { console.error(`FAIL: ${e.message}`); process.exitCode = 2; }
}
