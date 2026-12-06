/**
 * WORLD WQ3 H5a — leading a string of horses on a rope (shared/world/horse-lead.ts), on the real room server RoomSim
 * with two members: dad ties up to 3 of his own horses and they walk in a line behind him (each behind the one before,
 * never further than the gap), keeping up over a long walk; the kid cannot tie dad's horses and dad's string follows
 * dad, not the kid; tying a stabled horse takes it out for free; at another stable they are led in one by one and leave
 * the rope; a horse left far behind slips the rope; untying lets them go; the rope is saved.
 */
import { describe, expect, it } from 'vitest';
import { RoomSim } from '../server/world/room-sim.ts';
import type { GameState, HorseState } from '../shared/types.ts';
import { applySaveBlob, decodeSaveCode, serializeState } from '../shared/save.ts';
import { createGame } from '../shared/index.ts';
import { horseIdentity } from '../shared/world/horse-life.ts';
import { LEAD, leadOf } from '../shared/world/horse-lead.ts';
import { stableGate, stables, stallPos } from '../shared/world/stables.ts';

const acc = (s: GameState, id: string) => (id === s.activeId ? s : (s.slices[id] as unknown as GameState));
const pos = (s: GameState, id: string) => acc(s, id).player.position;
const cmd = (r: RoomSim, who: string, c: object) => (r.command(who, c as never) as unknown as { ok: boolean }).ok;
const run = (r: RoomSim, sec: number) => {
  for (let t = 0; t < sec; t += 0.25) r.advance(0.25);
};

function room() {
  const r = new RoomSim({ seed: 5 });
  r.join('dad', { profile: 'adult', char: 'hero' });
  r.join('kid', { profile: 'child', char: 'hero' } as never);
  const s = r.game.state;
  s.familyMode = true;
  r.game.tick(0.2);
  const st = stables(s)[0]!;
  const g = stableGate(st);
  r.place('dad', g.x, g.z);
  r.place('kid', g.x + 1, g.z);
  const horses = s.horses.filter((q) => !q.tamed).slice(0, 4);
  horses.forEach((h, i) => {
    h.tamed = true;
    h.follow = 'stay'; // not whistled to follow: only the rope moves them
    Object.assign(horseIdentity(s, h), { owner: 'dad', herd: null, born: -60, stable: null });
    h.x = g.x + 1.5 + i * 0.6;
    h.z = g.z + 1;
  });
  r.game.tick(0.05);
  return { r, s, st, g, horses };
}

const dist = (a: { x: number; z: number }, b: { x: number; z: number }) => Math.hypot(a.x - b.x, a.z - b.z);

describe('WQ3 H5a lead a string of horses (two members, real room)', () => {
  it('dad ties 3 horses; they follow him in a line over a long walk; a 4th is refused; the kid cannot tie them', () => {
    const { r, s, g, horses } = room();
    expect(cmd(r, 'kid', { type: 'horseLead', on: true })).toBe(false); // none of hers
    expect(cmd(r, 'kid', { type: 'horseLead', horse: horses[0]!.id, on: true })).toBe(false);
    for (let i = 0; i < 3; i++) expect(cmd(r, 'dad', { type: 'horseLead', on: true })).toBe(true);
    expect(cmd(r, 'dad', { type: 'horseLead', on: true })).toBe(false); // rope full
    const rope = leadOf(s, 'dad');
    expect(rope).toHaveLength(LEAD.max);
    // dad walks 60 m away in steps (as if walking); the kid stays
    for (let k = 1; k <= 30; k++) {
      r.place('dad', g.x + k * 2, g.z + k * 0.5);
      run(r, 0.25);
    }
    run(r, 2);
    const hs = rope.map((id) => s.horses.find((h) => h.id === id)!) as HorseState[];
    const dad = pos(s, 'dad');
    expect(dist(hs[0]!, dad)).toBeLessThanOrEqual(LEAD.gapM + 0.3);
    expect(dist(hs[1]!, hs[0]!)).toBeLessThanOrEqual(LEAD.gapM + 0.3);
    expect(dist(hs[2]!, hs[1]!)).toBeLessThanOrEqual(LEAD.gapM + 0.3);
    expect(dist(hs[2]!, dad)).toBeGreaterThan(LEAD.gapM * 2); // a line, not a pile
    // the 4th horse, not tied, stayed by the stable; the kid did not drag dad's string
    expect(dist(horses.find((h) => !rope.includes(h.id))!, g)).toBeLessThan(6);
    expect(dist(hs[0]!, pos(s, 'kid'))).toBeGreaterThan(30);
  });

  it('a stabled horse is tied out for free; at the stable they are led in one by one and leave the rope', () => {
    const { r, s, st, g, horses } = room();
    const h = horses[0]!;
    const p = stallPos(st, 0);
    h.x = p.x;
    h.z = p.z;
    horseIdentity(s, h).stable = st.id;
    acc(s, 'dad').coins = 50;
    r.place('dad', p.x + 1, p.z);
    expect(cmd(r, 'dad', { type: 'horseLead', horse: h.id, on: true })).toBe(true);
    expect(horseIdentity(s, h).stable).toBeNull();
    expect(acc(s, 'dad').coins).toBe(50);
    r.place('dad', g.x, g.z);
    run(r, 2);
    expect(cmd(r, 'dad', { type: 'stable', op: 'in', horseId: h.id })).toBe(true);
    run(r, 0.5);
    expect(horseIdentity(s, h).stable).toBe(st.id);
    expect(leadOf(s, 'dad')).not.toContain(h.id);
  });

  it('a horse left far behind slips the rope; untying lets the rest go; the rope is saved', () => {
    const { r, s, g, horses } = room();
    cmd(r, 'dad', { type: 'horseLead', horse: horses[0]!.id, on: true });
    cmd(r, 'dad', { type: 'horseLead', horse: horses[1]!.id, on: true });
    const g2 = createGame({ seed: 5 } as never);
    applySaveBlob(g2.state, JSON.parse(decodeSaveCode(serializeState(s))));
    expect(g2.state.horseLife?.lead?.dad).toEqual([horses[0]!.id, horses[1]!.id]);
    r.place('dad', g.x + 200, g.z); // a jump far away
    run(r, 0.5);
    expect(leadOf(s, 'dad')).toEqual([]);
    expect(horses[0]!.follow).toBe('stay'); // waits where it slipped
    r.place('dad', horses[2]!.x, horses[2]!.z);
    cmd(r, 'dad', { type: 'horseLead', horse: horses[2]!.id, on: true });
    expect(cmd(r, 'dad', { type: 'horseLead', on: false })).toBe(true);
    expect(leadOf(s, 'dad')).toEqual([]);
  });
});
