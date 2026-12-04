/* B1 K6 — live capture: odds from size, gear, skill (levelStats), Luna, pity and the Family floor; the state machine
   alert → calm → captured with soft failure; real darts through the game's projectile path. */
import { describe, it, expect } from 'vitest';
import { createGame } from '../shared/index.ts';
import type { AnimalState, Game, GameEvent } from '../shared/types.ts';
import {
  CALM_SEC,
  FAMILY_FLOOR,
  KEEP_ON_WAKE,
  captureHit,
  captureOdds,
  captureRecords,
  pen,
  sizeOf,
  tickCapture,
} from '../shared/combat/capture.ts';

const env = () => ({ events: [] as GameEvent[] });
function lone(kind: string, family = true, seed = 3): { g: Game; a: AnimalState } {
  const g = createGame({ seed });
  g.state.familyMode = family;
  g.state.parental.hardcoreUnlocked = !g.state.familyMode; // K7: Hardcore = Family off + unlock
  const a = { ...(g.state.animals[0] as AnimalState), id: `t_${kind}`, kind, fear: 0, x: 40, z: 40 };
  a.y = g.heightAt(a.x, a.z);
  g.state.animals.length = 0;
  g.state.animals.push(a);
  return { g, a };
}

describe('B1 K6: odds', () => {
  it('bigger animals are harder; a net beats a dart; skill grows with level (levelStats), capped', () => {
    const o = (kind: string, gear: 'dart' | 'net' = 'net', level = 1) => captureOdds({ kind, gear, level, family: false });
    expect(sizeOf('rabbit')).toBe('small');
    expect(sizeOf('deer')).toBe('medium');
    expect(sizeOf('elk')).toBe('large');
    expect(sizeOf('alligator')).toBe('croc');
    expect(o('rabbit')).toBeGreaterThan(o('deer'));
    expect(o('deer')).toBeGreaterThan(o('elk'));
    expect(o('elk')).toBeGreaterThan(o('crocodile'));
    expect(o('deer', 'net')).toBeGreaterThan(o('deer', 'dart'));
    expect(o('deer', 'net', 30)).toBeGreaterThan(o('deer', 'net', 1));
    expect(o('deer', 'net', 150)).toBeLessThanOrEqual(0.55 * 1.5 + 1e-9);
  });

  it('Luna helping adds 10 %, each failed try adds 15 %, Family never below 50 %', () => {
    const base = captureOdds({ kind: 'crocodile', gear: 'dart', level: 1, family: false });
    expect(captureOdds({ kind: 'crocodile', gear: 'dart', level: 1, family: false, luna: true })).toBeCloseTo(base * 1.1, 9);
    expect(captureOdds({ kind: 'crocodile', gear: 'dart', level: 1, family: false, tries: 2 })).toBeCloseTo(base + 0.3, 9);
    expect(base).toBeLessThan(FAMILY_FLOOR);
    expect(captureOdds({ kind: 'crocodile', gear: 'dart', level: 1, family: true })).toBe(FAMILY_FLOOR);
    expect(captureOdds({ kind: 'crocodile', gear: 'dart', level: 1, family: false, tries: 10 })).toBe(1);
  });
});

describe('B1 K6: state machine', () => {
  it('an elk: alert hits fill the calm bar, then it sleeps where it stands; a capture roll ends it in the pen', () => {
    const { g, a } = lone('elk');
    const e = env();
    expect(captureHit(g.state, a, 'dart', e)).toBe('alert');
    expect(captureRecords(g.state)[a.id]).toMatchObject({ stage: 'alert' });
    expect(captureHit(g.state, a, 'dart', e)).toBe('alert');
    let r = captureHit(g.state, a, 'dart', e); // third dart: 1.2 ≥ 1 → asleep, quick catch rolled
    let n = 0;
    while (r !== 'capture' && n++ < 10) {
      expect(captureRecords(g.state)[a.id]!.stage).toBe('calm');
      r = captureHit(g.state, a, 'net', e);
    }
    expect(r).toBe('capture');
    expect(captureRecords(g.state)[a.id]).toBeUndefined();
    expect(pen(g.state)).toEqual([{ kind: 'elk', n: 1 }]);
    expect(e.events.some((x) => x.type === 'fx' && x.name === 'capture:alert')).toBe(true);
  });

  it('failure is soft: a miss keeps it asleep, raises the next chance, and pity guarantees a catch', () => {
    const { g, a } = lone('crocodile', false);
    const recs = captureRecords(g.state);
    recs[a.id] = { stage: 'calm', calm: 1, t: CALM_SEC, tries: 0, x: a.x, z: a.z };
    const e = env();
    let tries = 0;
    let r = captureHit(g.state, a, 'dart', e);
    while (r !== 'capture') {
      expect(r).toBe('almost');
      expect(recs[a.id]!.stage).toBe('calm');
      tries++;
      r = captureHit(g.state, a, 'dart', e);
    }
    expect(tries).toBeLessThanOrEqual(5); // 0.28 + 0.15 × tries reaches 1 by the 5th miss
  });

  it('a calm animal stays put; when the calm time runs out it wakes with 60 % of the bar; alert calm fades', () => {
    const { g, a } = lone('deer');
    const recs = captureRecords(g.state);
    recs[a.id] = { stage: 'calm', calm: 1, t: CALM_SEC, tries: 0, x: a.x, z: a.z };
    const x0 = a.x;
    const e = env();
    for (let i = 0; i < CALM_SEC * 20 - 2; i++) {
      a.x += 0.3; // the herd AI tries to walk it away
      tickCapture(g.state, 0.05, e);
      expect(a.x).toBe(x0);
    }
    for (let i = 0; i < 4; i++) tickCapture(g.state, 0.05, e);
    expect(recs[a.id]).toMatchObject({ stage: 'alert' });
    expect(recs[a.id]!.calm).toBeCloseTo(KEEP_ON_WAKE, 1);
    expect(e.events.some((x) => x.type === 'fx' && x.name === 'capture:wake')).toBe(true);
    for (let i = 0; i < 200; i++) tickCapture(g.state, 0.05, e);
    expect(recs[a.id]).toBeUndefined(); // forgot about it after ~8 s
  });
});

describe('B1 K6: through the game', () => {
  /** Drop a dart right on the animal: the game's own projectile step lands it. */
  const dart = (g: Game, a: AnimalState, kind: 'dart' | 'net' = 'dart') => {
    g.state.projectiles.push({ id: `t${g.state.projectiles.length}_${Math.random()}`, kind, x: a.x, y: a.y + 0.6, z: a.z, vx: 0, vy: 0, vz: 0, life: 0.3 });
    g.tick(0.05);
  };
  it('one dart on an elk only alerts it (+2 careful shot, no album, no capture event); calming then netting captures it', () => {
    const { g, a } = lone('elk');
    g.state.player.position.x = a.x - 8;
    g.state.player.position.z = a.z;
    const s0 = g.state.captureScore;
    const caught: GameEvent[] = [];
    const orig = g.drainEvents.bind(g);
    dart(g, a);
    caught.push(...orig());
    expect(g.state.captureScore).toBe(s0 + 2);
    expect(caught.some((e) => e.type === 'capture')).toBe(false);
    expect(g.state.album.includes('elk')).toBe(false);
    for (let i = 0; i < 12 && !caught.some((e) => e.type === 'capture'); i++) {
      // keep it near the dart spot (it flees between shots)
      dart(g, a, i < 2 ? 'dart' : 'net');
      caught.push(...orig());
    }
    expect(caught.some((e) => e.type === 'capture')).toBe(true);
    expect(g.state.album.includes('elk')).toBe(true);
    expect(pen(g.state).find((p) => p.kind === 'elk')?.n).toBe(1);
  });

  it('photo-only animals stay photo-only (never enter the capture states)', () => {
    const { g, a } = lone('manatee');
    dart(g, a);
    expect(captureRecords(g.state)[a.id]).toBeUndefined();
    expect(g.state.album.includes('manatee')).toBe(true);
  });

  it('a dart starts one capture record for that animal only', () => {
    const { g, a } = lone('deer');
    captureHit(g.state, a, 'dart', env());
    expect(Object.keys(captureRecords(g.state))).toEqual([a.id]);
  });
});
