/* B1 K1 — authoritative combat over the network, the queue's "done when" items:
   bytes/s budget (3 players, a boss + 12 mobs), replica == server every second for 5 simulated minutes,
   join-in-progress and reconnect resync, a boss finished on the host is seen once and paid once. */
import { describe, it, expect } from 'vitest';
import { RoomSim, FAR_EVERY } from '../server/world/room-sim.ts';
import { applyWire, combatWire, roundWire } from '../server/world/wire.ts';
import { hashJson } from '../shared/multi.ts';
import { ensureCombat, spawnMob } from '../shared/combat/mobs.ts';
import { spawnBoss } from '../shared/combat/bosses.ts';
import { ensureQuests } from '../shared/quests.ts';
import type { GameEvent, Json } from '../shared/index.ts';

const IDS = ['ann', 'kid', 'max'] as const;
const env = { events: [] as GameEvent[], heightAt: () => 0 };

function room(n = 3) {
  const r = new RoomSim({ seed: 11 });
  IDS.slice(0, n).forEach((id, i) => expect(r.join(id, { profile: i === 1 ? 'child' : 'adult', char: i === 1 ? 'jacqueline' : 'hero' })).toBe(true));
  r.game.state.timeOfDay = 0.5;
  // K9: Jacqueline would help calm the fight; this test measures bytes of a long fight
  const p0 = r.game.state.player.position;
  Object.assign(r.game.state.companions.jacqueline, { mode: 'wait', x: p0.x - 15, z: p0.z - 15 });
  r.game.state.pet.task = 'idle';
  return r;
}
const pos = (r: RoomSim, id: string) => r.game.playerView(id)!.player.position;
/** A boss and 12 mobs around the first member (the cap is 12 mobs per world). */
function fight(r: RoomSim) {
  const st = r.game.state;
  const p = pos(r, 'ann');
  ensureCombat(st);
  const kinds = ['touched_wolf', 'touched_boar', 'mist_wisp', 'artel_thug'];
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    spawnMob(st, kinds[i % kinds.length]!, p.x + Math.sin(a) * (10 + (i % 3) * 4), p.z + Math.cos(a) * (10 + (i % 3) * 4), env);
  }
  return spawnBoss(st, 'boss_breakwood', p.x + 14, p.z + 6, env)!;
}
/** Members walk around so poses change (worst case for the diff). */
function wander(r: RoomSim, k: number) {
  IDS.forEach((id, i) => {
    if (!r.isOnline(id)) return;
    const a = k * 0.4 + i * 2;
    r.command(id, { type: 'move', x: Math.sin(a), z: Math.cos(a) });
  });
}

describe('B1 K1: bytes per player', () => {
  it('3 players, a boss and 12 mobs: the combat share (state + events) stays under 6 KB/s per player at 4 Hz', () => {
    const r = room();
    r.game.state.familyMode = true;
    r.game.state.parental.hardcoreUnlocked = !r.game.state.familyMode; // K7: Hardcore = Family off + unlock
    fight(r);
    const reps: Record<string, Json> = {};
    for (const id of IDS) reps[id] = r.addViewer(id).state;
    const combat: Record<string, number> = { ann: 0, kid: 0, max: 0 };
    const whole: Record<string, number> = { ann: 0, kid: 0, max: 0 };
    const isCombatEv = (e: GameEvent) => e.type === 'mob' || e.type === 'boss' || (e.type === 'fx' && (e.name === 'hurt' || e.name === 'swing'));
    const SECONDS = 60;
    for (let k = 0; k < SECONDS * 4; k++) {
      wander(r, k);
      r.advance(0.25);
      const out = r.takeEvents();
      const evAll = JSON.stringify(out.world).length;
      const evCombat = JSON.stringify(out.world.filter(isCombatEv)).length;
      for (const id of IDS) {
        const w = r.frame(id);
        if (w) {
          whole[id] += JSON.stringify(w).length;
          for (const [path, v] of w.set) if (path === 'combat' || path.startsWith('combat/')) combat[id] += path.length + JSON.stringify(v).length + 6;
          for (const path of w.del) if (path.startsWith('combat/')) combat[id] += path.length + 3;
          reps[id] = applyWire(reps[id]!, w);
        }
        whole[id] += evAll + JSON.stringify(out.byPlayer[id] ?? []).length;
        combat[id] += evCombat;
      }
    }
    const per = (o: Record<string, number>) => IDS.map((id) => Math.round(o[id]! / SECONDS));
    console.log('B1 K1 bytes/s per player (3 players, boss + 12 mobs, 4 Hz): combat', per(combat), '| whole world frames + events', per(whole));
    expect(r.game.state.combat!.mobs.length).toBeGreaterThanOrEqual(8); // the fight is really going on
    for (const b of per(combat)) expect(b).toBeLessThan(6 * 1024);
  });
});

describe('B1 K1: no desync', () => {
  it('replica hash == server baseline every second for 5 simulated minutes; at each refresh round the combat replica equals the server truth', async () => {
    const r = room(2);
    r.game.state.familyMode = true;
    r.game.state.parental.hardcoreUnlocked = !r.game.state.familyMode; // K7: Hardcore = Family off + unlock
    fight(r);
    const reps: Record<string, Json> = { ann: r.addViewer('ann').state, kid: r.addViewer('kid').state };
    let checks = 0;
    let truth = 0;
    for (let k = 1; k <= 5 * 60 * 4; k++) {
      // Yield once per simulated second: a 50 s synchronous loop starves vitest's worker RPC on 2-core CI ("Timeout calling onTaskUpdate").
      if (k % 4 === 0) await new Promise<void>(res => setImmediate(res));
      wander(r, k);
      r.advance(0.25);
      r.takeEvents();
      // Keep the fight alive for the whole run: refill mobs as they calm and leave.
      if (k % 40 === 0 && r.game.state.combat!.mobs.length < 6) fight(r);
      for (const id of ['ann', 'kid']) {
        const w = r.frame(id);
        if (w) reps[id] = applyWire(reps[id]!, w);
        if (k % 4 === 0) {
          expect(hashJson(reps[id]!)).toBe(r.viewerHash(id));
          checks++;
        }
        if (k % FAR_EVERY === 0) {
          // Refresh round: no stale far mobs — the replica holds exactly the server's combat right now.
          const server = combatWire(roundWire(JSON.parse(JSON.stringify(r.game.state.combat)) as Json));
          expect(hashJson((reps[id] as { combat: Json }).combat)).toBe(hashJson(server!));
          truth++;
        }
      }
    }
    expect(checks).toBe(2 * 5 * 60);
    expect(truth).toBe(2 * ((5 * 60 * 4) / FAR_EVERY));
  });
});

describe('B1 K1: join in progress and reconnect', () => {
  it('a member joining mid-fight starts from the live fight; one who drops and comes back resyncs', () => {
    const r = room(2);
    r.game.state.familyMode = true;
    r.game.state.parental.hardcoreUnlocked = !r.game.state.familyMode; // K7: Hardcore = Family off + unlock
    const boss = fight(r);
    r.addViewer('ann');
    r.addViewer('kid');
    for (let k = 0; k < 40; k++) {
      r.advance(0.25);
      r.frame('ann');
      r.frame('kid');
    }
    // Join in progress: the third member's first state already has the boss with the live bar and every mob.
    expect(r.join('max', { profile: 'adult', char: 'hero' })).toBe(true);
    const snap = r.addViewer('max').state as { combat: { bosses: { uid: string; bar: number }[]; mobs: { uid: string }[] } };
    expect(snap.combat.bosses.find((b) => b.uid === boss.uid)!.bar).toBe(Math.round(boss.bar));
    expect(snap.combat.mobs.map((m) => m.uid).sort()).toEqual(r.game.state.combat!.mobs.map((m) => m.uid).sort());
    expect(hashJson(snap as unknown as Json)).toBe(r.viewerHash('max'));
    // Reconnect: kid drops (invulnerable while away), the fight goes on, kid comes back and gets a fresh full state.
    r.leave('kid');
    r.removeViewer('kid');
    for (let k = 0; k < 40; k++) {
      r.advance(0.25);
      r.frame('ann');
      r.frame('max');
    }
    expect(r.join('kid', { profile: 'child', char: 'jacqueline' })).toBe(true);
    let rep = r.addViewer('kid').state;
    expect(hashJson(rep)).toBe(r.viewerHash('kid'));
    for (let k = 0; k < 20; k++) {
      r.advance(0.25);
      const w = r.frame('kid');
      if (w) rep = applyWire(rep, w);
    }
    expect(hashJson(rep)).toBe(r.viewerHash('kid'));
  });
});

describe('B1 K1: a boss finished on the host is seen once and paid once', () => {
  it('Hardcore: the host lands the last strike; one "defeated" event reaches the room, the quest step advances once', async () => {
    const r = room(2);
    const st = r.game.state;
    st.familyMode = false;
    st.parental.hardcoreUnlocked = !st.familyMode; // K7: Hardcore = Family off + unlock
    const p = pos(r, 'ann');
    const b = spawnBoss(st, 'boss_tinnik', p.x + 2, p.z, env)!;
    const q = ensureQuests(st);
    q.active.ch3_shrine = { step: 'boss_tinnik', count: 0, since: 0 };
    const coins0 = { ann: r.game.playerView('ann')!.coins, kid: r.game.playerView('kid')!.coins };
    r.addViewer('kid');
    let guestRep = r.addViewer('ann') && r.addViewer('kid').state;
    const seen: GameEvent[] = [];
    b.bar = 20; // the long fight is covered elsewhere; here only the finishing blow matters
    b.mode = 'recover';
    let k = 0;
    for (; k < 200 && (b.mode as string) !== 'defeated'; k++) {
      const me = pos(r, 'ann');
      me.x = b.x - 2;
      me.z = b.z;
      st.player.yaw = Math.PI / 2; // host faces +x, where the boss is
      r.command('ann', { type: 'strike' });
      r.advance(0.25);
      seen.push(...r.takeEvents().world);
      const w = r.frame('kid');
      if (w) guestRep = applyWire(guestRep, w);
    }
    expect(b.mode).toBe('defeated');
    for (let j = 0; j < 40; j++) {
      r.advance(0.25);
      seen.push(...r.takeEvents().world);
      const w = r.frame('kid');
      if (w) guestRep = applyWire(guestRep, w);
    }
    const finals = seen.filter((e) => e.type === 'boss' && (e.name === 'defeated' || e.name === 'calmed'));
    expect(finals).toHaveLength(1);
    // The quest step counts the boss once and moves on exactly one step (ch3_shrine pays its 80 coins at the end of
    // the chapter, after the lake lantern — so nobody is paid twice, and nobody is paid early).
    expect(q.active.ch3_shrine?.step).toBe('lake_lantern_lit');
    expect(q.active.ch3_shrine?.count).toBe(0);
    expect(r.game.playerView('ann')!.coins).toBe(coins0.ann);
    expect(r.game.playerView('kid')!.coins).toBe(coins0.kid);
    // The rest of the chapter pays each member once, however many times the signal would repeat.
    const { emitSignal } = await import('../shared/quests.ts');
    emitSignal(st, 'lantern:lake', { events: [] });
    emitSignal(st, 'lantern:lake', { events: [] });
    expect('ch3_shrine' in q.done).toBe(true);
    expect(r.game.playerView('ann')!.coins - coins0.ann).toBe(80);
    expect(r.game.playerView('kid')!.coins - coins0.kid).toBe(80);
    // The guest's replica shows the boss defeated (or already gone), never alive again.
    const gb = ((guestRep as { combat: { bosses?: { uid: string; mode: string }[] } }).combat.bosses ?? []).find((x) => x.uid === b.uid);
    if (gb) expect(gb.mode).toBe('defeated');
  });
});
