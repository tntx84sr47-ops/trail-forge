/* J1 audit #6 (COMBAT, child safety without Jacqueline): in single player a child on HER OWN character (not Jacqueline)
   was a target in Family / Classic — protection only checked `player.id === 'jacqueline'`. Now the phone's chosen player
   (S1 device profile kind, applied by the client every frame through setSoloBody) counts too. `parental.profile` is not
   used: it defaults to 'child' even for adults. Rooms are unchanged (the hub profile decides). */
import { describe, expect, it } from 'vitest';
import { createGame } from '../shared/index.ts';
import type { Game, GameEvent } from '../shared/types.ts';
import { ensureCombat, spawnMob, tickMobs, type CombatEnv } from '../shared/combat/mobs.ts';
import { spawnBoss, tickBosses } from '../shared/combat/bosses.ts';
import { isChildMember, setSoloBody, targetable } from '../shared/combat/companions.ts';
import { RoomSim } from '../server/world/room-sim.ts';

const env = (g: Game): CombatEnv => ({ events: [] as GameEvent[], heightAt: g.heightAt });
function solo(familyMode: boolean): Game {
  const g = createGame({ seed: 41 });
  g.state.familyMode = familyMode; // false without the unlock = Classic
  g.state.timeOfDay = 0.5;
  g.state.pet.task = 'idle';
  Object.assign(g.state.companions.jacqueline, { mode: 'wait', x: g.state.player.position.x - 40, z: g.state.player.position.z - 40 });
  return g;
}

describe('J1 #6: a solo child on her own character is never a target in Family / Classic', () => {
  it('setSoloBody: child / toddler mark the solo player, adult / guest clear it, unknown (null, a room) changes nothing', () => {
    const g = solo(false);
    const me = g.state.activeId;
    expect(g.state.player.id).not.toBe('jacqueline');
    expect(isChildMember(g.state, me)).toBe(false);
    setSoloBody(g.state, 'child');
    expect(isChildMember(g.state, me)).toBe(true);
    setSoloBody(g.state, null);
    expect(isChildMember(g.state, me)).toBe(true);
    setSoloBody(g.state, 'adult');
    expect(isChildMember(g.state, me)).toBe(false);
    setSoloBody(g.state, 'toddler');
    expect(isChildMember(g.state, me)).toBe(true);
    setSoloBody(g.state, 'guest');
    expect(isChildMember(g.state, me)).toBe(false);
    // the default device profile 'child' of parental does NOT make an adult untargetable
    expect(g.state.parental.profile).toBe('child');
    expect(targetable(g.state, me)).toBe(true);
  });

  it.each([true, false])('family=%s: wolves next to the solo child never pick her; the same wolves pick an adult', (fam) => {
    for (const kind of ['child', 'adult'] as const) {
      const g = solo(fam);
      setSoloBody(g.state, kind);
      const p = g.state.player.position;
      const e = env(g);
      for (let i = 0; i < 3; i++) spawnMob(g.state, 'touched_wolf', p.x + 4 + i, p.z, e);
      for (const m of ensureCombat(g.state).mobs) m.bar = m.barMax * 0.7; // provoked: no daylight shyness
      let picked = false;
      for (let t = 0; t < 12; t += 0.05) {
        tickMobs(g.state, 0.05, e);
        if (ensureCombat(g.state).mobs.some((m) => m.target === g.state.activeId)) picked = true;
      }
      if (kind === 'child') expect(picked).toBe(false);
      else expect(picked).toBe(true);
      if (kind === 'child') expect(e.events.some((x) => x.type === 'mob' && x.name === 'telegraph')).toBe(false);
    }
  });

  it('Classic: a boss next to the solo child waits — no wind-up at her; next to an adult it winds up', () => {
    for (const kind of ['child', 'adult'] as const) {
      const g = solo(false);
      setSoloBody(g.state, kind);
      const p = g.state.player.position;
      const e = env(g);
      spawnBoss(g.state, 'boss_breakwood', p.x + 5, p.z, e);
      for (let t = 0; t < 8; t += 0.05) tickBosses(g.state, 0.05, e);
      expect(e.events.some((x) => x.type === 'boss' && x.name === 'telegraph')).toBe(kind === 'adult');
    }
  });

  it('Hardcore is unchanged (no child plays it: the Hardcore gate refuses a child profile)', () => {
    const g = solo(false);
    g.state.parental.hardcoreUnlocked = true;
    setSoloBody(g.state, 'child');
    expect(targetable(g.state, g.state.activeId)).toBe(true);
  });

  it('rooms: the flag is only ever the solo active player; members keep the hub profile', () => {
    const r = new RoomSim({ seed: 9 });
    r.join('dad', { profile: 'adult', char: 'hero' });
    r.join('kid', { profile: 'child', char: 'hero' });
    expect(isChildMember(r.game.state, 'kid')).toBe(true); // a child on her own character in a room: already covered
    expect(isChildMember(r.game.state, 'dad')).toBe(false);
  });
});
