/* BOSS-GROUND-MARKS: pure model (shared/combat/boss-marks-model.ts). */
import { describe, expect, it } from 'vitest';
import bossesJson from '../data/bosses.json';
import { MARKS, MARK_OF, markAlpha, markGone, markOf, markPieces, markSeed, markWear, type MarkKind } from '../shared/combat/boss-marks-model.ts';

const bosses = (bossesJson as unknown as { bosses: { id: string; attacks: { id: string; shape: string; radius: number; length?: number; angle?: number }[] }[] }).bosses;

describe('BOSS-GROUND-MARKS model', () => {
  it('every boss attack is classified; physical blows mark, calls and magic do not', () => {
    for (const b of bosses) for (const a of b.attacks) expect(a.id in MARK_OF, `${b.id}:${a.id}`).toBe(true);
    for (const id of ['charge', 'stomp', 'antler_sweep', 'stamp', 'guardian_slam']) expect(markOf(id), id).not.toBeNull();
    for (const id of ['bugle', 'moon_call', 'spore_cloud', 'storm_ring', 'command', 'net_cast']) expect(markOf(id), id).toBeNull();
    expect(markOf(null)).toBeNull();
    expect(markOf('nope')).toBeNull();
    // the White Elk (snow lair) leaves something on every physical blow
    expect(markOf('antler_sweep')).toBe('scuff');
    expect(markOf('stamp')).toBe('pits');
  });

  it('pieces lie inside the telegraphed area (the mark is where the blow landed)', () => {
    for (const b of bosses) for (const a of b.attacks) {
      const kind = markOf(a.id);
      if (!kind) continue;
      const L = a.length ?? a.radius;
      const ps = markPieces({ kind, x: 10, z: -5, yaw: 0.7, radius: a.radius, length: L, angle: a.angle, seed: markSeed('u1', 3) });
      expect(ps.length, a.id).toBeGreaterThan(8);
      const reach = kind === 'crater' ? Math.max(1.2, a.radius * 0.55) * 1.4 + 0.5 : Math.max(a.radius, L, 2) * 1.1 + 1;
      for (const p of ps) {
        expect(Math.hypot(p.x - 10, p.z + 5), a.id).toBeLessThan(reach);
        expect(p.w).toBeGreaterThan(0);
        expect(p.l).toBeGreaterThan(0);
        expect([0, 1]).toContain(p.tone);
      }
    }
  });

  it('a furrow runs forward along the blow; a scuff stays in front; a crater is centred', () => {
    const yaw = 0; // forward = +z
    const f = markPieces({ kind: 'furrow', x: 0, z: 0, yaw, radius: 2.1, length: 8, seed: 5 }).filter((p) => p.tone === 0);
    expect(Math.min(...f.map((p) => p.z))).toBeGreaterThan(0);
    expect(Math.max(...f.map((p) => p.z))).toBeGreaterThan(6);
    for (const p of f) expect(Math.abs(p.x)).toBeLessThan(0.2);
    const s = markPieces({ kind: 'scuff', x: 0, z: 0, yaw, radius: 3.7, length: 6, angle: 1.4, seed: 9 });
    for (const p of s) expect(p.z).toBeGreaterThan(0);
    const c = markPieces({ kind: 'crater', x: 3, z: 4, yaw, radius: 3.4, length: 3.4, seed: 2 });
    const mx = c.reduce((a, p) => a + p.x, 0) / c.length, mz = c.reduce((a, p) => a + p.z, 0) / c.length;
    expect(Math.hypot(mx - 3, mz - 4)).toBeLessThan(0.8);
    expect(c[0].w).toBeGreaterThan(1.5); // the bowl
  });

  it('seeded: the same blow looks the same, another blow differs', () => {
    const k: MarkKind = 'crater';
    const a = markPieces({ kind: k, x: 0, z: 0, yaw: 0, radius: 3, length: 3, seed: markSeed('b', 1) });
    const b = markPieces({ kind: k, x: 0, z: 0, yaw: 0, radius: 3, length: 3, seed: markSeed('b', 1) });
    const c = markPieces({ kind: k, x: 0, z: 0, yaw: 0, radius: 3, length: 3, seed: markSeed('b', 2) });
    expect(a).toEqual(b);
    expect(a).not.toEqual(c);
  });

  it('a mark holds, then fades out; rain wears it faster; the budget fits the cap', () => {
    expect(markAlpha(0)).toBe(1);
    expect(markAlpha(MARKS.holdS)).toBe(1);
    expect(markAlpha(MARKS.holdS + MARKS.fadeS / 2)).toBeCloseTo(0.5);
    expect(markGone(MARKS.holdS + MARKS.fadeS)).toBe(true);
    expect(markGone(MARKS.holdS)).toBe(false);
    expect(markWear('rain')).toBeGreaterThan(markWear('clear'));
    expect(markWear('storm')).toBeGreaterThan(markWear('rain'));
    let worst = 0;
    for (const b of bosses) for (const a of b.attacks) { const kd = markOf(a.id); if (kd) worst = Math.max(worst, markPieces({ kind: kd, x: 0, z: 0, yaw: 0, radius: a.radius, length: a.length ?? a.radius, angle: a.angle, seed: 1 }).length); }
    expect(worst * MARKS.maxMarks * 0.75).toBeLessThan(MARKS.cap * 1.5);
    expect(worst).toBeLessThan(60);
  });
});
