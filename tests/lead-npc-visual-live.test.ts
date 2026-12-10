import { describe, it, expect } from 'vitest';
import { npcVisualDelta } from '../client/src/actors/npc-visual-live';

const mk = () => ({ userData: {} as Record<string, unknown>, position: { x: 0, y: 0, z: 0 } });
const look = { child: false, elder: false, seed: 12 };

describe('npc visual layer', () => {
  it('idle breathes a little and never moves the actor', () => {
    const m = mk(); let max = 0;
    for (let i = 0; i < 120; i++) { const d = npcVisualDelta(m, look, 'idle', 1 / 30, false); max = Math.max(max, Math.abs(d.torsoX)); }
    expect(max).toBeGreaterThan(0.005); expect(max).toBeLessThan(0.06);
    expect(m.position).toEqual({ x: 0, y: 0, z: 0 });
  });
  it('no breath layer during work or walk', () => {
    const m = mk();
    for (let i = 0; i < 60; i++) { const d = npcVisualDelta(m, look, 'work', 1 / 30, true); expect(Math.abs(d.torsoX)).toBeLessThan(1e-6); }
  });
  it('walking uphill leans forward, flat does not', () => {
    const up = mk(), flat = mk(); let lu = 0, lf = 0;
    for (let i = 1; i <= 90; i++) {
      up.position = { x: i * 0.04, y: i * 0.02, z: 0 }; flat.position = { x: i * 0.04, y: 0, z: 0 };
      lu = npcVisualDelta(up, look, 'walk', 1 / 30, false).torsoX; lf = npcVisualDelta(flat, look, 'walk', 1 / 30, false).torsoX;
    }
    expect(lu).toBeGreaterThan(0.03); expect(Math.abs(lf)).toBeLessThan(0.005);
  });
});
