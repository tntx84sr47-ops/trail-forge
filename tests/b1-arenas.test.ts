import { describe, it, expect } from 'vitest';
import { createGame } from '../shared/index.ts';
import { ARENAS, REMATCH_SEC, arenaRecords } from '../shared/combat/arenas.ts';
import { BOSS_DEFS, bossesOf, hurtBoss } from '../shared/combat/bosses.ts';
import world from '../data/world-map.json';

const go = (g: ReturnType<typeof createGame>, x: number, z: number) => {
  g.state.player.position.x = x;
  g.state.player.position.z = z;
  g.state.player.position.y = g.heightAt(x, z) + 1;
};

describe('B1 2b: arenas', () => {
  it('data/arenas.json matches world-map bossArenas and every arena has a boss def', () => {
    expect(ARENAS).toHaveLength((world as { bossArenas: unknown[] }).bossArenas.length);
    for (const a of ARENAS) expect(BOSS_DEFS[a.id], a.id).toBeTruthy();
  });

  it('walking into an arena spawns its boss once; the boss can be met again only after the rematch delay', () => {
    const g = createGame({ seed: 8 });
    g.state.familyMode = true;
    g.state.parental.hardcoreUnlocked = !g.state.familyMode; // K7: Hardcore = Family off + unlock
    const a = ARENAS.find((x) => x.id === 'boss_breakwood')!;
    go(g, a.x + a.radius + 60, a.z);
    for (let i = 0; i < 20; i++) g.tick(0.1);
    expect(bossesOf(g.state).some((b) => b.id === a.id)).toBe(false);
    go(g, a.x + a.radius, a.z);
    for (let i = 0; i < 20; i++) g.tick(0.1);
    expect(bossesOf(g.state).filter((b) => b.id === a.id)).toHaveLength(1);
    const b = bossesOf(g.state).find((x) => x.id === a.id)!;
    hurtBoss(g.state, b, 9999, { events: [], heightAt: g.heightAt }, 'net');
    for (let i = 0; i < 20; i++) g.tick(0.1);
    expect(arenaRecords(g.state)[a.id]!.wins).toBe(1);
    // stays done for REMATCH_SEC even though the player is still inside
    for (let i = 0; i < 200; i++) g.tick(0.1);
    expect(bossesOf(g.state).filter((x) => x.id === a.id && x.mode !== 'calmed' && x.mode !== 'defeated')).toHaveLength(0);
    for (let i = 0; i < REMATCH_SEC * 10; i++) g.tick(0.1);
    expect(bossesOf(g.state).filter((x) => x.id === a.id && x.mode !== 'calmed' && x.mode !== 'defeated')).toHaveLength(1);
  });

  it('Captain Soot is finished by the third net catch', () => {
    const g = createGame({ seed: 9 });
    g.state.familyMode = false;
    g.state.parental.hardcoreUnlocked = !g.state.familyMode; // K7: Hardcore = Family off + unlock
    const a = ARENAS.find((x) => x.id === 'boss_captain_soot')!;
    go(g, a.x + a.radius, a.z);
    for (let i = 0; i < 10; i++) g.tick(0.1);
    const b = bossesOf(g.state).find((x) => x.id === a.id)!;
    const env = { events: [], heightAt: g.heightAt };
    hurtBoss(g.state, b, 1, env, 'net');
    hurtBoss(g.state, b, 1, env, 'net');
    expect(['calmed', 'defeated']).not.toContain(b.mode);
    hurtBoss(g.state, b, 1, env, 'net');
    expect(['calmed', 'defeated']).toContain(b.mode);
  });
});
