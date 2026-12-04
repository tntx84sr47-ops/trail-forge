/* Trail Frontier — authoritative room simulation (protocol v2). Owner: Claude.
   Transport-agnostic: the Node WebSocket server and the Cloudflare Durable Object both drive this class.
   The server runs shared/ at a fixed 20 Hz; clients only send commands and receive state diffs + events. */
import { createGame, TICK_DT, type CharId, type Game, type GameCommand, type GameEvent, type Json } from '../../shared/index.ts';

export const SEED_HOST = 'p1';
import { diffJson, hashJson } from '../../shared/multi.ts';
import { onGameEvent as questOnEvent } from '../../shared/quests.ts';
import { combatWire, roundWire, type WireDiff } from './wire.ts';

/** Animals, NPCs and caravans farther than this from a viewer are only refreshed every FAR_EVERY frames. */
export const AOI_RADIUS = 50;
export const FAR_EVERY = 20;
/** World sections that change every tick but matter little: refreshed with the far round only. */
const SLOW_KEYS = ['villages', 'timeOfDay', 'wind'];

/** Commands a remote client must never run on the shared world. */
const DENIED = new Set<GameCommand['type']>([
  'newGame',
  'importSave',
  'exportSave',
  'damage',
  'attack',
  // client-local settings: each phone keeps its own, they must not change the shared world
  'setQuality',
  'setControls',
  'setAudio',
  'setBatterySaver',
  'setCameraMode',
  'openPanel',
  'setControlProfile',
]);

export type CmdResult = { ok: true } | { ok: false; reason: string };

export interface RoomSimOpts {
  seed?: number;
  mapId?: 'moontrail' | 'florida';
  hardcore?: boolean;
  /** Serialized world from `save()`. */
  save?: string;
}

export interface OutEvents {
  /** Events for everyone in the room (positional fx, sounds, world changes). */
  world: GameEvent[];
  /** Events for one member (their toasts, craft results). */
  byPlayer: Record<string, GameEvent[]>;
}

const PRIVATE = new Set(['toast', 'craft', 'capture', 'interact']);

export class RoomSim {
  readonly game: Game;
  private acc = 0;
  private hostId: string | null = null;
  /** True while the pre-created seed host slot has not been taken by a real member. */
  private seedFree = false;
  private readonly pendingOut: OutEvents = { world: [], byPlayer: {} };

  constructor(opts: RoomSimOpts = {}) {
    this.game = createGame({ seed: opts.seed ?? 1, mapId: opts.mapId ?? 'moontrail' });
    if (opts.save) this.game.deserialize(opts.save);
    if (opts.hardcore && !this.game.state.parental.hardcoreUnlocked) {
      this.game.command({ type: 'setFamily', on: false }, 'p1');
    }
    const members = Object.values(this.game.state.players);
    this.hostId = members.find((m) => m.host)?.id ?? null;
    this.seedFree = this.hostId === SEED_HOST && members.length === 1;
    if (this.seedFree) {
      this.hostId = null;
      this.game.setOnline(SEED_HOST, false); // the seed host slot waits for its real owner
    }
  }

  /** Map a network player id to a game member id (we use the network id directly; the first member becomes host). */
  join(id: string, o: { profile: 'adult' | 'child'; char: CharId }): boolean {
    const st = this.game.state;
    if (this.seedFree) {
      // First real member takes over the pre-created host slot so there is exactly one host.
      this.rename(SEED_HOST, id, o);
      this.hostId = id;
      this.seedFree = false;
      return true;
    }
    if (st.players[id]) {
      this.game.setOnline(id, true);
      return true;
    }
    const ok = this.game.addPlayer(id, o);
    if (ok && !this.hostId) this.hostId = id;
    return ok;
  }

  private rename(from: string, to: string, o: { profile: 'adult' | 'child'; char: CharId }) {
    const st = this.game.state as unknown as {
      players: Record<string, Record<string, unknown>>;
      slices: Record<string, unknown>;
      activeId: string;
    };
    const m = st.players[from]!;
    delete st.players[from];
    st.players[to] = { ...m, id: to, profile: o.profile, char: o.char, online: true, host: true };
    st.activeId = to;
  }

  leave(id: string) {
    this.game.setOnline(id, false); // offline members sleep in place and cannot be hurt
  }

  isOnline(id: string): boolean {
    return !!this.game.state.players[id]?.online;
  }

  onlineCount(): number {
    return Object.values(this.game.state.players).filter((p) => p.online).length;
  }

  command(id: string, cmd: GameCommand): CmdResult {
    if (DENIED.has(cmd.type)) return { ok: false, reason: 'denied' };
    this.flush(null);
    const ok = this.game.command(cmd, id);
    this.flush(id, true);
    return ok ? { ok: true } : { ok: false, reason: 'rejected' };
  }

  /** Advance real time; runs as many fixed 20 Hz steps as elapsed. Paused when nobody is online. Returns steps run. */
  advance(dtSec: number): number {
    if (this.onlineCount() === 0) return 0;
    this.acc += Math.min(dtSec, 0.5);
    let n = 0;
    while (this.acc >= TICK_DT) {
      this.acc -= TICK_DT;
      this.game.step();
      n++;
    }
    this.flush(null);
    return n;
  }

  private flush(owner: string | null, fromCommand = false) {
    const evs = this.game.drainEvents();
    // B1 K1: the game feeds quests only from events still pending at its next tick, and draining resets that scan.
    // Events made by a command (a Strike that finishes a boss, a craft, a talk, a capture) are drained right here,
    // so feed them to the quests now — once — or online they would never count.
    if (fromCommand) {
      const extra: GameEvent[] = [];
      for (const e of evs) questOnEvent(this.game.state, e, { events: extra });
      evs.push(...extra);
    }
    for (const e of evs) {
      const pid = e.pid ?? owner ?? (PRIVATE.has(e.type) ? this.hostId : null);
      if (pid && PRIVATE.has(e.type)) (this.pendingOut.byPlayer[pid] ||= []).push(e);
      else this.pendingOut.world.push(e);
    }
  }

  takeEvents(): OutEvents {
    const out: OutEvents = { world: this.pendingOut.world.splice(0), byPlayer: {} };
    for (const k of Object.keys(this.pendingOut.byPlayer)) out.byPlayer[k] = this.pendingOut.byPlayer[k]!.splice(0);
    return out;
  }

  // ── per-viewer state sync ────────────────────────────────────────────────────────────────────
  // Every viewer has a server-side baseline of what its client already holds. Each emission builds
  // the viewer's "interest view" of the world (far animals/NPCs/caravans and village stock keep their
  // old values, refreshed every FAR_EVERY emissions), then sends only the difference to the baseline.
  private viewers = new Map<string, { base: Json; n: number }>();

  /** B1 C3: send the compact combat section (tests flip it off to measure the saving). */
  static compactCombat = true;

  private curState(): { [k: string]: Json } {
    const cur = roundWire(JSON.parse(this.game.serialize()).state as Json) as { [k: string]: Json };
    if (RoomSim.compactCombat && cur.combat) cur.combat = combatWire(cur.combat)!;
    return cur;
  }

  /** Register a viewer and return the full state it must start from. */
  addViewer(id: string): { tick: number; state: Json } {
    const cur = this.curState();
    const view = this.viewFor(id, cur, null, true);
    this.viewers.set(id, { base: view, n: 0 });
    return { tick: this.game.state.tickNo, state: view };
  }

  removeViewer(id: string) {
    this.viewers.delete(id);
  }

  private viewFor(id: string, cur: { [k: string]: Json }, base: { [k: string]: Json } | null, far: boolean): Json {
    const me = (this.game.playerView(id)?.player.position ?? { x: 0, z: 0 }) as { x: number; z: number };
    const view: { [k: string]: Json } = { ...cur };
    const R2 = AOI_RADIUS * AOI_RADIUS;
    for (const key of ['animals', 'npcs', 'caravans']) {
      const arr = cur[key] as { [k: string]: Json }[] | undefined;
      const old = base?.[key] as { [k: string]: Json }[] | undefined;
      if (!arr) continue;
      if (far || !old || old.length !== arr.length) continue; // refresh round or shape change: send everything
      view[key] = arr.map((e, i) => {
        const dx = (e.x as number) - me.x;
        const dz = (e.z as number) - me.z;
        return dx * dx + dz * dz <= R2 || old[i]!.id !== e.id ? e : old[i]!;
      });
    }
    if (!far && base) {
      for (const key of SLOW_KEYS) if (key in base) view[key] = base[key]!;
    }
    // B1 C3: mobs beyond the viewer's interest radius keep their last sent values between refresh rounds
    // (bosses are few and always fresh; spawns, despawns and mode changes still go out at once).
    const cb = cur.combat as { [k: string]: Json } | undefined;
    const ob = base?.combat as { [k: string]: Json } | undefined;
    if (!far && cb && ob && Array.isArray(cb.mobs) && Array.isArray(ob.mobs)) {
      const old = ob.mobs as { [k: string]: Json }[];
      view.combat = {
        ...cb,
        mobs: (cb.mobs as { [k: string]: Json }[]).map((e, i) => {
          const o = old[i];
          if (!o || o.uid !== e.uid || o.mode !== e.mode) return e;
          const dx = (e.x as number) - me.x;
          const dz = (e.z as number) - me.z;
          return dx * dx + dz * dz <= R2 ? e : o;
        }),
      };
    }
    return view;
  }

  /** Changes this viewer needs since its last frame, or null when nothing changed. */
  frame(id: string): WireDiff | null {
    const v = this.viewers.get(id);
    if (!v) return null;
    const cur = this.curState();
    v.n++;
    const far = v.n % FAR_EVERY === 0;
    const view = this.viewFor(id, cur, v.base as { [k: string]: Json }, far);
    const d = diffJson({ state: v.base }, { state: view });
    const prefix = (p: string[]) => p.slice(1).join('/');
    const from = this.game.state.tickNo;
    v.base = view;
    if (!d.set.length && !d.del.length) return null;
    return { from, to: from, set: d.set.map((x) => [prefix(x.path), x.value] as [string, Json]), del: d.del.map(prefix) };
  }

  stateHash(): string {
    return this.game.stateHash();
  }

  /** B1 K1/K2 desync check: hash of what the server believes viewer `id` holds (its baseline after the last frame). */
  viewerHash(id: string): string | null {
    const v = this.viewers.get(id);
    return v ? hashJson(v.base) : null;
  }

  save(): string {
    return this.game.serialize();
  }

  toJson(): Json {
    return JSON.parse(this.game.serialize()) as Json;
  }
}
