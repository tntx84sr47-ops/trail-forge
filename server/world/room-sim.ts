/* Trail Frontier — authoritative room simulation (protocol v2). Owner: Claude.
   Transport-agnostic: the Node WebSocket server and the Cloudflare Durable Object both drive this class.
   The server runs shared/ at a fixed 20 Hz; clients only send commands and receive state diffs + events. */
import { LEGACY_SKY_CLOCK, DAYLIGHT_SECONDS, NIGHT_SECONDS } from '../../shared/world-climate.ts'; // ==== LEAD ====
import { createGame, TICK_DT, type CharId, type Game, type GameCommand, type GameEvent, type Json } from '../../shared/index.ts';

export const SEED_HOST = 'p1';
import { diffJson, hashJson } from '../../shared/multi.ts';
import { onGameEvent as questOnEvent } from '../../shared/quests.ts';
import { combatWire, roundWire, type WireDiff } from './wire.ts';
import { interestView } from '../../shared/world/interest.ts';
import { ensureCombat } from '../../shared/combat/mobs.ts';
import { snapshotWorldV } from '../../shared/migrate/world-version.ts'; // T-36 W7 restart guard
import { snapshotProblems } from './snapshot-guard.ts'; // ITEMS I10 suggestion: refuse damaged room snapshots
import { mayJoin, setPvpRoom, setTier, tierOf, type DeviceTier } from '../../shared/combat/tiers.ts';
import { setMemberKind } from '../../shared/combat/companions.ts'; // K13
import { createRoomPhys, type RoomPhys } from '../../shared/physics/room-phys.ts'; // ==== WORLD W-A3d (one line) ====
import { MobPhysics, type PhysHook } from '../../shared/combat/mob-physics.ts'; // C-A4 (the worker aliases Jolt to a stub: server/cf/wrangler.toml)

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
  /** LEAD: deployment sky timing (shared/world-climate.ts); a log without it was recorded under the legacy 4.8-minute clock. */
  skyClock?: Partial<import('../../shared/world-climate.ts').SkyClockSettings>;
  seed?: number;
  mapId?: 'moontrail' | 'florida';
  hardcore?: boolean;
  /** T-36 W7: world version of the room (hub passes `roomWorldV` / `snapshotWorldV`); absent = v1. */
  worldV?: 1 | 2;
  /** Serialized world from `save()`. */
  save?: string;
  /** K2: record a replayable room log (tests, dev servers). */
  record?: boolean;
  /** K2: wall-clock start of a recorded room; with it the game sees a virtual clock (start + tick × 50 ms). */
  clock0?: number;
  /** C-A2: a PvP room (none yet): LITE (touch-only phone) players can never join it. */
  pvp?: boolean;
  /** ==== WORLD W-A3d: Jolt collision pass after every step (shared/physics/room-phys.ts); off by default. ==== */
  phys?: boolean;
  /**
   * C-A4: mob / boss capsules on Jolt (shared/combat/mob-physics.ts); off by default. Live from tick 0 after
   * `await preloadRoomPhys()`, else from when Jolt has loaded (await `mobPhysReady`).
   */
  mobPhys?: boolean;
}

export interface OutEvents {
  /** Events for everyone in the room (positional fx, sounds, world changes). */
  world: GameEvent[];
  /** Events for one member (their toasts, craft results). */
  byPlayer: Record<string, GameEvent[]>;
}

const PRIVATE = new Set(['toast', 'craft', 'capture', 'interact']);

// ── B1 K2: room log, replay and desync probe ─────────────────────────────────────────────────────
/** Everything that can change a room's world, in call order. Frames/viewers only read, so they are not logged. */
export type RoomLogEntry =
  | { k: 'join'; id: string; profile: 'adult' | 'child'; char: CharId; tier?: DeviceTier; kind?: string }
  | { k: 'leave'; id: string }
  | { k: 'cmd'; id: string; cmd: GameCommand }
  | { k: 'place'; id: string; x: number; z: number; yaw?: number }
  /** One `advance()` call that ran `n` fixed steps (then drained events — the batch matters for quest scanning). */
  | { k: 'adv'; n: number };
export interface RoomLog {
  v: 1;
  opts: RoomSimOpts;
  entries: RoomLogEntry[];
  /** World hash after the advance that reached each checkpoint tick (every HASH_EVERY ticks). */
  hashes: Record<number, string>;
}
/** One checkpoint per simulated second. */
export const HASH_EVERY = 20;
export interface ReplayResult {
  ok: boolean;
  /** First checkpoint tick whose hash differs (null when all match). */
  firstBad: number | null;
  checked: number;
  hash: string;
  tick: number;
}
/** Commands kept for a desync report. */
export const PROBE_CMDS = 20;

export class RoomSim {
  /** Replaced only in the constructor, when a snapshot throws half-way through loading (see load). */
  game: Game;
  private acc = 0;
  private hostId: string | null = null;
  /** S-98642e5: members who may not reshape the ground here (a child, a toddler, a guest): earthworks are the world's grown-ups' only. */
  private readonly noEarth = new Set<string>();
  /** True while the pre-created seed host slot has not been taken by a real member. */
  private seedFree = false;
  private readonly pendingOut: OutEvents = { world: [], byPlayer: {} };

  /** K2: the room log while recording (opts.record), else null. */
  readonly log: RoomLog | null;
  /** K2: the last commands (any mode) for a desync report. */
  private readonly lastCmds: { t: number; id: string; type: string }[] = [];

  /** K2: virtual clock start (recording / replay only); null = the real clock. */
  private readonly clock0: number | null;
  /** T-36 W9: the room was built as world v2 (the hub passes worldV); frames then use the interest policy. */
  private readonly v2: boolean;
  /** C-A4: mob / boss bodies (null until loaded, or when the room has no mob physics). */
  mobPhys: PhysHook | null = null;
  /** C-A4 stage 3: WORLD's player pass sweeps into the mob world (one Jolt world for the room). */
  private sharedWorld = false;
  /** Mob world still loading (Jolt not preloaded). */
  private mobPhysPending = false;
  /** C-A4: resolves when the mob physics world is ready (at once without opts.mobPhys). */
  readonly mobPhysReady: Promise<void>;
  private disposed = false;
  /** The snapshot passed in when it could not be loaded (corrupt / unknown version): kept verbatim, never overwritten. */
  private unloaded: string | null = null;
  /** ==== WORLD W-A3d: the Jolt collision pass (opts.phys), else null. ==== */
  readonly phys: RoomPhys | null;

  constructor(opts: RoomSimOpts = {}) {
    this.clock0 = opts.clock0 ?? (opts.record ? Date.now() : null);
    const mobPhys0 = opts.mobPhys ? MobPhysics.createSync() : null;
    this.mobPhys = mobPhys0;
    this.mobPhysPending = !!opts.mobPhys && !this.mobPhys;
    this.mobPhysReady =
      opts.mobPhys && !this.mobPhys
        ? MobPhysics.create().then((p) => {
            this.mobPhysPending = false;
            if (this.disposed) p.dispose();
            else this.mobPhys = p;
          })
        : Promise.resolve();
    // T-36 W7 restart guard: with a save, the world version always comes from the save (a v2 world loaded as v1 would
    // be replaced by a fresh v1 world and then autosaved over — family worlds must never be lost).
    const worldV: 1 | 2 = opts.save ? snapshotWorldV(opts.save) : (opts.worldV ?? 1);
    this.v2 = worldV === 2;
    this.log = opts.record ? { v: 1, opts: { ...opts, record: false, clock0: this.clock0!, skyClock: opts.skyClock ?? { daylightSeconds: DAYLIGHT_SECONDS, nightSeconds: NIGHT_SECONDS } /* ==== LEAD ==== new logs name their clock */ }, entries: [], hashes: {} } : null;
    this.game = this.timed(() => createGame({ seed: opts.seed ?? 1, mapId: opts.mapId ?? 'moontrail', worldV, ...(opts.skyClock ? { skyClock: opts.skyClock } : {}) })); // ==== LEAD ==== sky clock
    this.timed(() => {
      // A save that does not load keeps its bytes: save() hands them back instead of the fresh world (never overwrite).
      if (opts.save) this.load(opts.save, () => createGame({ seed: opts.seed ?? 1, mapId: opts.mapId ?? 'moontrail', worldV, ...(opts.skyClock ? { skyClock: opts.skyClock } : {}) }));
      // B1 K7: the room mode sets the rules every time the room loads. A Family room is always Family (it used to stay on
      // the createGame default `familyMode: false`); a Hardcore room (adults + PIN, server/world/hub.ts) is Hardcore.
      this.game.state.familyMode = !opts.hardcore;
      this.game.state.parental.hardcoreUnlocked = !!opts.hardcore;
      const cs = ensureCombat(this.game.state) as { hc?: 1 };
      if (opts.hardcore) cs.hc = 1;
      else delete cs.hc;
      setPvpRoom(this.game.state, !!opts.pvp); // C-A2 device tiers
    });
    // ==== WORLD W-A3d ==== C-A4 stage 3: with mob physics live, players sweep into the same Jolt world (one per room)
    this.phys = opts.phys ? createRoomPhys(() => this.game, mobPhys0 ? { world: mobPhys0.physWorld } : {}) : null;
    this.sharedWorld = !!(this.phys && mobPhys0);
    const members = Object.values(this.game.state.players);
    this.hostId = members.find((m) => m.host)?.id ?? null;
    this.seedFree = this.hostId === SEED_HOST && members.length === 1;
    if (this.seedFree) {
      this.hostId = null;
      this.game.setOnline(SEED_HOST, false); // the seed host slot waits for its real owner
    }
  }

  /**
   * K2: the shared sim reads the wall clock (parental timers, labor regen, bubbles). A recorded or replayed room runs
   * it against a virtual clock — start + tick × 50 ms — so a replay is bit-identical. Live rooms keep the real clock.
   */
  private timed<T>(fn: () => T): T {
    this.epoch++; // every state change goes through here: the shared frame state (curState) is rebuilt after it
    if (this.clock0 === null) return fn();
    const real = Date.now;
    const base = this.clock0;
    const tick = () => (this as { game?: Game }).game?.state.tickNo ?? 0;
    Date.now = () => base + tick() * 50;
    try {
      return fn();
    } finally {
      Date.now = real;
    }
  }

  /** Map a network player id to a game member id (we use the network id directly; the first member becomes host). */
  join(id: string, o: { profile: 'adult' | 'child'; char: CharId; tier?: DeviceTier; kind?: string }): boolean {
    this.log?.entries.push({ k: 'join', id, profile: o.profile, char: o.char, ...(o.tier ? { tier: o.tier } : {}), ...(o.kind ? { kind: o.kind } : {}) });
    // C-A2: the hello's tier (anything but 'full' = LITE); LITE never enters a PvP room and is never a PvP target
    const tier = tierOf(o.tier);
    if (!mayJoin(this.game.state, tier)) return false;
    const ok = this.timed(() => this.joinNow(id, o));
    if (ok) setTier(this.game.state, id, tier);
    if (ok) this.noEarth[o.profile === 'child' || o.kind === 'guest' || o.kind === 'child' || o.kind === 'toddler' ? 'add' : 'delete'](id); // S-98642e5
    if (ok) setMemberKind(this.game.state, id, o.profile === 'child' ? o.kind : null); // K13: hello kind (toddler never a target); an adult rule profile never carries one
    // A stored world that could not be loaded is kept verbatim (load); tell whoever joins instead of a silent fresh world.
    if (ok && this.unloaded !== null) (this.pendingOut.byPlayer[id] ||= []).push({ type: 'toast', key: 'toast.room_not_loaded' });
    else if (ok && this.restoredFrom !== null) (this.pendingOut.byPlayer[id] ||= []).push({ type: 'toast', key: 'toast.room_restored' });
    return ok;
  }

  private joinNow(id: string, o: { profile: 'adult' | 'child'; char: CharId }): boolean {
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
    this.log?.entries.push({ k: 'leave', id });
    this.timed(() => this.game.setOnline(id, false)); // offline members sleep in place and cannot be hurt
  }

  isOnline(id: string): boolean {
    return !!this.game.state.players[id]?.online;
  }

  onlineCount(): number {
    return Object.values(this.game.state.players).filter((p) => p.online).length;
  }

  command(id: string, cmd: GameCommand): CmdResult {
    if (DENIED.has(cmd.type)) return { ok: false, reason: 'denied' };
    if ((cmd.type === 'earthwork' || (cmd.type as string) === 'earthRestore') && (this.noEarth.has(id) || !this.game.state.players[id])) { // S-fa99062: restoring the ground is reshaping it too
      // S-98642e5: only the world's own grown-ups may reshape the ground (EARTHWORKS-RULES: adults only, family only)
      (this.pendingOut.byPlayer[id] ||= []).push({ type: 'toast', key: 'toast.earth_family_only' });
      return { ok: false, reason: 'denied' };
    }
    this.log?.entries.push({ k: 'cmd', id, cmd: JSON.parse(JSON.stringify(cmd)) as GameCommand });
    this.lastCmds.push({ t: this.game.state.tickNo, id, type: cmd.type });
    if (this.lastCmds.length > PROBE_CMDS) this.lastCmds.shift();
    const ok = this.timed(() => {
      this.flush(null);
      const done = this.game.command(cmd, id);
      this.flush(id, true);
      return done;
    });
    return ok ? { ok: true } : { ok: false, reason: 'rejected' };
  }

  /** Advance real time; runs as many fixed 20 Hz steps as elapsed. Paused when nobody is online. Returns steps run. */
  advance(dtSec: number): number {
    if (this.onlineCount() === 0) return 0;
    this.acc += Math.min(dtSec, 0.5);
    let n = 0;
    while (this.acc >= TICK_DT) {
      this.acc -= TICK_DT;
      n++;
    }
    this.runSteps(n);
    return n;
  }

  /** `n` fixed steps, then one drain — the unit both live play and replay use. */
  private runSteps(n: number) {
    const t0 = this.game.state.tickNo;
    this.timed(() => {
      for (let i = 0; i < n; i++) {
        this.mobPhys?.mark(this.game.state); // C-A4
        this.game.step();
        this.phys?.afterStep(TICK_DT); // ==== WORLD W-A3d ====
        this.mobPhys?.apply(this.game.state, TICK_DT, this.game.heightAt); // C-A4
      }
      this.flush(null);
    });
    if (this.log && n > 0) {
      this.log.entries.push({ k: 'adv', n });
      const t1 = this.game.state.tickNo;
      if (Math.floor(t1 / HASH_EVERY) > Math.floor(t0 / HASH_EVERY)) this.log.hashes[t1] = this.game.stateHash();
    }
  }

  /** C-A4: free the physics worlds (WASM memory) when the room is unloaded. */
  dispose(): void {
    this.disposed = true;
    this.phys?.dispose(); // WORLD W-A3d pass (first: it may sweep in the mob world, C-A4 stage 3)
    this.mobPhys?.dispose();
    this.mobPhys = null;
  }

  /** C-A4 stage 3: Jolt worlds this room holds (0–2; 1 when players and mobs share one). For server/world/phys-cap.ts. */
  get physWorlds(): number {
    if (this.disposed) return 0;
    const mob = this.mobPhys || this.mobPhysPending ? 1 : 0;
    return mob + (this.phys && !this.sharedWorld ? 1 : 0);
  }

  /** Put a member somewhere (test hook, logged so a replay does the same). */
  place(id: string, x: number, z: number, yaw?: number): boolean {
    const st = this.game.state;
    if (!st.players[id]) return false;
    this.log?.entries.push({ k: 'place', id, x, z, ...(yaw === undefined ? {} : { yaw }) });
    const body = id === st.activeId ? st.player : st.slices[id]!.player;
    body.position.x = x;
    body.position.z = z;
    body.position.y = this.game.heightAt(x, z) + 1;
    if (yaw !== undefined) body.yaw = yaw;
    this.epoch++;
    return true;
  }

  /**
   * K2: re-run a room log through the same RoomSim calls and compare the world hash at every checkpoint.
   * `tamper` runs before each step batch (tests inject non-determinism with it).
   */
  static replay(log: RoomLog, tamper?: (sim: RoomSim) => void): ReplayResult {
    const sim = new RoomSim({ ...log.opts, record: false, skyClock: log.opts.skyClock ?? LEGACY_SKY_CLOCK }); // ==== LEAD ==== logs from before the 3 h clock replay under the old one // C-A4: a mob-physics room replays bit-identically when Jolt is preloaded (live from tick 0)
    let firstBad: number | null = null;
    let checked = 0;
    for (const e of log.entries) {
      if (e.k === 'join') sim.join(e.id, { profile: e.profile, char: e.char, tier: e.tier, kind: e.kind });
      else if (e.k === 'leave') sim.leave(e.id);
      else if (e.k === 'cmd') sim.command(e.id, e.cmd);
      else if (e.k === 'place') sim.place(e.id, e.x, e.z, e.yaw);
      else {
        tamper?.(sim);
        sim.runSteps(e.n);
        const want = log.hashes[sim.game.state.tickNo];
        if (want !== undefined) {
          checked++;
          if (firstBad === null && sim.game.stateHash() !== want) firstBad = sim.game.state.tickNo;
        }
      }
    }
    return { ok: firstBad === null, firstBad, checked, hash: sim.game.stateHash(), tick: sim.game.state.tickNo };
  }

  /**
   * K2 desync probe for dev builds: the server's tick, the hash of what viewer `id` holds and the last commands.
   * A client compares `hash` with `hashJson(its replica)` after applying the frame of the same tick; on a mismatch it
   * reports `cmds` (request for the hub to send this: docs/requests.md).
   */
  probe(id: string): { tick: number; hash: string | null; cmds: { t: number; id: string; type: string }[] } {
    return { tick: this.game.state.tickNo, hash: this.viewerHash(id), cmds: this.lastCmds.slice() };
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
  /** W7: the old 50 m AOI view instead of the W9 interest policy — only for tests that measure the saving. */
  static legacyAoi = false;

  /** Bumped by every state change (timed(), place); `invalidate()` for code that edits `game.state` directly (tests). */
  private epoch = 0;
  private curCache: { epoch: number; tick: number; compact: boolean; cur: { [k: string]: Json } } | null = null;

  /** Drop the shared frame state after editing `game.state` directly (outside RoomSim's methods). */
  invalidate(): void {
    this.epoch++;
  }

  /**
   * The wire form of the whole world, built once per state change and shared by every viewer's frame. It used to be
   * rebuilt for each viewer (serialize + parse + round): 4 players on a v2 world spent ~24 of 30 ms per emission on it.
   * Viewers never mutate it (interestView / viewFor copy what they change; diffJson only reads).
   */
  private curState(): { [k: string]: Json } {
    const tick = this.game.state.tickNo;
    const c = this.curCache;
    if (c && c.epoch === this.epoch && c.tick === tick && c.compact === RoomSim.compactCombat) return c.cur;
    const cur = roundWire(JSON.parse(this.game.serialize()).state as Json) as { [k: string]: Json };
    if (RoomSim.compactCombat && cur.combat) cur.combat = combatWire(cur.combat)!;
    this.curCache = { epoch: this.epoch, tick, compact: RoomSim.compactCombat, cur };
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
    // T-36 W9 + W7 (WORLD ask, tests/world-w7-v1-interest.test.ts): every room, v1 and v2, uses WORLD's interest policy —
    // drawn entities exact, ~18 % fewer bytes than the 50 m AOI in v1 rooms; it only shapes the wire, never the save.
    // The old AOI below stays only as the measurement baseline (RoomSim.legacyAoi, tests).
    if (!RoomSim.legacyAoi) return interestView(cur, base, me, this.viewers.get(id)?.n ?? 0);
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

  /** True when the save passed in could not be loaded (the hub may warn; save() keeps the original bytes). */
  /** Snapshot paths that made the load refuse (shape guard), for the hub log; empty when it loaded or failed otherwise. */
  loadProblems: string[] = [];
  /** Set by the hub (room-backup.ts) when the stored world was damaged and this room was opened from backup slot N. */
  restoredFrom: number | null = null;

  /**
   * Restore a room snapshot, or keep it verbatim. A damaged snapshot (wrong-typed containers, see snapshot-guard.ts) is
   * refused before it touches the game; one that still throws while loading leaves a fresh world in place. Either way
   * save() hands the original bytes back, so the stored family world is never overwritten.
   */
  private load(save: string, fresh: () => Game): void {
    let parsed: unknown = null;
    try {
      parsed = JSON.parse(save);
    } catch {
      parsed = null;
    }
    if (parsed !== null) {
      const tmpl = (JSON.parse(this.game.serialize()) as { state: Record<string, unknown> }).state;
      this.loadProblems = snapshotProblems(parsed, tmpl);
      if (this.loadProblems.length) {
        this.unloaded = save;
        return;
      }
    }
    try {
      if (this.game.deserialize(save) === false) this.unloaded = save;
    } catch {
      this.unloaded = save;
      this.game = fresh();
    }
  }

  get loadFailed(): boolean {
    return this.unloaded !== null;
  }

  save(): string {
    if (this.unloaded !== null) return this.unloaded; // the original snapshot stays as it was (see constructor)
    return this.game.serialize();
  }

  toJson(): Json {
    return JSON.parse(this.game.serialize()) as Json;
  }
}
