/* ==== LIVEOPS ==== S-45b0bb6: the nightly physics soak's verdict (scripts/phys-soak.mjs), and that the nightly runs it. */
import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
// @ts-expect-error plain .mjs script, no types
import { judgePhys, PROTOCOL, squareDir } from '../scripts/phys-soak.mjs';
import { PROTOCOL as HUB_PROTOCOL } from '../server/world/hub.ts';
import { PHYS_SLOW_STEP_US } from '../server/world/hub-vitals.ts';

const h = (o: Record<string, number>) => ({ physWorlds: 1, physSlowSteps: 0, physErrorRooms: 0, ...o });

describe('S-45b0bb6: phys soak verdict', () => {
  it('ok when the room has physics and steps fast', () => expect(judgePhys([h({}), h({})])).toBe('ok'));
  it('a Jolt error on any read is red', () => expect(judgePhys([h({}), h({ physErrorRooms: 1 })])).toBe('error'));
  it('slow only when BOTH reads are slow (one blip is not red)', () => {
    expect(judgePhys([h({ physSlowSteps: 1 }), h({})])).toBe('ok');
    expect(judgePhys([h({ physSlowSteps: 1 }), h({ physSlowSteps: 1 })])).toBe('slow');
  });
  it('no physics worlds at all → nophys (TF_PHYS missing); an old server without the fields too', () => {
    expect(judgePhys([h({ physWorlds: 0 }), h({ physWorlds: 0 })])).toBe('nophys');
    expect(judgePhys([{}, {}])).toBe('nophys');
    expect(judgePhys([])).toBe('nophys');
  });
  it('speaks the hub protocol; the 2 ms line is the hub one', () => {
    expect(PROTOCOL).toBe(HUB_PROTOCOL);
    expect(PHYS_SLOW_STEP_US).toBe(2000);
  });
  it('the nightly starts a TF_PHYS=1 server and soaks it; never the deploy job (it makes a room)', () => {
    const y = readFileSync('.github/workflows/nightly-live.yml', 'utf8');
    expect(y).toMatch(/TF_PHYS=1[^\n]*node server\/dist\/tf2\.mjs/);
    expect(y).toContain('node scripts/phys-soak.mjs http://127.0.0.1:8793');
    expect(readFileSync('.github/workflows/deploy-server.yml', 'utf8')).not.toContain('phys-soak');
  });
});

describe('S-f1aee25: the soak player walks a square', () => {
  it('4 s per side, all four directions, unit length, then round again', () => {
    const dirs = [0, 4000, 8000, 12000].map((t) => squareDir(t));
    expect(dirs).toEqual([{ x: 1, z: 0 }, { x: 0, z: 1 }, { x: -1, z: 0 }, { x: 0, z: -1 }]);
    expect(squareDir(3999)).toEqual({ x: 1, z: 0 });
    expect(squareDir(16000)).toEqual({ x: 1, z: 0 });
  });
  it('the move command is the game\'s own (shared/types.ts move x/z)', () => {
    expect(readFileSync('shared/types.ts', 'utf8')).toContain("{ type: 'move'; x: number; z: number");
    expect(readFileSync('scripts/phys-soak.mjs', 'utf8')).toContain("c: { type: 'move', x: d.x, z: d.z }");
  });
});
describe('S-031adc7: the health soak prints the busy minutes', () => {
  it('busyMin24h and busyMax24h in each read line', () => {
    const src = readFileSync('scripts/health-soak.mjs', 'utf8');
    expect(src).toContain('busyMin24h ${h.busyMin24h');
    expect(src).toContain('busyMax24h ${h.busyMax24h');
  });
});
