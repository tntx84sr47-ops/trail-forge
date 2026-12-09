/* LEAD GLTF-CI (T-41): the glTF judge (scripts/gltf-check-lib.mjs) and the real repo assets against docs/gltf-baseline.json. */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
// @ts-expect-error plain ESM scripts without types
import { BUDGET, judge, judgeAll, summarize } from '../scripts/gltf-check-lib.mjs';
// @ts-expect-error gltf-validator ships its own d.ts but is ESM-default
import validator from 'gltf-validator';

const base = { bytes: 1_000_000, errors: 2, warnings: 1, triangles: 10_000, textures: 1 };
const cur = (o: Record<string, unknown> = {}) => ({ ...base, firstErrors: ['X @ /a'], ...o });

describe('glTF judge', () => {
  it('an unchanged existing asset passes, even with known errors', () => {
    expect(judge(cur(), base)).toEqual([]);
  });
  it('more validator errors than the baseline fail; fewer pass', () => {
    expect(judge(cur({ errors: 3 }), base)[0]).toContain('errors went up 2 -> 3');
    expect(judge(cur({ errors: 0 }), base)).toEqual([]);
  });
  it('growth beyond +10 % (and slack) fails size and triangles; small growth passes', () => {
    expect(judge(cur({ bytes: 1_100_000 + 64 * 1024 + 1 }), base).join()).toContain('size grew');
    expect(judge(cur({ bytes: 1_150_000 }), base)).toEqual([]);
    expect(judge(cur({ triangles: 11_501 }), base).join()).toContain('triangles grew');
    expect(judge(cur({ textures: 2 }), base).join()).toContain('textures grew');
  });
  it('a NEW asset needs zero errors and must fit the absolute budgets', () => {
    expect(judge(cur({ errors: 0 }), undefined)).toEqual([]);
    expect(judge(cur({ errors: 1 }), undefined)[0]).toContain('new asset has 1 glTF-Validator error');
    const b = BUDGET.newFile;
    expect(judge(cur({ errors: 0, bytes: b.bytes + 1 }), undefined).join()).toContain('MB');
    expect(judge(cur({ errors: 0, triangles: b.triangles + 1 }), undefined).join()).toContain('triangles');
    expect(judge(cur({ errors: 0, textures: b.textures + 1 }), undefined).join()).toContain('textures');
  });
  it('judgeAll marks new, removed and improved files', () => {
    const v = judgeAll({ 'a.glb': cur({ errors: 1 }), 'n.glb': cur({ errors: 0 }) }, { 'a.glb': base, 'gone.glb': base });
    expect(v.ok).toBe(true);
    expect(v.improved).toEqual(['a.glb']);
    expect(v.removed).toEqual(['gone.glb']);
    expect(v.rows.find((r: { path: string }) => r.path === 'n.glb').isNew).toBe(true);
  });
  it('summarize reads the validator report', () => {
    const s = summarize({ issues: { numErrors: 2, numWarnings: 3, messages: [{ severity: 0, code: 'E1', pointer: '/x' }] }, info: { totalTriangleCount: 7, totalVertexCount: 9, animationCount: 1, materialCount: 2, drawCallCount: 3, extensionsUsed: ['B', 'A'], resources: [{ pointer: '/images/0' }, { pointer: '/buffers/0' }] } }, 123);
    expect(s).toMatchObject({ bytes: 123, errors: 2, warnings: 3, triangles: 7, textures: 1, extensions: ['A', 'B'] });
    expect(s.firstErrors).toEqual(['E1 @ /x']);
  });
});

describe('the validator itself and the repo assets', () => {
  it('rejects a broken GLB and accepts a minimal valid glTF', async () => {
    await expect(validator.validateBytes(new Uint8Array([1, 2, 3, 4]), { uri: 'bad.glb' })).rejects.toBeTruthy(); // not even a glTF
    const broken = await validator.validateString(JSON.stringify({ asset: { version: '2.0' }, meshes: [{ primitives: [{ attributes: { POSITION: 9 } }] }] }), { uri: 'broken.gltf' });
    expect(broken.issues.numErrors).toBeGreaterThan(0); // a dangling accessor is a real error
    const ok = await validator.validateString(JSON.stringify({ asset: { version: '2.0' } }), { uri: 'ok.gltf' });
    expect(ok.issues.numErrors).toBe(0);
  });
  it('every glTF in client/public/assets passes the baseline and budgets (npm run check:gltf)', async () => {
    const baseline = JSON.parse(fs.readFileSync('docs/gltf-baseline.json', 'utf8')) as Record<string, unknown>;
    const files: Record<string, unknown> = {};
    const walk = (d: string) => {
      for (const e of fs.readdirSync(d, { withFileTypes: true })) {
        const p = path.join(d, e.name);
        if (e.isDirectory()) walk(p);
        else if (/\.(glb|gltf)$/i.test(e.name)) files[p.split(path.sep).join('/')] = p;
      }
    };
    walk('client/public/assets');
    expect(Object.keys(files).length).toBeGreaterThan(0);
    const sums: Record<string, unknown> = {};
    for (const [k, p] of Object.entries(files)) {
      const buf = fs.readFileSync(p as string);
      const rep = await validator.validateBytes(new Uint8Array(buf), { uri: path.basename(p as string), maxIssues: 0 });
      sums[k] = summarize(rep, buf.length);
    }
    const v = judgeAll(sums, baseline);
    const bad = v.rows.filter((r: { fails: string[] }) => r.fails.length).map((r: { path: string; fails: string[] }) => `${r.path}: ${r.fails.join('; ')}`);
    expect(bad, 'run npm run check:gltf for details; a new glTF must validate with 0 errors').toEqual([]);
  }, 120_000);
});
