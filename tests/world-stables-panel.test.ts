/**
 * WORLD WQ3 H1c — the stable panel's command `{ type: 'stable', op, horseId? }` (shared/world/stables.ts stableCommand):
 * only at a gate; 'in' leads the chosen own horse in (same fee / full / dismount rules as 'action'); 'out' takes out
 * only your own horse; someone else's horse id is refused; the panel helpers name the candidate and why it is blocked.
 */
import { describe, expect, it } from 'vitest';
import { createGame } from '../shared/index.ts';
import { STABLE, leadCandidate, stableGate, stableInBlock, stables, stabledHorses } from '../shared/world/stables.ts';

type G = ReturnType<typeof createGame>;
const tick = (g: G, sec: number, dt = 0.05) => {
  for (let t = 0; t < sec; t += dt) g.tick(dt);
};
const toasts = (g: G) => g.drainEvents().flatMap((e) => (e.type === 'toast' ? [e.key] : []));

function setup() {
  const g = createGame({ seed: 5, worldV: 1, mapId: 'moontrail' } as never);
  tick(g, 0.5);
  const s = stables(g.state)[0]!;
  const gate = stableGate(s);
  const own = g.state.horses.find((h) => h.tamed)!;
  g.state.player.position.x = gate.x;
  g.state.player.position.z = gate.z;
  own.x = gate.x + 2;
  own.z = gate.z + 1;
  own.mounted = false;
  g.state.player.mounted = false;
  g.state.coins = 20;
  toasts(g);
  return { g, s, gate, own };
}

describe('WQ3 H1c stable panel command', () => {
  it('in / out by horse id at the gate', () => {
    const { g, s, own } = setup();
    expect(leadCandidate(g.state, s)?.id).toBe(own.id);
    expect(stableInBlock(g.state, s, own)).toBeNull();
    expect(g.command({ type: 'stable', op: 'in', horseId: own.id })).toBe(true);
    expect(toasts(g)).toContain('toast.stable_in');
    expect(g.state.horseLife!.ids[own.id]!.stable).toBe(s.id);
    expect(g.state.coins).toBe(20 - STABLE.fee);
    expect(stabledHorses(g.state, s).map((h) => h.id)).toEqual([own.id]);
    expect(leadCandidate(g.state, s)).toBeNull();
    expect(g.command({ type: 'stable', op: 'out', horseId: own.id })).toBe(true);
    expect(toasts(g)).toContain('toast.stable_out');
    expect(g.state.horseLife!.ids[own.id]!.stable).toBeNull();
  });

  it('refused away from a gate, for a mounted rider, an empty purse, and someone else\'s horse', () => {
    const { g, s, gate, own } = setup();
    g.state.player.position.x = gate.x + 60;
    expect(g.command({ type: 'stable', op: 'in', horseId: own.id })).toBe(false);
    g.state.player.position.x = gate.x;
    g.state.player.mounted = true;
    expect(stableInBlock(g.state, s, own)).toBe('dismount');
    expect(g.command({ type: 'stable', op: 'in' })).toBe(false);
    expect(toasts(g)).toContain('toast.stable_dismount');
    g.state.player.mounted = false;
    g.state.coins = 1;
    expect(stableInBlock(g.state, s, own)).toBe('fee');
    expect(g.command({ type: 'stable', op: 'in' })).toBe(false);
    expect(toasts(g)).toContain('toast.stable_fee');
    g.state.coins = 20;
    expect(g.command({ type: 'stable', op: 'in' })).toBe(true);
    // the horse now belongs to someone else: you cannot take it out
    g.state.horseLife!.ids[own.id]!.owner = 'someone-else';
    expect(g.command({ type: 'stable', op: 'out', horseId: own.id })).toBe(false);
    expect(toasts(g)).toContain('toast.stable_others');
    expect(g.state.horseLife!.ids[own.id]!.stable).toBe(s.id);
  });

  it('an unknown horse id leads nothing in', () => {
    const { g, s } = setup();
    expect(g.command({ type: 'stable', op: 'in', horseId: 'nope' })).toBe(false);
    expect(toasts(g)).toContain('toast.stable_nohorse');
    expect(stabledHorses(g.state, s)).toEqual([]);
  });
});
