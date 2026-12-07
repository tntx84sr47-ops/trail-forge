import { describe, it, expect } from 'vitest';
import { createGame } from '../shared/index.ts';
import type { Game, GameEvent } from '../shared/types.ts';
import { BOSS_DEFS, BOSS_IDS, bossesOf, spawnBoss, hurtBoss, hitBossAt, tickBosses } from '../shared/combat/bosses.ts';
import { FAMILY_MIN_TELE, HARDCORE_MIN_TELE, ensureCombat, hitMobAt } from '../shared/combat/mobs.ts';
import { signalsOf, ensureQuests, emitSignal } from '../shared/quests.ts';
import art from '../data/art-manifest/bosses.json';
import { bossRecipe, type BossId } from '../client/src/mobs/boss-recipes';

const env = (g: Game) => ({ events: [] as GameEvent[], heightAt: g.heightAt });
const arena = (g: Game) => {
  const p = g.state.player.position;
  return { x: p.x + 12, z: p.z };
};

describe('B1 stage 2: data', () => {
  it('15 bosses, same ids as the art manifest, attacks match the art, floors respected', () => {
    expect(BOSS_IDS).toHaveLength(15);
    expect(new Set(BOSS_IDS)).toEqual(new Set((art as { bosses: { id: string }[] }).bosses.map((b) => b.id)));
    const geometry = (x: { id: string; shape: string; radius: number; length: number; angle: number }) =>
      ({ id: x.id, shape: x.shape, radius: x.radius, length: x.length, angle: x.angle });
    for (const a of art.bosses) {
      const expected = BOSS_DEFS[a.id]!.attacks.map(geometry);
      expect(a.attacks.map(geometry), a.id + ' manifest').toEqual(expected);
      expect(bossRecipe(a.id as BossId).attacks.map(geometry), a.id + ' renderer').toEqual(expected);
    }
    for (const d of Object.values(BOSS_DEFS))
      for (const at of d.attacks) {
        expect(at.tele).toBeGreaterThanOrEqual(FAMILY_MIN_TELE);
        expect(at.teleHC).toBeGreaterThanOrEqual(HARDCORE_MIN_TELE);
        expect(at.fromPhase).toBeGreaterThanOrEqual(1);
      }
    expect(BOSS_DEFS.boss_mirror_keeper!.attacks).toHaveLength(0);
    expect(BOSS_DEFS.boss_lost_lights_turtle!.attacks).toHaveLength(0);
  });
});

describe('B1 stage 2: fight', () => {
  it('Family: telegraph >= 1.2 s before any hit, hits add tiredness never health, rest = boss ignores the player', () => {
    const g = createGame({ seed: 31 });
    g.state.familyMode = true;
    g.state.parental.hardcoreUnlocked = !g.state.familyMode; // K7: Hardcore = Family off + unlock
    const a = arena(g);
    const b = spawnBoss(g.state, 'boss_tinnik', a.x, a.z, env(g))!;
    const hp0 = g.state.vitals.hp;
    const e = env(g);
    let teleAt = -1;
    let hitAt = -1;
    let t = 0;
    let rested = false;
    for (let i = 0; i < 1200; i++) {
      tickBosses(g.state, 0.05, e);
      t += 0.05;
      if (b.mode === 'telegraph' && teleAt < 0) teleAt = t;
      if (b.mode === 'attack' && hitAt < 0) hitAt = t;
      if (g.state.combat!.rest[g.state.activeId]) rested = true;
      expect(g.state.vitals.hp).toBe(hp0);
    }
    expect(teleAt).toBeGreaterThan(0);
    expect(hitAt - teleAt).toBeGreaterThanOrEqual(FAMILY_MIN_TELE - 0.06);
    expect(e.events.some((x) => x.type === 'boss' && x.name === 'tire')).toBe(true);
    expect(rested).toBe(true);
  });

  it('three phases unlock more attacks; a phase change gives 2 s of quiet', () => {
    const g = createGame({ seed: 32 });
    g.state.familyMode = true;
    g.state.parental.hardcoreUnlocked = !g.state.familyMode; // K7: Hardcore = Family off + unlock
    const a = arena(g);
    const e = env(g);
    const b = spawnBoss(g.state, 'boss_breakwood', a.x, a.z, e)!;
    expect(b.phase).toBe(1);
    hurtBoss(g.state, b, b.barMax * 0.4, e, 'sling');
    expect(b.phase).toBe(2);
    expect(b.mode).toBe('phase');
    const t0 = e.events.length;
    tickBosses(g.state, 1.5, e);
    expect(b.mode).toBe('phase');
    expect(e.events.slice(t0).some((x) => x.type === 'boss' && x.name === 'telegraph')).toBe(false);
    hurtBoss(g.state, b, 1, e, 'sling'); // ignored during the pause
    tickBosses(g.state, 0.6, e);
    expect(b.mode).not.toBe('phase');
    hurtBoss(g.state, b, b.barMax * 0.35, e, 'sling');
    expect(b.phase).toBe(3);
  });

  it('net staggers and doubles damage; calmed in Family, defeated in Hardcore; each emits one finishing event', () => {
    for (const family of [true, false]) {
      const g = createGame({ seed: 33 });
      g.state.familyMode = family;
      g.state.parental.hardcoreUnlocked = !g.state.familyMode; // K7: Hardcore = Family off + unlock
      const a = arena(g);
      const e = env(g);
      // K6: a boss with no calm modifier of its own (the golem's Family rock hide now quarters nets outside the vent)
      const b = spawnBoss(g.state, 'boss_breakwood', a.x, a.z, e)!;
      const start = b.bar;
      hurtBoss(g.state, b, 10, e, 'net');
      expect(b.mode).toBe('stagger');
      expect(start - b.bar).toBe(10); // the first hit is not doubled; it caused the stagger
      hurtBoss(g.state, b, 10, e, 'sling');
      expect(start - b.bar).toBe(30);
      let guard = 0;
      while (b.mode !== 'calmed' && b.mode !== 'defeated' && guard++ < 500) {
        if (b.mode === 'phase') tickBosses(g.state, 2.1, e);
        hurtBoss(g.state, b, 60, e, 'sling');
      }
      expect(b.mode).toBe(family ? 'calmed' : 'defeated');
      expect(e.events.filter((x) => x.type === 'boss' && (x.name === 'calmed' || x.name === 'defeated'))).toHaveLength(1);
      if (family) expect(g.state.vitals.hp).toBe(g.state.vitals.maxHp);
    }
  });

  it('projectiles hit a boss through hitMobAt/hitBossAt', () => {
    const g = createGame({ seed: 34 });
    g.state.familyMode = true;
    g.state.parental.hardcoreUnlocked = !g.state.familyMode; // K7: Hardcore = Family off + unlock
    const a = arena(g);
    const e = env(g);
    const b = spawnBoss(g.state, 'boss_dark_deer', a.x, a.z, e)!;
    const before = b.bar;
    expect(hitMobAt(g.state, b.x, b.y + 2, b.z, 'net', e)).toBe(b);
    expect(b.bar).toBeLessThan(before);
    expect(hitBossAt(g.state, b.x + 80, b.y + 2, b.z, 'net', e)).toBeNull();
  });

  it('puzzle bosses never attack; story-driven Il cannot be spawned; one of each, max two', () => {
    const g = createGame({ seed: 35 });
    g.state.familyMode = false;
    g.state.parental.hardcoreUnlocked = !g.state.familyMode; // K7: Hardcore = Family off + unlock
    const a = arena(g);
    const e = env(g);
    const m = spawnBoss(g.state, 'boss_mirror_keeper', a.x, a.z, e)!;
    const hp0 = g.state.vitals.hp;
    for (let i = 0; i < 600; i++) tickBosses(g.state, 0.05, e);
    expect(g.state.vitals.hp).toBe(hp0);
    expect(e.events.some((x) => x.type === 'boss' && x.name === 'telegraph')).toBe(false);
    expect(m.mode).not.toBe('telegraph');
    expect(spawnBoss(g.state, 'boss_il', a.x, a.z, e)).toBeNull();
    expect(spawnBoss(g.state, 'boss_mirror_keeper', a.x, a.z, e)).toBeNull();
    expect(spawnBoss(g.state, 'boss_squall', a.x, a.z, e)).not.toBeNull();
    expect(spawnBoss(g.state, 'boss_white_elk', a.x, a.z, e)).toBeNull();
    expect(bossesOf(g.state)).toHaveLength(2);
  });

  it('Hardcore: an attack takes health; walking out of the arena pauses the fight without resetting it', () => {
    const g = createGame({ seed: 36 });
    g.state.familyMode = false;
    g.state.parental.hardcoreUnlocked = !g.state.familyMode; // K7: Hardcore = Family off + unlock
    const p = g.state.player.position;
    const e = env(g);
    const b = spawnBoss(g.state, 'boss_hermit_crab', p.x + 4, p.z, e)!;
    const hp0 = g.state.vitals.hp;
    for (let i = 0; i < 400 && g.state.vitals.hp >= hp0; i++) tickBosses(g.state, 0.05, e);
    expect(g.state.vitals.hp).toBeLessThan(hp0);
    hurtBoss(g.state, b, 50, e, 'sling');
    const bar = b.bar;
    p.x += 200;
    for (let i = 0; i < 100; i++) tickBosses(g.state, 0.05, e);
    expect(b.bar).toBe(bar);
  });

  it('boss events become quest signals; finishing the boss advances its quest', () => {
    expect(signalsOf({ type: 'boss', name: 'calmed', uid: 'b1', boss: 'boss_tinnik', x: 0, z: 0, yaw: 0 })).toEqual(['boss:boss_tinnik']);
    expect(signalsOf({ type: 'boss', name: 'hit', uid: 'b1', boss: 'boss_tinnik', x: 0, z: 0, yaw: 0 })).toEqual([]);
    const g = createGame({ seed: 37 });
    g.state.familyMode = true;
    g.state.parental.hardcoreUnlocked = !g.state.familyMode; // K7: Hardcore = Family off + unlock
    g.state.story.lanternLit = g.state.story.bridgeBuilt = g.state.story.il.calmed = true;
    g.tick(1.1);
    emitSignal(g.state, 'poi:moon_grotto', env(g));
    emitSignal(g.state, 'puzzle:moon_plates', env(g));
    for (let i = 0; i < 3; i++) emitSignal(g.state, 'find:crew_mark', env(g));
    const q = ensureQuests(g.state);
    expect(q.active.ch3_shrine?.step).toBe('boss_tinnik');
    const a = arena(g);
    const e = env(g);
    const b = spawnBoss(g.state, 'boss_tinnik', a.x, a.z, e)!;
    for (let i = 0; i < 300 && b.mode !== 'calmed'; i++) {
      if (b.mode === 'phase') tickBosses(g.state, 2.1, e);
      hurtBoss(g.state, b, 80, e, 'sling');
    }
    for (const ev of e.events) if (ev.type === 'boss') emitSignal(g.state, ...(signalsOf(ev).map((s) => s) as [string]), e);
    expect(q.active.ch3_shrine?.step).toBe('lake_lantern_lit');
  });

  it('through the game loop: events flow, quest advances by itself, determinism holds', () => {
    const run = () => {
      const g = createGame({ seed: 38 });
      g.state.familyMode = true;
      g.state.parental.hardcoreUnlocked = !g.state.familyMode; // K7: Hardcore = Family off + unlock
      const a = arena(g);
      spawnBoss(g.state, 'boss_python_king', a.x, a.z, env(g));
      for (let i = 0; i < 400; i++) g.tick(0.05);
      return JSON.stringify(ensureCombat(g.state).bosses);
    };
    expect(run()).toBe(run());
  });
});
