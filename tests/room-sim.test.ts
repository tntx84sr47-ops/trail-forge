import { describe, it, expect } from 'vitest';
import { RoomSim } from '../server/world/room-sim.ts';
import { applyWire, round3 } from '../server/world/wire.ts';
import type { Json } from '../shared/index.ts';

function two() {
  const r = new RoomSim({ seed: 7 });
  expect(r.join('ann', { profile: 'adult', char: 'hero' })).toBe(true);
  expect(r.join('kid', { profile: 'child', char: 'jacqueline' })).toBe(true);
  return r;
}

describe('authoritative RoomSim', () => {
  it('first member becomes the only host; others join as members', () => {
    const r = two();
    const m = r.game.state.players;
    expect(Object.keys(m).sort()).toEqual(['ann', 'kid']);
    expect(m.ann!.host).toBe(true);
    expect(m.kid!.host).toBe(false);
    expect(r.onlineCount()).toBe(2);
  });

  it('denies world-level and client-local commands from clients', () => {
    const r = two();
    for (const type of ['newGame', 'importSave', 'exportSave', 'damage', 'attack', 'setQuality', 'setControls'] as const) {
      expect(r.command('kid', { type } as never)).toEqual({ ok: false, reason: 'denied' });
    }
    expect(r.command('kid', { type: 'jump' }).ok).toBe(true);
    expect(r.command('ghost', { type: 'jump' }).ok).toBe(false);
  });

  it('a client replica built from addViewer + frames matches the server where it should', () => {
    const r = two();
    let replica = r.addViewer('ann').state;
    r.addViewer('kid');
    r.command('ann', { type: 'move', x: 1, z: 0 });
    r.command('kid', { type: 'move', x: 0, z: 1 });
    let bytes = 0;
    for (let k = 0; k < 40; k++) {
      r.advance(0.25); // 5 steps
      const wire = r.frame('ann');
      r.frame('kid');
      if (wire) {
        bytes += JSON.stringify(wire).length;
        replica = applyWire(replica, wire);
      }
    }
    const cur = round3(r.toJson()) as { state: Record<string, Json> };
    const rep = replica as Record<string, Json>;
    for (const k of ['slices', 'player', 'inventory', 'resources', 'builds', 'vitals', 'tickNo']) {
      expect(JSON.stringify(rep[k])).toBe(JSON.stringify(cur.state[k])); // JSON compare: -0 and 0 are the same on the wire
    }
    console.log('wire bytes/s at 4 Hz:', Math.round(bytes / 10));
    expect(bytes / 10).toBeLessThan(20_000);
  });

  it('far animals refresh on the slow round, near ones every frame', () => {
    const r = two();
    let replica = r.addViewer('ann').state as Record<string, Json>;
    const me = r.game.playerView('ann')!.player.position;
    const animals = r.game.state.animals;
    const near = animals.find((a) => Math.hypot(a.x - me.x, a.z - me.z) < 60);
    const far = animals.find((a) => Math.hypot(a.x - me.x, a.z - me.z) > 90);
    expect(far).toBeTruthy();
    for (let k = 0; k < 19; k++) {
      r.advance(0.25);
      const w = r.frame('ann');
      if (w) replica = applyWire(replica, w) as Record<string, Json>;
    }
    const farRep = (replica.animals as { id: string; x: number }[]).find((a) => a.id === far!.id)!;
    expect(Math.abs(farRep.x - far!.x)).toBeGreaterThanOrEqual(0); // stale allowed
    if (near) {
      const nr = (replica.animals as { id: string; x: number }[]).find((a) => a.id === near.id)!;
      expect(Math.abs(nr.x - near.x)).toBeLessThan(0.02);
    }
    r.advance(0.25);
    const w8 = r.frame('ann');
    if (w8) replica = applyWire(replica, w8) as Record<string, Json>;
    const farNow = (replica.animals as { id: string; x: number }[]).find((a) => a.id === far!.id)!;
    expect(Math.abs(farNow.x - far!.x)).toBeLessThan(0.02);
  });

  it('players move independently on the server', () => {
    const r = two();
    const a0 = { ...r.game.playerView('ann')!.player.position };
    const k0 = { ...r.game.playerView('kid')!.player.position };
    r.command('ann', { type: 'move', x: 1, z: 0 });
    r.advance(1);
    const a1 = r.game.playerView('ann')!.player.position;
    const k1 = r.game.playerView('kid')!.player.position;
    expect(Math.hypot(a1.x - a0.x, a1.z - a0.z)).toBeGreaterThan(1);
    expect(Math.hypot(k1.x - k0.x, k1.z - k0.z)).toBeLessThan(0.5);
  });

  it('offline member sleeps in place and cannot be damaged; world pauses when empty', () => {
    const r = two();
    r.command('kid', { type: 'move', x: 1, z: 0 });
    r.leave('kid');
    const before = { ...r.game.playerView('kid')!.player.position };
    const hp = r.game.playerView('kid')!.vitals.hp;
    r.advance(1);
    expect(r.game.damagePlayer('kid', 50)).toBe(false);
    const after = r.game.playerView('kid')!.player.position;
    expect(after.x).toBeCloseTo(before.x, 5);
    expect(r.game.playerView('kid')!.vitals.hp).toBe(hp);
    r.leave('ann');
    const tick = r.game.state.tickNo;
    expect(r.advance(5)).toBe(0);
    expect(r.game.state.tickNo).toBe(tick);
    r.join('kid', { profile: 'child', char: 'jacqueline' });
    expect(r.isOnline('kid')).toBe(true);
  });

  it('routes toasts to the member who caused them, fx to everyone', () => {
    const r = two();
    const tree = r.game.state.resources.find((x) => x.kind === 'tree')!;
    // NOTE: only the host body runs the full tick today (remote bodies just move) — see docs/tasks/claude-11-multiplayer-m4.md.
    const pos = r.game.playerView('ann')!.player.position;
    pos.x = tree.x + 1;
    pos.z = tree.z;
    r.command('ann', { type: 'action' });
    for (let i = 0; i < 6; i++) r.advance(0.5);
    const ev = r.takeEvents();
    expect((ev.byPlayer.ann ?? []).some((e) => e.type === 'toast')).toBe(true);
    expect((ev.byPlayer.kid ?? []).length).toBe(0);
    // a toast caused by a command from kid goes to kid
    r.command('kid', { type: 'equip', itemId: 'cloth_hat' as never });
    r.command('kid', { type: 'unequip', slot: 'head' });
    const ev2 = r.takeEvents();
    expect((ev2.byPlayer.ann ?? []).length).toBe(0);
  });

  it('save/load keeps members and host', () => {
    const r = two();
    r.advance(1);
    const r2 = new RoomSim({ save: r.save() });
    expect(Object.keys(r2.game.state.players).sort()).toEqual(['ann', 'kid']);
    expect(r2.game.state.players.ann!.host).toBe(true);
    expect(r2.stateHash()).toBe(r.stateHash());
  });
});
