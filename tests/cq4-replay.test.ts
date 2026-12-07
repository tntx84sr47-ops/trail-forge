/* COMBAT CQ4-7 — replayability: rematch twists (timing only) and the arena best time. */
import { describe, expect, it } from 'vitest';
import { createGame } from '../shared/index.ts';
import type { Game, GameEvent } from '../shared/types.ts';
import { ARENAS, REMATCH_SEC, arenaRecords, tickArenas } from '../shared/combat/arenas.ts';
import { BOSS_DEFS, bossesOf, hurtBoss, spawnBoss, tickBosses } from '../shared/combat/bosses.ts';
import { FAMILY_MIN_TELE, HARDCORE_MIN_TELE } from '../shared/combat/mobs.ts';
import { TWISTS, clockText, noteFinish, twistFor } from '../shared/combat/rematch-twist.ts';
import { timeLine, twistLine, RematchLines } from '../client/src/combat/rematch-banner.ts';
import { combatWire } from '../server/world/wire.ts';
import { applySaveBlob, deserializeSave, serializeState } from '../shared/save.ts';

const A = ARENAS.find((a) => a.id === 'boss_breakwood')!;
const env = (g: Game) => ({ events: [] as GameEvent[], heightAt: g.heightAt });
const stand = (g: Game) => {
  const p = g.state.player.position;
  p.x = A.x + 3;
  p.z = A.z;
  p.y = g.heightAt(p.x, p.z);
};
/** Walk in, wait out any rematch wait, calm/defeat the boss in `steps` ticks of 0.05 s; returns the arena's events. */
function fight(g: Game, hitEvery = 10): GameEvent[] {
  stand(g);
  const e = env(g);
  for (let i = 0; i < 700 && !bossesOf(g.state).some((b) => b.id === A.id && b.mode !== 'calmed' && b.mode !== 'defeated'); i++) tickArenas(g.state, 0.5, e);
  const b = bossesOf(g.state).find((x) => x.id === A.id && x.mode !== 'calmed' && x.mode !== 'defeated')!;
  expect(b).toBeTruthy();
  for (let i = 0; i < 20000 && b.mode !== 'calmed' && b.mode !== 'defeated'; i++) {
    if (i % hitEvery === 0) hurtBoss(g.state, b, 50, e, 'net');
    tickBosses(g.state, 0.05, e);
    tickArenas(g.state, 0.05, e);
  }
  for (let i = 0; i < 4; i++) tickArenas(g.state, 0.05, e);
  for (let i = 0; i < 300; i++) tickBosses(g.state, 0.05, e); // the finished boss leaves (BOSS_FINISH_SEC)
  return e.events;
}
const times = (evs: GameEvent[]) => evs.filter((x) => x.type === 'boss' && x.name === 'time') as Extract<GameEvent, { type: 'boss' }>[];

describe('CQ4-7 twists', () => {
  it('none on the first meeting; rematches cycle through all three, the same for the same boss and finish', () => {
    expect(twistFor('boss_tinnik', 0)).toBe(null);
    for (const id of Object.keys(BOSS_DEFS)) {
      const seen = new Set([1, 2, 3].map((w) => twistFor(id, w)));
      expect(seen.size).toBe(3);
      expect(twistFor(id, 4)).toBe(twistFor(id, 1));
    }
    expect(TWISTS.length).toBe(3);
  });
  it('swift shortens wind-ups but never below the floors (Hardcore 0.6 s, Family 1.2 s)', () => {
    for (const fam of [false, true]) {
      const durOf = (tw?: 'swift') => {
        const g = createGame({ seed: 4 });
        g.state.familyMode = fam;
        if (!fam) g.state.parental.profile = 'adult';
        stand(g);
        const e = env(g);
        const b = spawnBoss(g.state, A.id, A.x, A.z, e)!;
        if (tw) b.tw = tw;
        for (let i = 0; i < 400 && !e.events.some((x) => x.type === 'boss' && x.name === 'telegraph'); i++) tickBosses(g.state, 0.05, e);
        return (e.events.find((x) => x.type === 'boss' && x.name === 'telegraph') as { dur: number }).dur;
      };
      const base = durOf();
      const swift = durOf('swift');
      expect(swift).toBeLessThanOrEqual(base);
      expect(swift).toBeGreaterThanOrEqual(fam ? FAMILY_MIN_TELE : HARDCORE_MIN_TELE);
      if (!fam) expect(swift).toBeLessThan(base); // Hardcore wind-ups sit above the floor, so swift is felt
    }
  });
  it('stubborn shortens a stagger; restless halves the quiet after a phase change', () => {
    const lastsFor = (tw: 'stubborn' | 'restless' | undefined, mode: 'stagger' | 'phase') => {
      const g = createGame({ seed: 5 });
      g.state.familyMode = true;
      stand(g);
      const e = env(g);
      const b = spawnBoss(g.state, A.id, A.x, A.z, e)!;
      if (tw) b.tw = tw;
      b.mode = mode;
      b.t = 0;
      let t = 0;
      while (b.mode === mode && t < 30) {
        tickBosses(g.state, 0.05, e);
        t += 0.05;
      }
      return t;
    };
    const def = BOSS_DEFS[A.id]!;
    expect(lastsFor('stubborn', 'stagger')).toBeLessThan(lastsFor(undefined, 'stagger') - def.staggerSec * 0.3);
    expect(lastsFor('restless', 'phase')).toBeLessThan(lastsFor(undefined, 'phase') - def.phaseSec * 0.4);
  });
  it('the arena gives the rematch its twist; the wire carries it to the phones', () => {
    const g = createGame({ seed: 9 });
    g.state.familyMode = true;
    fight(g);
    const e = env(g);
    for (let i = 0; i < REMATCH_SEC / 0.5 + 4; i++) tickArenas(g.state, 0.5, e);
    const b = bossesOf(g.state).find((x) => x.id === A.id)!;
    expect(b.tw).toBe(twistFor(A.id, 1));
    const w = combatWire(JSON.parse(JSON.stringify(g.state.combat))) as { bosses: { tw?: string }[] };
    expect(w.bosses[0]!.tw).toBe(b.tw);
  });
});

describe('CQ4-7 arena best time', () => {
  it('first finish sets the record; a slower rematch keeps it; a faster one beats it; the best survives a reload', () => {
    const g = createGame({ seed: 9 });
    g.state.familyMode = true;
    const t1 = times(fight(g, 10));
    expect(t1.length).toBe(1);
    expect(t1[0]!.record).toBe(true);
    expect(t1[0]!.best).toBeUndefined();
    const best1 = arenaRecords(g.state)[A.id]!.best!;
    expect(best1).toBe(t1[0]!.sec);
    const t2 = times(fight(g, 20)); // half the calming rate: slower
    expect(t2[0]!.record).toBe(false);
    expect(t2[0]!.best).toBe(best1);
    const g2 = createGame({ seed: 9 });
    applySaveBlob(g2.state, deserializeSave(serializeState(g.state))!);
    g2.state.familyMode = true;
    expect(arenaRecords(g2.state)[A.id]!.best).toBe(best1);
    const t3 = times(fight(g2, 4)); // much faster
    expect(t3[0]!.record).toBe(true);
    expect(t3[0]!.best).toBe(best1);
    expect(arenaRecords(g2.state)[A.id]!.best).toBeLessThan(best1);
  });
  it('noteFinish and the clock text', () => {
    const r: { best?: number } = {};
    expect(noteFinish(r, 134.4)).toEqual({ sec: 134, record: true });
    expect(noteFinish(r, 151)).toEqual({ sec: 151, best: 134, record: false });
    expect(noteFinish(r, 120)).toEqual({ sec: 120, best: 134, record: true });
    expect(clockText(134)).toBe('2:14');
    expect(clockText(59)).toBe('0:59');
  });
});

describe('CQ4-7 phone lines (RU / EN)', () => {
  it('twist line once per boss, only when near', () => {
    const r = new RematchLines();
    const b = { uid: 'b7', tw: 'swift', x: 0, z: 0, mode: 'approach' };
    expect(r.near(b, { x: 100, z: 0 }, false)).toBe(null);
    expect(r.near(b, { x: 10, z: 0 }, false)).toBe('Rematch: swift — wind-ups come faster');
    expect(r.near(b, { x: 10, z: 0 }, false)).toBe(null);
    expect(r.near({ ...b, uid: 'b8', tw: undefined as never }, { x: 1, z: 0 }, true)).toBe(null);
    expect(twistLine('stubborn', true)).toMatch(/^Повторная встреча: упрямый/);
  });
  it('time lines', () => {
    expect(timeLine({ sec: 134, record: true }, false, true)).toBe('Calmed in 2:14 — the arena record');
    expect(timeLine({ sec: 120, best: 134, record: true }, false, false)).toBe('2:00 — new best! (was 2:14)');
    expect(timeLine({ sec: 151, best: 134, record: false }, true, true)).toBe('Время 2:31 · рекорд 2:14');
    expect(timeLine({}, false, false)).toBe(null);
  });
});
