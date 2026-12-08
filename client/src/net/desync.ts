/**
 * LIVEOPS S-2388d1c (COMBAT request B1 K2): desync probe, client side. Dev / e2e only: `?desync=1` in the page URL
 * and a hub started with `TF_PROBE=1` (node-server). Live players never see probes and this never runs for them.
 *
 * After every 4th frame the hub sends `{t:'probe', tick, hash, cmds}`: the hash of what the server thinks this viewer
 * holds. A SHADOW replica here gets only the wire (snap + deep copies of every frame) and is never linked to the game,
 * so two questions get separate answers:
 *  - wire:  hash(shadow) === server hash?  No → the frame protocol lost or changed something (a real network desync).
 *  - drift: live replica vs shadow, per top-level key. A key that differs was changed by the client itself (prediction,
 *           local UI fields written into linked server objects) — harmless or not, it is named, not guessed.
 */
import { hashJson, type Json } from '@shared/multi.ts';
import { applyWireInPlace, type Any, type WireFrame } from './replica';

export interface ProbeMsg {
  tick: number;
  hash: string | null;
  cmds?: { t: number; id: string; type: string }[];
}

export interface DesyncStats {
  probes: number;
  wireOk: number;
  wireBad: number;
  /** Probe for another tick than the last frame applied (or before the first snap): not compared. */
  skipped: number;
  /** Top-level key → how many probes found the live replica different from the wire-only shadow there. */
  drift: Record<string, number>;
  /** The first wire mismatch: the tick, the server's last commands, both hashes. */
  firstBad: { tick: number; server: string; client: string; cmds: ProbeMsg['cmds'] } | null;
}

const clone = <T>(v: T): T => (v === undefined ? v : (JSON.parse(JSON.stringify(v)) as T));

export const desyncWanted = (): boolean => typeof location !== 'undefined' && /[?&]desync=1\b/.test(location.search ?? '');

export class DesyncWatch {
  readonly on: boolean;
  private shadow: Any | null = null;
  private lastTo = -1;
  stats: DesyncStats = { probes: 0, wireOk: 0, wireBad: 0, skipped: 0, drift: {}, firstBad: null };

  constructor(on = desyncWanted()) {
    this.on = on;
  }

  /** A full snapshot arrived (join / resync): the shadow restarts from it. */
  snap(state: Any, tick: number): void {
    if (!this.on) return;
    this.shadow = clone(state);
    this.lastTo = tick;
  }

  /** A frame was applied to the live replica: apply a deep copy to the shadow too. */
  frame(w: WireFrame & { to?: number }): void {
    if (!this.on || !this.shadow) return;
    this.shadow = applyWireInPlace(this.shadow, clone(w));
    if (typeof w.to === 'number') this.lastTo = w.to;
  }

  /** Compare after the frame of the same tick; `live` is the replica the game is linked to. */
  probe(p: ProbeMsg, live: Any | null): void {
    if (!this.on) return;
    this.stats.probes++;
    if (!this.shadow || !live || p.hash === null || p.tick !== this.lastTo) {
      this.stats.skipped++;
      return;
    }
    const mine = hashJson(this.shadow as Json);
    if (mine === p.hash) this.stats.wireOk++;
    else {
      this.stats.wireBad++;
      if (!this.stats.firstBad) {
        this.stats.firstBad = { tick: p.tick, server: p.hash, client: mine, cmds: p.cmds ?? [] };
        console.warn('[desync] wire mismatch at tick', p.tick, 'last commands', p.cmds);
      }
    }
    for (const k of driftKeys(live, this.shadow)) this.stats.drift[k] = (this.stats.drift[k] ?? 0) + 1;
  }
}

/** Top-level keys where `live` and `shadow` differ (missing on one side counts). */
export function driftKeys(live: Any, shadow: Any): string[] {
  const keys = new Set([...Object.keys(live ?? {}), ...Object.keys(shadow ?? {})]);
  const out: string[] = [];
  for (const k of keys) {
    const a = live?.[k];
    const b = shadow?.[k];
    if (a === b) continue;
    if (a === undefined || b === undefined || hashJson(a as Json) !== hashJson(b as Json)) out.push(k);
  }
  return out.sort();
}
