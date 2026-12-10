/* L3 RULES AUDIT, rule 4 (CLAUDE.md, owner): offline characters are invulnerable. A family member who is not playing sleeps
   in place: no creature or boss targets them, nothing wounds or knocks them out, and Jacqueline's offline body cannot be
   robbed or hurt. Control group: the SAME setup with the player online does hurt in Hardcore, so the test can fail. */
import { describe, it, expect } from 'vitest';
import { createGame } from '../shared/index.ts';
import type { Game, GameEvent } from '../shared/types.ts';
import { ensureCombat, MOB_DEFS, playersOf, spawnMob, tickMobs } from '../shared/combat/mobs.ts';
import { downs, knockOut } from '../shared/combat/hardcore.ts';
import { assaultOfflineJacquelineBody, jacquelineBodyProtected } from '../shared/jacqueline.ts';

function hardcore(): Game {
  const g = createGame({ seed: 9 });
  g.state.familyMode = false;
  g.state.parental.hardcoreUnlocked = true;
  const c = ensureCombat(g.state);
  c.mobs = [];
  c.bosses = [];
  return g;
}
const envOf = (g: Game) => ({ events: [] as GameEvent[], heightAt: g.heightAt });
const attackers = () => Object.values(MOB_DEFS).filter((d) => (d.attack?.dmg ?? 0) > 0).map((d) => d.id);

/** Put every attacking kind next to the player and let them fight for a while. Returns the player's health afterwards. */
function brawl(g: Game, seconds: number): number {
  const env = envOf(g);
  const p = g.state.player.position;
  let i = 0;
  for (const id of attackers()) {
    const m = spawnMob(g.state, id, p.x + 1 + (i++ % 4) * 0.3, p.z + 1, env);
    if (m) m.mode = 'approach';
  }
  expect(ensureCombat(g.state).mobs.length, 'attackers spawned').toBeGreaterThan(3);
  for (let t = 0; t < seconds * 10; t++) {
    g.state.simTime += 0.1;
    tickMobs(g.state, 0.1, env);
  }
  return g.state.vitals.hp;
}

describe('rules: offline characters are invulnerable', () => {
  it('CONTROL: an online player in the same brawl does lose health in Hardcore', () => {
    const g = hardcore();
    const hp = g.state.vitals.hp;
    expect(brawl(g, 20)).toBeLessThan(hp);
  });

  it('an offline active player takes no damage and is never knocked out', () => {
    const g = hardcore();
    g.state.players[g.state.activeId]!.online = false;
    const hp = g.state.vitals.hp;
    expect(brawl(g, 60)).toBe(hp);
    expect(downs(g.state)[g.state.activeId]).toBeUndefined();
  });

  it('playersOf (the one list every creature targets from) leaves offline members out, active or sliced', () => {
    const g = hardcore();
    g.state.players[g.state.activeId]!.online = false;
    expect(playersOf(g.state).map((p) => p.id)).not.toContain(g.state.activeId);
    g.state.players[g.state.activeId]!.online = true;
    expect(playersOf(g.state).map((p) => p.id)).toContain(g.state.activeId);
  });

  it('knockOut refuses an offline member even when health is already 0', () => {
    const g = hardcore();
    g.state.players[g.state.activeId]!.online = false;
    g.state.vitals.hp = 0;
    expect(knockOut(g.state, g.state.activeId, g.state.player.position, g.state.vitals, 'mob', g.heightAt, [])).toBe(false);
    expect(g.state.vitals.hp).toBeGreaterThanOrEqual(1);
  });

  it('Jacqueline offline: body protected, assault does nothing (no damage, no theft, no base capture)', () => {
    const g = hardcore();
    g.command({ type: 'serverJacqueline', online: false } as never);
    const j = g.state.companions.jacqueline;
    expect(jacquelineBodyProtected(j)).toBe(true);
    const wood = g.state.inventory.find((r) => r.id === 'wood')?.qty ?? 0;
    const hp = j.hp;
    expect(assaultOfflineJacquelineBody(g.state, 9999)).toEqual({ damaged: false, lootStolen: false, baseCaptured: false });
    expect(j.hp).toBe(hp);
    expect(g.state.inventory.find((r) => r.id === 'wood')?.qty ?? 0).toBe(wood);
  });
});
