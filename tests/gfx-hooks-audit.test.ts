/**
 * GFX-6 shader-hook map (scripts/gfx-hooks-audit.mjs): many lanes patch three's shaders in parallel. A chunk patched by two
 * modules where one REPLACES it wholesale depends on module order — the last writer silently wins. This guard fails on that.
 */
import { describe, expect, it } from 'vitest';
// @ts-expect-error plain .mjs script without types
import { conflicts, offFlags, render, scan, scanText, staleHooks } from '../scripts/gfx-hooks-audit.mjs';

type Hook = { kind: string; target: string; mode?: string; file: string; flags: string[] };

describe('GFX-6 shader-hook map', () => {
  it('the live client has no order-dependent chunk patches', () => {
    const hooks = scan() as Hook[];
    expect(hooks.length).toBeGreaterThan(5);
    expect(conflicts(hooks)).toEqual([]);
  });

  it('finds the known global patches with their switches', () => {
    const hooks = scan() as Hook[];
    const chunk = (t: string) => hooks.find((h) => h.kind === 'chunk' && h.target === t);
    expect(chunk('tonemapping_pars_fragment')?.flags).toContain('grade');
    expect(chunk('lights_pars_begin')?.flags).toContain('clouds');
    expect(chunk('lights_pars_begin')?.mode).toBe('extend');
    expect(hooks.some((h) => h.kind === 'uniform' && h.target === 'tfCloud')).toBe(true);
  });

  it('tells a wholesale replace from an extension, also through an alias', () => {
    const a = scanText('a.ts', 'THREE.ShaderChunk.fog_fragment = /* glsl */ `x`;') as Hook[];
    expect(a[0]).toMatchObject({ kind: 'chunk', target: 'fog_fragment', mode: 'replace' });
    const b = scanText('b.ts', "const chunks = THREE.ShaderChunk as unknown as R;\nchunks.lights_pars_begin = (chunks.lights_pars_begin ?? '') + more();") as Hook[];
    expect(b[0]).toMatchObject({ kind: 'chunk', target: 'lights_pars_begin', mode: 'extend' });
    const c = scanText('c.ts', 'THREE.ShaderChunk.tonemapping_pars_fragment = chunk.replace(A, B);') as Hook[];
    expect(c[0]?.mode).toBe('extend');
  });

  it('flags a conflict only when one of two patches replaces the chunk', () => {
    const rep = scanText('x.ts', 'THREE.ShaderChunk.fog_fragment = `a`;') as Hook[];
    const ext = scanText('y.ts', 'THREE.ShaderChunk.fog_fragment = THREE.ShaderChunk.fog_fragment + `b`;') as Hook[];
    const ext2 = scanText('z.ts', 'THREE.ShaderChunk.fog_fragment = THREE.ShaderChunk.fog_fragment.replace(a, b);') as Hook[];
    expect(conflicts([...rep, ...ext])).toEqual([{ chunk: 'fog_fragment', files: ['x.ts', 'y.ts'] }]);
    expect(conflicts([...ext, ...ext2])).toEqual([]);
    expect(conflicts([...rep])).toEqual([]);
  });

  it('reads ?x=0 switches and per-material anchors; the doc renders', () => {
    expect(offFlags("new URLSearchParams(s).get('clouds') !== '0'; /[?&]firefx=0/.test(q)")).toEqual(['clouds', 'firefx']);
    const m = scanText('m.ts', "mat.onBeforeCompile = (s) => { s.fragmentShader = s.fragmentShader.replace('#include <map_fragment>', x); };") as Hook[];
    expect(m[0]).toMatchObject({ kind: 'obc', target: 'map_fragment' });
    const doc = render(scan()) as string;
    expect(doc).toContain('## Global chunk patches');
    expect(doc).toContain('## Conflicts\nNone.');
  });

  it('flags hooks missing from the map (check:fast warns, never fails: 46 open PRs add hooks)', () => {
    const hooks = scan() as Hook[];
    const doc = render(hooks) as string;
    expect(staleHooks(hooks, doc)).toEqual([]);
    const extra = scanText('render/new-fx.ts', 'THREE.ShaderChunk.fog_fragment = THREE.ShaderChunk.fog_fragment + x;') as Hook[];
    expect(staleHooks([...hooks, ...extra], doc)).toHaveLength(1);
  });
});
