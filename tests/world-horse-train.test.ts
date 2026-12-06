/**
 * WORLD WQ3 H2b — horses learn by doing (shared/world/horse-train.ts): riding raises speed and stamina skills with
 * diminishing gains (galloping counts more), good care raises calm, foals do not train, the stamina pool follows breed
 * and skill, the ride speed factor follows breed and skill, a calm horse keeps its care longer, and it all survives
 * save/load.
 */
import { describe, expect, it } from 'vitest';
import { createGame } from '../shared/index.ts';
import { DAY_SEC } from '../shared/building.ts';
import { applySaveBlob, decodeSaveCode, serializeState } from '../shared/save.ts';
import { ARCHETYPES, horseIdentity } from '../shared/world/horse-life.ts';
import { TRAIN, horseStaminaMax, horseTrain, horseTrainSpeedMul, tickHorseTrain, trainMap } from '../shared/world/horse-train.ts';

type G = ReturnType<typeof createGame>;

function setup() {
  const g = createGame({ seed: 5, worldV: 1, mapId: 'moontrail' } as never);
  g.tick(0.1);
  const h = g.state.horses.find((q) => q.tamed)!;
  const id = horseIdentity(g.state, h);
  id.born = -50; // adult
  return { g, h, id };
}
/** Walk the ridden horse in a straight line, `m` metres at `v` m/s, through the pure tick. */
function ride(g: G, h: { x: number; z: number; mounted: boolean }, m: number, v = 9, gallop = false) {
  h.mounted = true;
  g.state.player.mounted = true;
  g.state.player.sprinting = gallop;
  const dt = 0.1;
  const ev: never[] = [];
  tickHorseTrain(g.state, dt, ev);
  for (let s = 0; s < m; s += v * dt) {
    h.x += v * dt;
    tickHorseTrain(g.state, dt, ev);
  }
  return ev as { type: string; key?: string }[];
}

describe('WQ3 H2b horse training', () => {
  it('riding raises speed and stamina with diminishing gains; galloping counts more', () => {
    const { g, h } = setup();
    ride(g, h, 2000);
    const a = { ...horseTrain(g.state, h) };
    expect(a.km).toBeCloseTo(2, 1);
    expect(a.speed).toBeGreaterThan(0.08);
    expect(a.speed).toBeLessThan(0.11);
    expect(a.stamina).toBeGreaterThan(a.speed);
    // the next 2 km add less than the first 2
    ride(g, h, 2000);
    const b = { ...horseTrain(g.state, h) };
    expect(b.speed - a.speed).toBeLessThan(a.speed);
    // galloping
    const c = setup();
    ride(c.g, c.h, 2000, 9, true);
    expect(horseTrain(c.g.state, c.h).speed).toBeGreaterThan(a.speed * 1.4);
  });

  it('a long ride never goes past 1 and milestone toasts come once', () => {
    const { g, h } = setup();
    const ev = ride(g, h, 60000, 30);
    const t = horseTrain(g.state, h);
    expect(t.speed).toBeLessThanOrEqual(1);
    expect(t.stamina).toBeLessThanOrEqual(1);
    const keys = ev.filter((e) => e.type === 'toast').map((e) => e.key);
    expect(keys.filter((k) => k === 'toast.horse_train_stamina').length).toBe(3);
  });

  it('foals do not train; teleports do not count', () => {
    const { g, h, id } = setup();
    id.born = 0; // newborn
    ride(g, h, 2000);
    expect(horseTrain(g.state, h).speed).toBe(0);
    id.born = -50;
    h.mounted = true;
    g.state.player.mounted = true;
    tickHorseTrain(g.state, 0.1, []);
    const km = horseTrain(g.state, h).km;
    const sp = horseTrain(g.state, h).speed;
    h.x += 500;
    tickHorseTrain(g.state, 0.1, []);
    expect(horseTrain(g.state, h).km).toBe(km);
    expect(horseTrain(g.state, h).speed).toBe(sp);
  });

  it('good care raises calm; a calm horse keeps its care longer', () => {
    const { g, h, id } = setup();
    id.care = { water: 100, groom: 100, rest: 100 };
    h.hunger = h.maxHunger ?? 100;
    for (let t = 0; t < DAY_SEC * 3; t += 1) {
      id.care = { water: 100, groom: 100, rest: 100 };
      tickHorseTrain(g.state, 1, []);
    }
    const calm = horseTrain(g.state, h).calm;
    expect(calm).toBeGreaterThan(0.15);
    expect(calm).toBeLessThan(0.3);
    // decay: calm 1 vs calm 0 over half a game day
    trainMap(g.state)[h.id]!.calm = 1;
    id.care = { water: 100, groom: 100, rest: 100 };
    h.mounted = false;
    g.state.player.mounted = false;
    for (let t = 0; t < DAY_SEC / 2; t += 0.5) g.tick(0.5);
    const kept = id.care.groom;
    const b = setup();
    b.id.care = { water: 100, groom: 100, rest: 100 };
    for (let t = 0; t < DAY_SEC / 2; t += 0.5) b.g.tick(0.5);
    expect(100 - kept).toBeLessThan((100 - b.id.care.groom) * (1 - TRAIN.calmCare) + 1);
  });

  it('stamina pool and ride speed follow breed and skill; saved', () => {
    const { g, h, id } = setup();
    const base = Math.round(100 * ARCHETYPES[id.arch].stamina);
    tickHorseTrain(g.state, 0.1, []);
    expect(h.maxStamina).toBe(base);
    trainMap(g.state)[h.id] = { speed: 1, stamina: 1, calm: 0, km: 10 };
    tickHorseTrain(g.state, 0.1, []);
    expect(h.maxStamina).toBe(horseStaminaMax(g.state, h));
    expect(h.maxStamina).toBe(Math.round(base * 1.35));
    h.mounted = true;
    g.state.player.mounted = true;
    expect(horseTrainSpeedMul(g.state)).toBeCloseTo(ARCHETYPES[id.arch].speed * 1.12, 5);
    g.state.player.mounted = false;
    expect(horseTrainSpeedMul(g.state)).toBe(1);
    const g2 = createGame({ seed: 5, worldV: 1, mapId: 'moontrail' } as never);
    applySaveBlob(g2.state, JSON.parse(decodeSaveCode(serializeState(g.state))));
    const saved = g2.state.horseLife!.train![h.id]!;
    expect(saved).toMatchObject({ speed: 1, stamina: 1, km: 10 });
    expect(saved.calm).toBeCloseTo(horseTrain(g.state, h).calm, 6);
  });
});
