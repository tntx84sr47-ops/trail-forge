// LIVEOPS SETTER-GUARD: a test that flips module state (setEarthworksFeature(true), setSpawnProvider(fn), animalLod.on = false)
// and does not put it back leaks it into the next test of the same file; the nightly shuffle then turns that into a random red
// (the two order bugs of #1453). scripts/check-setter-reset.mjs finds such changes; this file runs it on the repo and proves it
// on planted fixtures.
// ALL LANES: if this fails on your test, reset the switch in beforeEach/afterEach, or wrap the test in try { … } finally { reset }.
import { describe, it, expect } from 'vitest';
import { mkdtempSync, mkdirSync, writeFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { scan, findGlobalSetters, checkTestFile } from '../scripts/check-setter-reset.mjs';

type Finding = { file: string; line: number; setter: string; kind: 'leak' | 'manual' };

/** Tests that restore by hand at the end of the test (safe while green, leak after a failed assertion). Reviewed 2026-12-13;
    the owners may move them to afterEach and drop the line here. A NEW file or setter in this list is not allowed: use a hook. */
const KNOWN_MANUAL: Record<string, string[]> = {
  'tests/lead-story-skip.test.ts': ['setStoryMode()'],
  'tests/world-npc-style.test.ts': ['setVillagerScene()'],
  'tests/world-w15-earthworks-rules.test.ts': ['setEarthworksFeature()'],
  'tests/world-w16-earthworks-places.test.ts': ['setEarthworksFeature()'],
  'tests/world2-w9-interest.test.ts': ['animalLod.on'],
};

describe('LIVEOPS setter guard on the repo', () => {
  const { setters, findings } = scan() as { setters: Map<string, string[]>; findings: Finding[] };

  it('finds the module switches the lanes use (the guard still sees them)', () => {
    for (const s of ['setEarthworksFeature', 'setSpawnProvider', 'setCompanionFeature', 'setStoryMode', 'setLocale']) {
      expect(setters.has(s), s).toBe(true);
    }
    // state setters take the GameState and change only it: not module state
    for (const s of ['setSoloBody', 'setTier', 'setRelation', 'setGrounded']) expect(setters.has(s), s).toBe(false);
  });

  it('no test leaves a module switch changed for the next test', () => {
    const leaks = findings.filter((f) => f.kind === 'leak').map((f) => `${f.file}:${f.line} ${f.setter}`);
    expect(leaks).toEqual([]);
  });

  it('hand-written restores stay in the reviewed list (new ones use beforeEach/afterEach or try/finally)', () => {
    const manual = new Map<string, Set<string>>();
    for (const f of findings.filter((x) => x.kind === 'manual')) {
      if (!manual.has(f.file)) manual.set(f.file, new Set());
      manual.get(f.file)!.add(f.setter);
    }
    const fresh = [...manual].flatMap(([file, s]) => [...s].filter((x) => !KNOWN_MANUAL[file]?.includes(x)).map((x) => `${file} ${x}`));
    expect(fresh).toEqual([]);
    // stale: fixed by its owner → drop the line above
    const stale = Object.entries(KNOWN_MANUAL).flatMap(([file, s]) => s.filter((x) => !manual.get(file)?.has(x)).map((x) => `${file} ${x}`));
    expect(stale).toEqual([]);
  });
});

describe('LIVEOPS setter guard on planted fixtures', () => {
  const root = mkdtempSync(join(tmpdir(), 'setter-guard-'));
  const put = (rel: string, src: string): string => {
    const p = join(root, rel);
    mkdirSync(join(p, '..'), { recursive: true });
    writeFileSync(p, src);
    return p;
  };
  put('shared/flags.ts', `
let on = false;
let n = 0;
const cfg = { lod: true };
export function setOn(v: boolean): void { on = v; }
export function setBump(): void { n++; }
export function setLod(v: boolean): void { cfg.lod = v; }
export function setOnState(state: { on: boolean }, v: boolean): void { state.on = v; }
export function setShadow(on: boolean): void { const x = { on }; x.on = !on; }
function setPrivate(v: boolean): void { on = v; }
export const isOn = (): boolean => on && cfg.lod && n >= 0 && !!setPrivate;
export const box = { on: true };
`);
  const setters = findGlobalSetters(root) as Map<string, string[]>;
  const check = (name: string, src: string): Array<[number, string, string]> =>
    (checkTestFile(put(`tests/${name}.test.ts`, src), setters) as Array<{ line: number; setter: string; kind: string }>).map((f) => [
      f.line,
      f.setter,
      f.kind,
    ]);
  const HEAD = `import { it, beforeEach, afterEach, beforeAll } from 'vitest';\nimport { setOn, setBump, setLod, setOnState, box } from '../shared/flags.ts';\n`;

  it('a setter writes a module let, a ++ counter or a field of a module object; not a parameter, not unexported', () => {
    expect([...setters.keys()].sort()).toEqual(['setBump', 'setLod', 'setOn']);
  });

  it('set inside a test and never put back: a leak, with its line', () => {
    expect(check('leak', `${HEAD}it('a', () => {\n  setOn(true);\n});\nit('b', () => { setOnState({ on: false }, true); });\n`)).toEqual([
      [4, 'setOn()', 'leak'],
    ]);
  });

  it('afterEach / beforeEach reset anywhere in the file, try/finally, a set right before a restoring try: fine', () => {
    expect(check('each', `${HEAD}afterEach(() => setOn(false));\nit('a', () => { setOn(true); });\n`)).toEqual([]);
    expect(check('each2', `${HEAD}describe('x', () => { beforeEach(() => { setLod(true); }); it('a', () => { setLod(false); }); });\n`)).toEqual([]);
    expect(check('fin', `${HEAD}it('a', () => { try { setOn(true); } finally { setOn(false); } });\n`)).toEqual([]);
    expect(check('pre', `${HEAD}it('a', () => { box.on = false;\n try { void 0; } finally { box.on = true; } });\n`)).toEqual([]);
  });

  it('a set for the whole file (top level, beforeAll) is not a leak between tests', () => {
    expect(check('all', `${HEAD}setBump();\nbeforeAll(() => setOn(true));\nit('a', () => { void 0; });\n`)).toEqual([]);
  });

  it('a hand-written restore at the end of the test is "manual"; a restore hidden in a branch is still a leak', () => {
    expect(check('manual', `${HEAD}it('a', () => {\n  setOn(true);\n  setOn(false);\n});\n`)).toEqual([
      [4, 'setOn()', 'manual'],
      [5, 'setOn()', 'manual'],
    ]);
    expect(check('branch', `${HEAD}it('a', () => {\n  setOn(true);\n  if (Math.random() > 2) setOn(false);\n});\n`)).toEqual([
      [4, 'setOn()', 'leak'],
      [5, 'setOn()', 'leak'],
    ]);
  });

  it('a write to a field of an imported module object counts too; clearing an array (length = 0) does not', () => {
    expect(check('field', `${HEAD}const q: number[] = [];\nit('a', () => {\n  box.on = false;\n});\nit('b', () => { q.length = 0; });\n`)).toEqual([
      [5, 'box.on', 'leak'],
    ]);
    expect(check('it-each', `${HEAD}it.each([1, 2])('a %i', () => {\n  setLod(false);\n});\n`)).toEqual([[4, 'setLod()', 'leak']]);
  });

  it('cleanup', () => rmSync(root, { recursive: true, force: true }));
});
