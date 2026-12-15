/**
 * WQ3 H2a — a wild horse is won by trust, not caught. Stay close and calm (crouching best, standing still next) and its
 * trust grows; how fast depends on its temper (calm and curious horses warm quickly, shy ones slowly). Galloping up on
 * another horse or sprinting at it scares it: trust drops. Once a game day you can offer it hay or feed from your hand
 * ('action' next to it) for a big step. At full trust it follows you as your own horse (owner = you). Nothing here
 * harms a horse; trust is kept in the save, so a half-won horse stays half-won. Numbers are balancing proposals.
 */
import type { GameEvent, GameState, HorseState } from '../types.ts';
import { itemQty, takeItem } from '../inventory.ts';
import { gameDay, horseIdentity, horseLife, type HorseTemper, type TrustRec } from './horse-life.ts';

export type { TrustRec };

export const TRUST = {
  /** Calm presence counts inside this distance (metres). */
  nearM: 9,
  /** Trust per second while crouching near it, by temper (0..100 scale). */
  perSec: { calm: 4, curious: 3.2, bold: 2.4, shy: 1.6 } as Record<HorseTemper, number>,
  /** Standing still near it counts this much of crouching. */
  standK: 0.5,
  /** Trust lost per second when a rider or a sprinter comes inside nearM. */
  scarePerSec: 12,
  /** A hand-offered treat (once per game day per horse). */
  treat: 30,
  treatItems: ['hay', 'feed'] as const,
  treatM: 4,
  /** Progress toasts at these steps. */
  steps: [25, 50, 75] as const,
} as const;


export function trustMap(state: GameState): Record<string, TrustRec> {
  return (horseLife(state).trust ??= {});
}

/** Trust of a wild horse, 0..100 (tamed horses: 100). */
export function horseTrust(state: GameState, h: HorseState): number {
  if (h.tamed) return 100;
  return state.horseLife?.trust?.[h.id]?.v ?? 0;
}

/** Last position per member (W100: each room member has their own speed). */
const last = new WeakMap<GameState, Map<string, { x: number; z: number }>>();

function win(state: GameState, h: HorseState, events: GameEvent[], who: string = state.activeId): void {
  h.tamed = true;
  const id = horseIdentity(state, h);
  id.owner = who;
  id.herd = null;
  h.follow = 'follow';
  delete trustMap(state)[h.id];
  events.push({ type: 'toast', key: 'toast.horse_trust_won', ...(who !== state.activeId ? { pid: who } : {}) });
}

function add(state: GameState, h: HorseState, dv: number, events: GameEvent[], who: string = state.activeId): void {
  const m = trustMap(state);
  const r = (m[h.id] ??= { v: 0, fed: -1 });
  const before = r.v;
  r.v = Math.max(0, Math.min(100, r.v + dv));
  if (r.v >= 100) return win(state, h, events, who);
  const pid = who !== state.activeId ? { pid: who } : {};
  for (const s of TRUST.steps) if (before < s && r.v >= s) events.push({ type: 'toast', key: 'toast.horse_trust', args: { n: s }, ...pid });
}

/** Who is near the wild horses this tick: the active player and (W100, S-cb09ee2) every other online room member. */
export function trustMembers(state: GameState): { id: string; p: GameState['player'] }[] {
  const out = [{ id: state.activeId, p: state.player }];
  for (const m of Object.values(state.players ?? {})) {
    if (m.id === state.activeId || !m.online) continue;
    const sl = state.slices?.[m.id];
    if (sl?.player) out.push({ id: m.id, p: sl.player });
  }
  return out;
}

/**
 * Per tick (host): every online member's calm presence near wild horses — the child in a room wins a horse's trust
 * too (W100; it was the host's presence only). The member whose calm fills the trust owns the horse.
 */
export function tickHorseTrust(state: GameState, dt: number, events: GameEvent[]): void {
  if (!state.horses?.length || dt <= 0) return;
  let seen = last.get(state);
  if (!seen) last.set(state, (seen = new Map()));
  for (const { id: who, p } of trustMembers(state)) {
    const pos = p.position;
    const prev = seen.get(who) ?? { x: pos.x, z: pos.z };
    const speed = Math.hypot(pos.x - prev.x, pos.z - prev.z) / dt;
    seen.set(who, { x: pos.x, z: pos.z });
    const loud = p.mounted || (p.sprinting && speed > 0.5);
    const still = speed < 0.3;
    for (const h of state.horses) {
      if (h.tamed) continue;
      const d = Math.hypot(h.x - pos.x, h.z - pos.z);
      if (d > TRUST.nearM) continue;
      if (loud) {
        if (horseTrust(state, h) > 0) add(state, h, -TRUST.scarePerSec * dt, events, who);
        continue;
      }
      const rate = TRUST.perSec[horseIdentity(state, h).temper];
      if (p.crouching) add(state, h, rate * dt, events, who);
      else if (still) add(state, h, rate * TRUST.standK * dt, events, who);
    }
  }
}

/** 'action' next to a wild horse with hay or feed in the bag: offer it (once per game day per horse). */
export function horseTreat(state: GameState, events: GameEvent[]): boolean {
  if (state.player.mounted) return false;
  const pos = state.player.position;
  // at a pen, feed tames at once (existing husbandry): leave the action to it
  if (state.builds?.some((b) => b.id === 'pen' && Math.hypot(b.x - pos.x, b.z - pos.z) < 5)) return false;
  const h = state.horses
    ?.filter((q) => !q.tamed && Math.hypot(q.x - pos.x, q.z - pos.z) <= TRUST.treatM)
    .sort((a, b) => Math.hypot(a.x - pos.x, a.z - pos.z) - Math.hypot(b.x - pos.x, b.z - pos.z))[0];
  if (!h) return false;
  const item = TRUST.treatItems.find((it) => itemQty(state.inventory, it) > 0);
  if (!item) return false;
  const day = Math.floor(gameDay(state));
  const r = (trustMap(state)[h.id] ??= { v: 0, fed: -1 });
  if (r.fed === day) {
    events.push({ type: 'toast', key: 'toast.horse_trust_full' });
    return true;
  }
  if (!takeItem(state.inventory, item, 1)) return false;
  r.fed = day;
  events.push({ type: 'toast', key: 'toast.horse_trust_treat' });
  add(state, h, TRUST.treat, events);
  return true;
}
