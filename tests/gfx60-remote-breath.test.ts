import { describe, expect, it } from 'vitest';
import { breathStep, mouthOf, type Subject } from '../client/src/actors/folk-breath-model.ts';
import { readFileSync } from 'node:fs';

const src = (f: string) => readFileSync(new URL(`../client/src/${f}`, import.meta.url), 'utf8');

describe('GFX-60 other family members breathe in the cold', () => {
  it('a remote adult and a remote child breathe in frosty air at their own mouth height; a swimmer does not', () => {
    const at = (uid: string, kind: Subject['kind'], extra: Partial<Subject> = {}): Subject => ({ uid, kind, x: 2, y: 0, z: 0, yaw: 0, speed: 0, ...extra });
    const subs = [at('remote:B', 'adult'), at('remote:C', 'child'), at('remote:D', 'adult', { swimming: true })];
    const timers = new Map<string, number>([['remote:B', 0], ['remote:C', 0], ['remote:D', 0]]);
    const r = breathStep(subs, 0.1, 25, 0.5, 'fog', timers, 0, 0, 6, () => 0.5);
    const by = new Set(r.puffs.map((p) => p.uid));
    expect(by.has('remote:B')).toBe(true);
    expect(by.has('remote:C')).toBe(true);
    expect(by.has('remote:D')).toBe(false);
    expect(mouthOf(subs[1]!).y).toBeLessThan(mouthOf(subs[0]!).y);
    // a warm clear day at sea level: no puffs
    const warm = breathStep(subs, 0.1, 900, 0, 'clear', new Map(), 0, 0, 6, () => 0.5);
    expect(warm.puffs.length).toBe(0);
  });

  it('remote-held hands each visible member rig to folk breath and clears it when they leave or sleep', () => {
    const fb = src('actors/folk-breath.ts');
    expect(fb).toContain('export const remoteBreathers');
    expect(fb).toMatch(/add\(`remote:\$\{id\}`/);
    const rh = src('net/remote-held.ts');
    expect(rh).toContain('this.breathe(state, v, root)');
    expect(rh).toContain('remoteBreathers.delete(v.id)');
    expect(rh).toMatch(/for \(const id of \[\.\.\.remoteBreathers\.keys\(\)\]\) if \(!seen\.has\(id\)\) remoteBreathers\.delete\(id\)/);
    expect(rh).toContain("getObjectByName(SOCKET) ? 'adult' : 'child'");
  });
});
