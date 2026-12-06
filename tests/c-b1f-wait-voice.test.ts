// C-B1f: soft sounds of creatures waiting their turn (client/src/combat/wait-voice.ts, pure, no three).
import { describe, it, expect } from 'vitest';
import { A3_SPECS } from '../client/src/audio/a3-defs.ts';
import { AGAIN, FIRST, GAP, WAIT_VOICE, WaitVoices, type WaitMob } from '../client/src/combat/wait-voice.ts';
import { MOB_DEFS } from '../shared/combat/mobs.ts';

const specs = A3_SPECS as Record<string, { restricted: boolean }>;

function rng(seed: number) {
  let s = seed >>> 0;
  return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 2 ** 32);
}

const pack = (n: number, wt = true): WaitMob[] =>
  Array.from({ length: n }, (_, i) => ({ uid: `w${i}`, id: 'touched_wolf', x: i, z: 0, ...(wt ? { wt: 1 as const } : {}) }));

describe('C-B1f waiting voices', () => {
  it('uses only EXISTING voices; the Family voice is never a restricted one; every turn-taker has one', () => {
    for (const [id, v] of Object.entries(WAIT_VOICE)) {
      expect(specs[v.family], v.family).toBeTruthy();
      expect(specs[v.hardcore], v.hardcore).toBeTruthy();
      expect(specs[v.family]!.restricted, `${id} family voice`).toBe(false);
    }
    for (const [id, d] of Object.entries(MOB_DEFS)) if ((d as { turns?: boolean }).turns) expect(WAIT_VOICE[id], id).toBeTruthy();
  });

  it('a creature that never waits is silent; a waiting one sounds first after FIRST s, then every AGAIN s', () => {
    const w = new WaitVoices(rng(1));
    const dt = 0.05;
    let t = 0;
    for (; t < 10; t += dt) expect(w.tick(pack(1, false), dt, true)).toEqual([]);
    const times: number[] = [];
    for (t = 0; t < 30; t += dt) for (const c of w.tick(pack(1), dt, true)) times.push(t), expect(c.id).toBe('touched_wolf_breath');
    expect(times[0]!).toBeGreaterThanOrEqual(FIRST[0] - dt);
    expect(times[0]!).toBeLessThanOrEqual(FIRST[1] + dt);
    for (let i = 1; i < times.length; i++) {
      expect(times[i]! - times[i - 1]!).toBeGreaterThanOrEqual(AGAIN[0] - dt);
      expect(times[i]! - times[i - 1]!).toBeLessThanOrEqual(AGAIN[1] + dt);
    }
  });

  it('a pack of six never sounds closer than GAP s apart, and Hardcore picks the growl', () => {
    const w = new WaitVoices(rng(7));
    const dt = 1 / 30;
    const times: number[] = [];
    for (let t = 0; t < 60; t += dt) {
      const cues = w.tick(pack(6), dt, false);
      expect(cues.length).toBeLessThanOrEqual(1);
      for (const c of cues) times.push(t), expect(c.id).toBe('touched_wolf_growl');
    }
    expect(times.length).toBeGreaterThan(20); // the pack is heard
    for (let i = 1; i < times.length; i++) expect(times[i]! - times[i - 1]!).toBeGreaterThanOrEqual(GAP - dt);
  });

  it('when a creature stops waiting its timer is forgotten (a new wait starts with FIRST again)', () => {
    const w = new WaitVoices(() => 0);
    const dt = 0.1;
    let heard = 0;
    for (let i = 0; i < 5; i++) heard += w.tick(pack(1), dt, true).length; // 0.5 s < FIRST[0]
    expect(heard).toBe(0);
    w.tick(pack(1, false), dt, true);
    for (let i = 0; i < 5; i++) heard += w.tick(pack(1), dt, true).length;
    expect(heard).toBe(0);
    for (let i = 0; i < 3; i++) heard += w.tick(pack(1), dt, true).length;
    expect(heard).toBe(1);
  });
});
