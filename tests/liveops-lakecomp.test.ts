import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { LAYER_ON, LAYER_ORDER, compose, composeGlsl, over, type RGBA } from '../client/src/render/lake-overlay-model';

const read = (p: string) => readFileSync(new URL(`../client/src/${p}`, import.meta.url), 'utf8');
const close = (a: RGBA, b: RGBA) => a.forEach((v, i) => expect(v).toBeCloseTo(b[i]!, 6));
/** a premultiplied colour from straight rgb and alpha */
const pm = (r: number, g: number, b: number, a: number): RGBA => [r * a, g * a, b * a, a];

describe('LIVEOPS GFX-LAKECOMP', () => {
  it('L1 the order is the old draw order: banks, then figures, then wind (the bed light of GFX-CAUSTICS under them)', () => {
    expect(LAYER_ORDER).toEqual(['caust', 'shore', 'figure', 'wind']);
    expect(Object.keys(LAYER_ON).sort()).toEqual([...LAYER_ORDER].sort());
  });

  it('L2 one composed blend = the three blends it replaces (premultiplied «over» is associative)', () => {
    const frames: RGBA[] = [[0.2, 0.4, 0.5, 1], [0.9, 0.9, 0.95, 1], [0, 0, 0, 1]];
    const sets: RGBA[][] = [
      [pm(0.3, 0.5, 0.2, 0.4), pm(0.8, 0.6, 0.5, 0.6), pm(1, 1, 1, 0.15)],
      [pm(0.1, 0.2, 0.1, 0.9), [0, 0, 0, 0], pm(0.7, 0.8, 0.9, 0.3)],
      [[0, 0, 0, 0], [0, 0, 0, 0], [0.05, 0.05, 0.05, 0]], // an additive-only sheen (alpha 0) survives too
    ];
    for (const dst of frames)
      for (const ls of sets) {
        let seq = dst;
        for (const l of ls) seq = over(l, seq); // three draws
        close(over(compose(ls), dst), seq); // one draw
      }
  });

  it('L3 a layer that is off or empty changes nothing', () => {
    const a = pm(0.3, 0.5, 0.2, 0.4), b = pm(1, 1, 1, 0.15);
    close(compose([a, [0, 0, 0, 0], b]), compose([a, b]));
    close(compose([]), [0, 0, 0, 0]);
  });

  it('L4 the shader loop: one line per registered layer, in order, behind its switch', () => {
    const g = composeGlsl([{ key: 'wind', fn: 'cwLayer' }, { key: 'shore', fn: 'smLayer' }, { key: 'figure', fn: 'fmLayer' }]);
    const lines = g.split('\n');
    expect(lines).toHaveLength(3);
    expect(lines[0]).toContain('uOnShore > .5) { o = smLayer(c)');
    expect(lines[1]).toContain('fmLayer');
    expect(lines[2]).toContain('cwLayer');
    for (const l of lines) expect(l).toContain('acc = o + acc*(1. - o.a);');
    expect(composeGlsl([{ key: 'wind', fn: 'cwLayer' }]).split('\n')).toHaveLength(1);
  });

  it('L5 one mesh on the lake by reference; the three layers register; no backticks or bad names in the GLSL', () => {
    const src = read('render/lake-overlay.ts');
    expect(src.match(/new THREE\.Mesh\(/g)).toHaveLength(1);
    expect(src).toMatch(/s\.geometry/);
    expect(src).toMatch(/getObjectByName\('water-surface'\)/);
    expect(src).toMatch(/depthWrite: false/);
    expect(src).toMatch(/OneMinusSrcAlphaFactor/);
    expect(src).toMatch(/onBeforeRender/);
    for (const k of ['uDepth', 'uRect', 'sunDir', 'sunColor', 'bottomColor']) expect(src).toContain(`'${k}'`);
    const f0 = src.indexOf('`', src.indexOf('const FRAG')) + 1;
    const frag = src.slice(f0, src.indexOf('}`;', f0));
    expect(frag.replace(/\$\{[^}]*\}/g, '')).not.toMatch(/`/);
    expect(src).not.toMatch(/\b(half|input|output|filter|sample|patch)\b\s*=/);
    for (const [f, key] of [['catspaws', 'wind'], ['shoremirror', 'shore'], ['figuremirror', 'figure']] as const) {
      const m = read(`render/${f}.ts`);
      expect(m).toContain(`key: '${key}'`);
      expect(m).not.toMatch(/new THREE\.Mesh\(/);
    }
    expect(read('render/terrain.ts')).not.toMatch(/lake-overlay|lakeOverlay/);
    expect(read('main.ts')).not.toMatch(/lake-overlay|lakeOverlay/); // no new hook lines
  });
});
