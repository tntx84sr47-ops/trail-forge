/**
 * WORLD WQ3 H4b — stud service between two members of one room (shared/world/horse-market.ts horseStud + the stud rule
 * in shared/world/horse-breed.ts, driven through the real room server RoomSim): only the owner offers an adult stallion
 * at stud; another member's mare in the same stable breeds with it, paying the fee to the stallion's owner in the same
 * step; the foal belongs to the mare's owner; coins are conserved; a stallion not at stud, a withdrawn or sold one, too
 * few coins and a second breeding are refused; an offline stallion owner is still paid; it all survives save/load.
 */
import { describe, expect, it } from 'vitest';
import { RoomSim } from '../server/world/room-sim.ts';
import type { GameState } from '../shared/types.ts';
import { applySaveBlob, decodeSaveCode, serializeState } from '../shared/save.ts';
import { createGame } from '../shared/index.ts';
import { horseIdentity, studFee } from '../shared/world/horse-life.ts';
import { pregnancyOf } from '../shared/world/horse-breed.ts';
import { stableGate, stables, stallPos } from '../shared/world/stables.ts';

const acc = (s: GameState, id: string) => (id === s.activeId ? s : (s.slices[id] as unknown as GameState));
let n = 0;
const tx = () => `hs${n++}`;

function room() {
  const r = new RoomSim({ seed: 5 });
  r.join('dad', { profile: 'adult', char: 'hero' });
  r.join('kid', { profile: 'child', char: 'hero' } as never);
  const s = r.game.state;
  s.familyMode = true;
  r.game.tick(0.2);
  const st = stables(s)[0]!;
  const g = stableGate(st);
  for (const id of ['dad', 'kid']) {
    acc(s, id).coins = 100;
    r.place(id, g.x, g.z);
  }
  // dad's stallion and the kid's mare, both adults in the same stable, well kept
  const [sire, mare] = s.horses.filter((q) => !q.tamed);
  let i = 0;
  for (const [h, sex, owner] of [[sire!, 'stallion', 'dad'], [mare!, 'mare', 'kid']] as const) {
    h.tamed = true;
    const p = stallPos(st, i++);
    h.x = p.x;
    h.z = p.z;
    const id = horseIdentity(s, h);
    Object.assign(id, { sex, owner, herd: null, born: -60, stable: st.id, sire: undefined, dam: undefined });
    id.care = { water: 100, groom: 100, rest: 100 };
    h.hunger = h.maxHunger ?? 100;
  }
  r.game.tick(0.1);
  return { r, s, sire: sire!, mare: mare!, st };
}

const cmd = (r: RoomSim, who: string, c: object) => (r.command(who, c as never) as unknown as { ok: boolean }).ok;
const breed = (r: RoomSim, mare: string, sire: string) => cmd(r, 'kid', { type: 'horseBreed', mare, sire });

describe('WQ3 H4b stud service (two members, real room)', () => {
  it('dad offers his stallion at stud; the kid breeds her mare, paying dad in one step; the foal will be the kid\'s', () => {
    const { r, s, sire, mare } = room();
    expect(breed(r, mare.id, sire.id)).toBe(false); // not at stud yet
    expect(cmd(r, 'kid', { type: 'horseStud', horse: sire.id, fee: 30, txId: tx() })).toBe(false); // not the owner
    expect(cmd(r, 'dad', { type: 'horseStud', horse: mare.id, fee: 30, txId: tx() })).toBe(false); // not his, and a mare
    expect(cmd(r, 'dad', { type: 'horseStud', horse: sire.id, fee: 30, txId: tx() })).toBe(true);
    expect(studFee(s, sire.id)).toBe(30);
    const total0 = acc(s, 'dad').coins + acc(s, 'kid').coins;
    expect(breed(r, mare.id, sire.id)).toBe(true);
    expect(acc(s, 'dad').coins).toBe(130);
    expect(acc(s, 'kid').coins).toBe(70);
    expect(acc(s, 'dad').coins + acc(s, 'kid').coins).toBe(total0);
    const p = pregnancyOf(s, mare.id)!;
    expect(p.sire).toBe(sire.id);
    expect(p.foal.owner).toBe('kid');
    expect(horseIdentity(s, sire).owner).toBe('dad'); // the stallion stays dad's
    // a second tap: the mare is already expecting, nothing is paid twice
    expect(breed(r, mare.id, sire.id)).toBe(false);
    expect(acc(s, 'kid').coins).toBe(70);
  });

  it('refused: too few coins, withdrawn, sold stallion; dad cannot breed his stallion with the kid\'s mare', () => {
    const { r, s, sire, mare } = room();
    cmd(r, 'dad', { type: 'horseStud', horse: sire.id, fee: 30, txId: tx() });
    acc(s, 'kid').coins = 10;
    expect(breed(r, mare.id, sire.id)).toBe(false);
    acc(s, 'kid').coins = 100;
    expect(cmd(r, 'dad', { type: 'horseBreed', mare: mare.id, sire: sire.id })).toBe(false); // not his mare
    expect(cmd(r, 'dad', { type: 'horseStud', horse: sire.id, fee: null, txId: tx() })).toBe(true);
    expect(studFee(s, sire.id)).toBeNull();
    expect(breed(r, mare.id, sire.id)).toBe(false);
    // offered again, then sold to someone else: the old offer no longer counts
    cmd(r, 'dad', { type: 'horseStud', horse: sire.id, fee: 30, txId: tx() });
    horseIdentity(s, sire).owner = 'mom';
    expect(studFee(s, sire.id)).toBeNull();
    expect(breed(r, mare.id, sire.id)).toBe(false);
    expect(acc(s, 'kid').coins).toBe(100);
    expect(pregnancyOf(s, mare.id)).toBeUndefined();
  });

  it('a foal cannot be offered at stud; a replayed offer is refused; offers survive save/load', () => {
    const { r, s, sire } = room();
    horseIdentity(s, sire).born = s.simTime; // a newborn
    expect(cmd(r, 'dad', { type: 'horseStud', horse: sire.id, fee: 30, txId: tx() })).toBe(false);
    horseIdentity(s, sire).born = -60;
    const t = tx();
    expect(cmd(r, 'dad', { type: 'horseStud', horse: sire.id, fee: 45, txId: t })).toBe(true);
    expect(cmd(r, 'dad', { type: 'horseStud', horse: sire.id, fee: null, txId: t })).toBe(false);
    expect(studFee(s, sire.id)).toBe(45);
    const g2 = createGame({ seed: 5 } as never);
    applySaveBlob(g2.state, JSON.parse(decodeSaveCode(serializeState(s))));
    expect(studFee(g2.state, sire.id)).toBe(45);
  });
});
