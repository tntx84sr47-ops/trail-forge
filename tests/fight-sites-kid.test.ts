/* COMBAT FIGHT-SITES-KID — who calmed a lair boss (recorded, saved), and the kid map's paw clusters. */
import { describe, expect, it } from 'vitest';
import { createGame } from '../shared/index.ts';
import type { Game, GameEvent } from '../shared/types.ts';
import { ARENAS, BY_MAX, addFinishers, arenaRecords, tickArenas } from '../shared/combat/arenas.ts';
import { bossesOf, hurtBoss, tickBosses } from '../shared/combat/bosses.ts';
import { pawCluster, TOES } from '../shared/combat/kid-paws.ts';
import { applySaveBlob, deserializeSave, serializeState } from '../shared/save.ts';

const A = ARENAS.find((a) => a.id === 'boss_breakwood')!;
function calm(g: Game): void {
  const p = g.state.player.position;
  p.x = A.x + 3;
  p.z = A.z;
  p.y = g.heightAt(p.x, p.z);
  const e = { events: [] as GameEvent[], heightAt: g.heightAt };
  for (let i = 0; i < 700 && !bossesOf(g.state).some((b) => b.id === A.id && b.mode !== 'calmed'); i++) tickArenas(g.state, 0.5, e);
  const b = bossesOf(g.state).find((x) => x.id === A.id && x.mode !== 'calmed')!;
  expect(b).toBeTruthy();
  for (let i = 0; i < 20000 && b.mode !== 'calmed' && b.mode !== 'defeated'; i++) {
    if (i % 10 === 0) hurtBoss(g.state, b, 50, e, 'net');
    tickBosses(g.state, 0.05, e);
    tickArenas(g.state, 0.05, e);
  }
  for (let i = 0; i < 4; i++) tickArenas(g.state, 0.05, e);
}

describe('FIGHT-SITES-KID who calmed it', () => {
  it('addFinishers: no repeats, the earliest kept, capped', () => {
    expect(addFinishers(undefined, ['a', 'b'])).toEqual(['a', 'b']);
    expect(addFinishers(['a'], ['b', 'a'])).toEqual(['a', 'b']);
    const many = addFinishers([], ['1', '2', '3', '4', '5', '6', '7', '8']);
    expect(many.length).toBe(BY_MAX);
    expect(many[0]).toBe('1');
  });

  it('a lair finish records the family member, and a save / load keeps it', () => {
    const g = createGame({ seed: 7 });
    calm(g);
    const r = arenaRecords(g.state)[A.id]!;
    expect(r.wins).toBe(1);
    expect(r.by).toEqual([g.state.activeId]);
    const g2 = createGame({ seed: 7 });
    applySaveBlob(g2.state, deserializeSave(serializeState(g.state))!);
    expect(arenaRecords(g2.state)[A.id]?.by).toEqual([g.state.activeId]);
  });

  it('an old save without names loads with none', () => {
    const g = createGame({ seed: 8 });
    arenaRecords(g.state)[A.id] = { wins: 2 };
    const g2 = createGame({ seed: 8 });
    applySaveBlob(g2.state, deserializeSave(serializeState(g.state))!);
    expect(arenaRecords(g2.state)[A.id]?.wins).toBe(2);
    expect(arenaRecords(g2.state)[A.id]?.by).toBeUndefined();
  });
});

describe('FIGHT-SITES-KID paw clusters', () => {
  it('boss = 3 big prints, creature = 4 small, all near the site centre, stable per seed', () => {
    const b = pawCluster(true, 123);
    const m = pawCluster(false, 123);
    expect(b.length).toBe(3);
    expect(m.length).toBe(4);
    expect(b[0]!.s).toBeGreaterThan(m[0]!.s);
    for (const p of [...b, ...m]) expect(Math.hypot(p.x, p.y)).toBeLessThan(1.3);
    expect(pawCluster(false, 99)).toEqual(pawCluster(false, 99));
    expect(TOES.length).toBe(4);
  });
});
