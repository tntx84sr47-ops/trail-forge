// Independent Agent 01 acceptance fixture, not a production loader or replacement for T-45.
// Run from repository root: node coord/replies/chatgpt/AGENT01-MODEL-KIT-REPRO.mjs
// Exact baseline replay with a mock loadOne; not GLTFLoader, browser, network or rendering.
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import assert from 'node:assert/strict';

const src = readFileSync('client/src/render/models.ts', 'utf8');
const blob = createHash('sha1').update('blob ' + Buffer.byteLength(src) + '\0').update(src).digest('hex');
assert.equal(blob, 'a91f20780d019b32fe944c555e93ffee771be2ce', 'Baseline changed: review fixture against new code before running');
const load = src.match(/export function loadModelKit\(\): Promise<void> \{[\s\S]*?\n\}/);
const ready = src.match(/export function modelKitReady\(\): boolean \{[^\n]*\}/);
assert.ok(load && ready, 'Source shape changed');
const arrays = src.split('\n').filter(l => /^const (BUILDINGS|ROCKS) = /.test(l)).map(l => l.replace(' as const', ''));
assert.equal(arrays.length, 2);
const body = arrays.join('\n') + '\nlet ready=false, loading=null;\n' +
  load[0].replace('export function loadModelKit(): Promise<void>', 'function loadModelKit()') + '\n' +
  ready[0].replace('export function modelKitReady(): boolean', 'function modelKitReady()') +
  '\nreturn {loadModelKit,modelKitReady};';
const create = new Function('loadOne', 'console', body);
const results = [];
for (const fail of [null, 'house_a', 'rock_b']) {
  const attempts = {}, loaded = new Set(), warnings = [];
  const kit = create(async (url, name) => {
    attempts[name] = (attempts[name] || 0) + 1;
    if (name === fail && attempts[name] === 1) throw Error('transient');
    loaded.add(name);
  }, { warn: (...args) => warnings.push(String(args[1])) });
  const first = kit.loadModelKit();
  await first;
  const firstState = { ready: kit.modelKitReady(), loaded: loaded.size };
  const second = kit.loadModelKit();
  await second;
  const recovered = fail === null || loaded.has(fail);
  results.push({ fail, first: firstState, second: { ready: kit.modelKitReady(), loaded: loaded.size },
    attempts: Object.values(attempts).reduce((a,b) => a+b, 0), samePromise: first === second,
    warnings: warnings.length, failedNameRecovered: recovered });
}
console.log(JSON.stringify({ blob, results }, null, 2));
// Report current defect as failure, not an accepted invariant. Owner chooses bounded retry policy.
assert.ok(results.every(r => r.second.ready && r.failedNameRecovered), 'Transient single-asset failure cannot recover on second request');
