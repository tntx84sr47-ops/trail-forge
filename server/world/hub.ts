/* Trail Frontier — multiplayer hub, protocol v2 (authoritative worlds). Owner: Claude.
   Transport-agnostic: Node (ws) and Cloudflare Durable Objects both call accept()/pump().
   v2 = v1 (rooms, presence, phrases, tokens) + the server runs the world: cmd → snap/frame/ev/poses. */
import type { GameCommand, GameEvent, Json } from '../../shared/index.ts';
import { decodeAppearance, defaultAppearance, encodeAppearance } from '../../shared/appearance.ts';
import { RoomSim } from './room-sim.ts';
import type { RoomSimOpts } from './room-sim.ts'; // ==== COMBAT ==== C-A4
import { physOptsFor } from './phys-cap.ts'; // ==== COMBAT ==== C-A4
import { fillPlayed, nextPlayed } from './world-usage.ts'; // ==== LEAD ==== ORPHAN-1
import { PreMigrate, preKey, freeUndoKey } from './room-premigrate.ts'; // ==== LEAD ==== SAVE-SAFE-1; LIVEOPS W2-05 preKey, freeUndoKey
import { RoomBackups, loadMeta, saveMeta } from './room-backup.ts';
import { RoomWatch } from './room-invariants.ts'; // ==== LIVEOPS ==== S-b7e4cd5 live-world invariants
import { worldCapError, hostedList } from './world-cap.ts';
import { isOrphan } from './orphan-worlds.ts'; // ==== LEAD ==== S-0519d4d // ==== LIVEOPS ==== S-225f37e server-side world cap; S-017ac69 hosted list
import { HubVitals, hubShape, physRoomsList } from './hub-vitals.ts'; // ==== LIVEOPS ==== S-06d3063 hub vitals in /health; S-9d2a22f shape; S-0d4f95d
import { META_KEY, parseMeta } from './room-backup.ts'; // ==== LIVEOPS ==== S-893717a
import { childRefusalNotice, askBring } from './hub-notice.ts'; // ==== LIVEOPS ==== S-279a028, S-679472b
import { RoomDaily, restoreRoom, keepPreMigration, type RestoreResult } from './room-daily.ts'; // ==== LEAD ==== Q9 daily copy + restore // COMBAT: backup ring + automatic restore; VQ2-b roster guard
import { roomWorldV } from '../../shared/migrate/world-version.ts';
import { CHAT_HISTORY, CHAT_MIN_GAP_MS, REPORTS_KEPT, canSee, cleanText, maskText, pushBounded, type ChatChannel, type ChatMsg, type ChatReport } from './chat.ts';
import { tierOf, type DeviceTier } from '../../shared/combat/tiers.ts'; // ==== COMBAT ==== C-A2

export const PROTOCOL = 2;
const CODE_ABC = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
export const MAX_MEMBERS = 4;
/** A TEMPORARY room (guest / test, `temp: true`) nobody has been in for this long is deleted with its world.
 *  Family worlds are never deleted automatically — only by their host (`deleteRoom`). */
export const EMPTY_ROOM_TTL_MS = 24 * 3600 * 1000;
const FRAME_MS = 250; // state diffs 4 Hz
const POSE_MS = 100; // poses 10 Hz
const MAX_MSG = 8 * 1024;
const MSG_PER_SEC = 60;
const SAVE_EVERY_MS = 10_000;
/** G177: min gap between createRoom/joinRoom attempts per player (light anti-cheat). */
export const JOIN_MIN_GAP_MS = 1500;

export interface Sock {
  send(data: string): void;
  close(code?: number, reason?: string): void;
}
export interface Store {
  get(key: string): Promise<string | undefined>;
  put(key: string, value: string): Promise<void>;
  del?(key: string): Promise<void>;
}
export interface HubOpts {
  now?: () => number;
  random?: (n: number) => Uint8Array;
  phraseOk?: (key: string) => boolean;
  /** ==== COMBAT ==== C-A4 stage 2: physics for every room this hub opens (node-server TF_PHYS=1); off by default. */
  room?: Pick<RoomSimOpts, 'phys' | 'mobPhys'>;
  /** ==== LIVEOPS ==== S-b7e4cd5: how often a live room's invariants are checked (default 5 min). */
  invEveryMs?: number;
  /** ==== LIVEOPS ==== BUILD-ID: the deploy's build id for SAVE-SAFE-1 (worker env TF_BUILD_SHA); unset = serverBuildId(). */
  build?: string;
}

interface Player {
  id: string;
  token: string;
  name: string;
  profile: 'adult' | 'child';
  /** G5: the device profile kind from the start flow (age decides it). `profile` stays adult / child for the rules. */
  kind?: 'adult' | 'child' | 'toddler' | 'guest';
  char: 'hero' | 'jacqueline';
  /** Appearance wire code (shared/appearance.ts). Missing in old saves: filled with the default look. */
  app?: string;
  /** Guest profile: reads the All channel only. */
  guest?: boolean;
  tier?: DeviceTier; // ==== COMBAT ==== C-A2 device tier from the hello (anything but 'full' = lite)
  room: string | null;
  lastSeen: number;
  created: number;
}
interface Room {
  code: string;
  name: string;
  mode: 'family' | 'hardcore';
  host: string;
  members: string[];
  created: number;
  /** ==== LEAD ==== ORPHAN-1: game minutes played in this world (absent = not measured yet) */
  played?: number;
  /** Member who became Jacqueline for good (first child login). */
  jacBy?: string;
  /** Guest / test room: expires EMPTY_ROOM_TTL_MS after the last visit. Family worlds are persistent. */
  temp?: boolean;
  map?: 'moontrail' | 'florida';
  /** 4-digit adult PIN (salted hash): guards deleting the world, the word filter and Hardcore creation. */
  pin?: { salt: string; hash: string };
  /** Word filter; on unless the owner switched it off. */
  filter?: boolean;
  chat?: ChatMsg[];
  chatN?: number;
  reports?: ChatReport[];
  /** Removed by the owner: cannot come back with the code. */
  kicked?: string[];
  /** T-36 W7: world version of the room (absent = v1, every room made before). A saved snapshot still decides in RoomSim. */
  worldV?: 1 | 2;
  /** J1: the room was created without the AI companion (applied once, when its world is first built). */
  companion?: false;
}
interface Conn {
  sock: Sock;
  pid: string | null;
  room: string | null;
  win: number;
  cnt: number;
}

/** The world seed of a room: the same on the server and in the phone's local copy. */
export const roomSeed = (code: string) => parseInt(code.slice(0, 5), 36) % 100000;
const PIN_RE = /^\d{4}$/;
async function pinHash(salt: string, pin: string): Promise<string> {
  const d = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(`${salt}:${pin}`));
  return Array.from(new Uint8Array(d), (b) => b.toString(16).padStart(2, '0')).join('');
}

const r2 = (n: number) => Math.round(n * 100) / 100;
const clean = (s: unknown) => String(s ?? '').replace(/[<>&"'`\\]/g, '').trim().slice(0, 16) || 'Player';

export class Hub {
  private players: Record<string, Player> = {};
  private rooms: Record<string, Room> = {};
  private sims = new Map<string, RoomSim>();
  private conns = new Set<Conn>();
  private refusals = new Map<string, number>(); // ==== LIVEOPS ==== S-279a028 (room:child) → last notice time
  private asks = new Map<string, number>(); // ==== LIVEOPS ==== S-679472b sender → last «ask to bring it»
  private probeEvery = 0; private frameNo = 0; // ==== LIVEOPS ==== S-2388d1c K2 desync probe (0 = off; never on the Cloudflare hub)
  /** ==== LIVEOPS ==== S-2388d1c: dev / test hubs only — after every `n`th frame each viewer also gets `{t:'probe', tick, hash, cmds}`. */
  setProbe(n: number) { this.probeEvery = Math.max(0, n | 0); }
  private dirty = new Set<string>();
  private metaDirty = false;
  private lastPump = 0;
  private lastFrame = 0;
  private lastPose = 0;
  private lastSave = 0;
  private lastChat = new Map<string, number>();
  /** G177: light anti-cheat — join/create spam throttle per player. */
  private lastJoin = new Map<string, number>();
  private readonly now: () => number;
  private readonly backups: RoomBackups;
  private readonly premig: PreMigrate; // ==== LEAD ==== SAVE-SAFE-1
  private readonly daily: RoomDaily; // ==== LEAD ==== Q9
  private readonly roomOpts: Pick<RoomSimOpts, 'phys' | 'mobPhys'>; // ==== COMBAT ==== C-A4
  readonly watch: RoomWatch; // ==== LIVEOPS ==== S-b7e4cd5
  readonly vitals: HubVitals; // ==== LIVEOPS ==== S-06d3063
  private readonly rnd: (n: number) => Uint8Array;
  private readonly phraseOk: (k: string) => boolean;

  constructor(private store: Store, opts: HubOpts = {}) {
    this.now = opts.now ?? (() => Date.now());
    this.rnd = opts.random ?? ((n) => crypto.getRandomValues(new Uint8Array(n)));
    this.phraseOk = opts.phraseOk ?? ((k) => /^[a-z0-9_.-]{1,40}$/.test(k));
    this.backups = new RoomBackups(store, this.now);
    this.premig = new PreMigrate(store, this.now, opts.build || undefined); // ==== LEAD ==== SAVE-SAFE-1; LIVEOPS BUILD-ID: opts.build
    this.daily = new RoomDaily(store, this.now); // ==== LEAD ==== Q9
    this.roomOpts = opts.room ?? {}; // ==== COMBAT ==== C-A4
    this.watch = new RoomWatch(this.now, opts.invEveryMs); // ==== LIVEOPS ==== S-b7e4cd5
    this.vitals = new HubVitals(); // ==== LIVEOPS ==== S-06d3063
  }

  async init() {
    const rawMeta = await this.store.get(META_KEY); // ==== LIVEOPS ==== S-893717a: was the roster opened from its copy?
    const meta = await loadMeta<Player, Room>(this.store, this.now); // ==== COMBAT ==== VQ2-b a damaged roster opens its copy (room-backup.ts)
    this.vitals.rosterRestored = rawMeta !== undefined && !parseMeta(rawMeta); // ==== LIVEOPS ==== S-893717a
    if (meta) {
      this.players = meta.players;
      this.rooms = meta.rooms;
    }
    await this.gc();
    if (await fillPlayed(this.rooms, (c) => this.store.get('sim:' + c))) this.metaDirty = true; // ==== LEAD ==== ORPHAN-1 (read only: rooms without a measure get one from their snapshot)
  }

  /** Delete rooms that have had nobody online for EMPTY_ROOM_TTL_MS (their world, members' links included). Returns removed codes. */
  async gc(): Promise<string[]> {
    const t = this.now();
    const gone: string[] = [];
    for (const r of Object.values(this.rooms)) {
      if (!r.temp) continue; // family worlds live until their host deletes them
      if (this.roomConns(r.code).length) continue;
      const last = Math.max(r.created, ...r.members.map((id) => this.players[id]?.lastSeen ?? 0));
      if (t - last < EMPTY_ROOM_TTL_MS) continue;
      gone.push(r.code);
    }
    for (const code of gone) await this.dropRoom(code);
    if (gone.length) {
      this.metaDirty = true;
      await this.save();
    }
    return gone;
  }

  /** Remove a room and its world: members are unlinked, open sockets are told and moved out. */
  private async dropRoom(code: string) {
    const r = this.rooms[code];
    if (!r) return;
    for (const c of this.roomConns(code)) {
      this.send(c, { t: 'roomDeleted', code });
      c.room = null;
    }
    for (const id of r.members) if (this.players[id]?.room === code) this.players[id]!.room = null;
    delete this.rooms[code];
    this.sims.get(code)?.dispose(); // ==== COMBAT ==== C-A4 frees the room's physics worlds
    this.sims.delete(code);
    this.watch.forget(code); // ==== LIVEOPS ==== S-b7e4cd5
    this.vitals.forget(code); // ==== LIVEOPS ==== S-159782a
    this.dirty.delete(code);
    await this.store.del?.('sim:' + code);
    await this.backups.drop(code); // COMBAT: backups go with the room
    await this.premig.drop(code); // ==== LEAD ==== SAVE-SAFE-1
  }

  private hex(n: number) {
    return Array.from(this.rnd(n), (b) => b.toString(16).padStart(2, '0')).join('');
  }
  private newCode() {
    let c: string;
    do c = Array.from(this.rnd(6), (b) => CODE_ABC[b % CODE_ABC.length]).join('');
    while (this.rooms[c]);
    return c;
  }
  private send(c: Conn, m: unknown) {
    try {
      c.sock.send(JSON.stringify(m));
    } catch {
      /* closed */
    }
  }
  private roomConns(code: string) {
    return [...this.conns].filter((c) => c.pid && c.room === code);
  }
  private bcast(code: string, m: unknown, except?: Conn) {
    const s = JSON.stringify(m);
    for (const c of this.roomConns(code)) if (c !== except) try { c.sock.send(s); } catch { /* closed */ }
  }
  private isOnline(code: string, pid: string) {
    return this.roomConns(code).some((c) => c.pid === pid);
  }
  /** The live simulation of a room, for tests only (node-server exposes it when TF_TEST=1). */
  peekSim(code: string): RoomSim | undefined {
    return this.sims.get(code);
  }
  private async sim(code: string): Promise<RoomSim> {
    let s = this.sims.get(code);
    if (s) return s;
    const saved = await this.store.get('sim:' + code);
    if (await this.premig.beforeOpen(code, saved)) console.warn('[tf2] room', code, 'copied before a new build opened it'); // ==== LEAD ==== SAVE-SAFE-1
    const r = this.rooms[code]!;
    // COMBAT room-backup.ts: a damaged stored world opens from the newest good backup (the damaged bytes are kept)
    s = await this.backups.open(code, saved, (save) => new RoomSim({ seed: roomSeed(code), mapId: r.map ?? 'moontrail', hardcore: r.mode === 'hardcore', save, worldV: r.worldV ?? 1, ...physOptsFor(this.sims.values(), this.roomOpts) })); // ==== COMBAT ==== C-A4 physics opts (capped)
    if (await keepPreMigration(this.store, this.now, code, saved, s)) console.warn('[tf2] room', code, 'was changed by the load; original kept as simpre'); // ==== LEAD ==== S-f8d1b6b copy before a migration
    if (!saved && r.companion === false) s.game.command({ type: 'setCompanion', present: false }); // J1: a new room without the AI companion (a saved world keeps its own flag)
    if (s.restoredFrom !== null) console.warn('[tf2] room', code, 'restored from backup', s.restoredFrom);
    if (s.loadFailed) console.warn('[tf2] room', code, 'snapshot not loaded, kept verbatim:', s.loadProblems.join(', ') || 'unreadable'); // COMBAT: snapshot guard (#108)
    this.sims.set(code, s);
    return s;
  }
  private roomView(r: Room) {
    const sim = this.sims.get(r.code);
    return {
      code: r.code,
      name: r.name,
      mode: r.mode,
      host: r.host,
      members: r.members.map((id) => {
        const p = this.players[id]!;
        const v = sim?.game.playerView(id);
        const pose = v ? { x: v.player.position.x, y: v.player.position.y, z: v.player.position.z, yaw: v.player.yaw, anim: v.player.anim, mounted: !!v.player.mounted } : null;
        return { id, name: p.name, profile: p.profile, ...(p.kind && p.kind !== 'adult' ? { kind: p.kind } : {}), char: p.char, app: p.app ?? encodeAppearance(defaultAppearance()), guest: !!p.guest, online: this.isOnline(r.code, id), lastSeen: p.lastSeen, pose };
      }),
      map: r.map ?? 'moontrail',
      seed: roomSeed(r.code),
      hasPin: !!r.pin,
      worldV: r.worldV ?? 1,
      filter: r.filter !== false,
      // G144 / COMBAT: client Together mark when the stored world was kept, not loaded
      loadFailed: !!sim?.loadFailed,
      companions: { jacqueline: { controller: r.jacBy ? 'player' : 'ai', playerId: r.jacBy ?? null } },
    };
  }
  private pushRoom(code: string) {
    const r = this.rooms[code];
    if (r) this.bcast(code, { t: 'room', room: this.roomView(r) });
  }

  /** True when the room has no PIN, or `pin` matches it. */
  private async pinOk(r: Room, pin: unknown): Promise<boolean> {
    if (!r.pin) return true;
    return typeof pin === 'string' && PIN_RE.test(pin) && (await pinHash(r.pin.salt, pin)) === r.pin.hash;
  }
  private visibleChat(r: Room, p: Player): ChatMsg[] {
    return (r.chat ?? []).filter((m) => canSee(m, { id: p.id, guest: !!p.guest }, !!this.players[m.from]?.guest));
  }

  /** Register a new socket; returns the handlers the transport must call. */
  accept(sock: Sock) {
    const c: Conn = { sock, pid: null, room: null, win: this.now(), cnt: 0 };
    this.conns.add(c);
    return {
      message: (raw: string) => {
        if (raw.length > MAX_MSG) return;
        const t = this.now();
        if (t - c.win > 1000) {
          c.win = t;
          c.cnt = 0;
        }
        if (++c.cnt > MSG_PER_SEC) return;
        let m: { t?: string; [k: string]: unknown };
        try {
          m = JSON.parse(raw);
        } catch {
          return;
        }
        return this.handle(c, m).catch((e) => console.warn('[tf2] handler', (e as Error).message));
      },
      close: () => this.onClose(c),
    };
  }

  private onClose(c: Conn) {
    this.conns.delete(c);
    this.vitals.bye(c); // ==== LIVEOPS ==== S-94906cd
    if (!c.pid) return;
    const p = this.players[c.pid];
    if (p) {
      p.lastSeen = this.now();
      this.metaDirty = true;
    }
    if (c.room && !this.isOnline(c.room, c.pid)) {
      const sim = this.sims.get(c.room);
      sim?.leave(c.pid);
      sim?.removeViewer(c.pid);
      this.dirty.add(c.room);
      this.bcast(c.room, { t: 'presence', id: c.pid, online: false });
      this.pushRoom(c.room);
    }
  }

  private async enter(c: Conn, code: string) {
    await this.gc();
    const r = this.rooms[code];
    const p = this.players[c.pid!]!;
    if (!r) return this.send(c, { t: 'error', k: 'no_room' });
    { const n = childRefusalNotice(r, p, this.now(), this.refusals); if (n) for (const o of this.conns) if (o.room === r.code && o.pid !== p.id && this.players[o.pid!]?.profile === 'adult') this.send(o, n); } // ==== LIVEOPS ==== S-279a028 tell the adults
    if (r.mode === 'hardcore' && p.profile !== 'adult') return this.send(c, { t: 'error', k: 'hardcore_adults_only' });
    if (r.kicked?.includes(p.id)) return this.send(c, { t: 'error', k: 'kicked' });
    if (p.room && p.room !== code) this.leave(c, p);
    // G176: only keep a roster seat after sim.join succeeds (no ghost members on join_failed)
    const added = !r.members.includes(p.id);
    if (added) {
      if (r.members.length >= MAX_MEMBERS) return this.send(c, { t: 'error', k: 'room_full' });
      r.members.push(p.id);
    }
    const sim = await this.sim(code);
    if (!sim.join(p.id, { profile: p.profile, char: p.char, tier: p.tier, kind: p.kind })) { // ==== COMBAT ==== C-A2 tier; K13 hello kind (toddler safety)
      if (added) r.members = r.members.filter((id) => id !== p.id);
      return this.send(c, { t: 'error', k: 'join_failed' });
    }
    c.room = code;
    p.room = code;
    this.metaDirty = true;
    this.dirty.add(code);
    this.send(c, { t: 'room', room: this.roomView(r) });
    this.send(c, { t: 'chatHistory', list: this.visibleChat(r, p) });
    const snap = sim.addViewer(p.id);
    this.send(c, { t: 'snap', tick: snap.tick, state: snap.state });
    this.bcast(code, { t: 'presence', id: p.id, online: true }, c);
    this.pushRoom(code);
  }

  private leave(c: Conn, p: Player) {
    const code = c.room ?? p.room;
    const r = code ? this.rooms[code] : null;
    if (!code || !r) return;
    const sim = this.sims.get(code);
    sim?.leave(p.id);
    sim?.removeViewer(p.id);
    r.members = r.members.filter((x) => x !== p.id);
    p.room = null;
    c.room = null;
    this.metaDirty = true;
    this.dirty.add(code);
    this.bcast(code, { t: 'presence', id: p.id, online: false, left: true });
    this.pushRoom(code);
  }

  private async handle(c: Conn, m: { t?: string; [k: string]: unknown }) {
    if (m.t === 'hello') {
      if (((m.v as number) | 0) !== PROTOCOL) return this.send(c, { t: 'error', k: 'protocol', need: PROTOCOL });
      let p = m.token ? Object.values(this.players).find((x) => x.token === String(m.token)) : undefined;
      if (!p) {
        p = { id: this.hex(4), token: this.hex(12), created: this.now() } as Player;
        this.players[p.id] = p;
      }
      p.name = clean(m.name);
      p.profile = m.profile === 'child' ? 'child' : 'adult';
      p.char = m.char === 'jacqueline' ? 'jacqueline' : 'hero';
      p.guest = m.guest === true;
      p.kind = m.kind === 'child' || m.kind === 'toddler' || m.kind === 'guest' ? m.kind : 'adult'; // G5: never trusted for rules, only shown
      if (p.profile === 'adult' && (p.kind === 'child' || p.kind === 'toddler')) p.kind = 'adult'; // the rule profile wins over a stale label
      p.tier = tierOf(m.tier); // ==== COMBAT ==== C-A2
      this.vitals.hello(c, m.client); // ==== LIVEOPS ==== S-94906cd engine count
      const app = decodeAppearance(m.app);
      p.app = encodeAppearance(app ?? (p.app ? decodeAppearance(p.app) ?? defaultAppearance() : defaultAppearance(p.profile === 'child' ? 'child' : 'adult')));
      if (p.room && this.rooms[p.room]?.jacBy === p.id) {
        p.char = 'jacqueline';
        p.profile = 'child';
      }
      p.lastSeen = this.now();
      c.pid = p.id;
      this.metaDirty = true;
      for (const o of this.conns) if (o !== c && o.pid === p.id) try { o.sock.close(4000, 'replaced'); } catch { /* closed */ }
      this.send(c, { t: 'welcome', token: p.token, playerId: p.id, protocol: PROTOCOL, hosted: hostedList(this.rooms, p.id, roomSeed) }); // ==== LIVEOPS ==== S-017ac69: the worlds this player hosts
      if (p.room && this.rooms[p.room] && m.resume !== false) await this.enter(c, p.room); // ==== LIVEOPS ==== S-225f37e: a create/join connection does not land in the last room first
      return;
    }
    if (!c.pid) return this.send(c, { t: 'error', k: 'hello_first' });
    const p = this.players[c.pid]!;
    switch (m.t) {
      case 'createRoom': {
        if (!this.allowJoinAttempt(p.id)) return this.send(c, { t: 'error', k: 'join_slow' });
        const mode = m.mode === 'hardcore' ? 'hardcore' : 'family';
        if (mode === 'hardcore' && p.profile !== 'adult') return this.send(c, { t: 'error', k: 'hardcore_adults_only' });
        const pin = m.pin === undefined || m.pin === null ? '' : String(m.pin);
        if (pin && !PIN_RE.test(pin)) return this.send(c, { t: 'error', k: 'pin_format' });
        if (mode === 'hardcore' && !pin) return this.send(c, { t: 'error', k: 'pin_needed' });
        const capErr = worldCapError(this.rooms, p.id, m.temp === true); // ==== LIVEOPS ==== S-225f37e: a 6th hosted world is refused, nothing is deleted
        if (capErr) return this.vitals.capRefused(), this.send(c, { t: 'error', k: capErr }); // ==== LIVEOPS ==== S-1271376 counted for /health
        const code = this.newCode();
        const salt = this.hex(8);
        this.rooms[code] = {
          code,
          name: clean(m.name || 'Family'),
          mode,
          host: p.id,
          members: [],
          created: this.now(),
          map: m.map === 'florida' ? 'florida' : 'moontrail',
          ...(pin ? { pin: { salt, hash: await pinHash(salt, pin) } } : {}),
          ...(m.temp === true ? { temp: true } : {}),
          ...(roomWorldV(m.worldV) === 2 ? { worldV: 2 as const } : {}), // v1 room records stay as before
          ...(m.companion === false ? { companion: false as const } : {}), // J1
        };
        this.metaDirty = true;
        return this.enter(c, code);
      }
      // ==== LEAD ==== S-0519d4d begin: host-only, confirmed cleanup of worlds nobody ever played (see orphan-worlds.ts)
      case 'orphanScan':
      case 'orphanClean': {
        const asked = m.t === 'orphanClean' ? (Array.isArray(m.codes) ? m.codes.slice(0, 10).map((x) => String(x).toUpperCase().trim()) : []) : null;
        const found: { code: string; name: string; created: number }[] = [];
        for (const r of Object.values(this.rooms)) {
          if (asked && !asked.includes(r.code)) continue;
          if (!isOrphan(r, p.id, await this.store.get('sim:' + r.code), this.roomConns(r.code).length, this.now())) continue;
          if (asked && !(await this.pinOk(r, m.pin))) continue; // a world with a PIN needs it, like any delete
          found.push({ code: r.code, name: r.name, created: r.created });
        }
        if (!asked) return this.send(c, { t: 'orphans', list: found.sort((a, b) => a.created - b.created) });
        for (const f of found) await this.dropRoom(f.code);
        if (found.length) { this.metaDirty = true; await this.save(); }
        return this.send(c, { t: 'orphansCleaned', removed: found.map((f) => f.code) });
      }
      // ==== LEAD ==== S-0519d4d end
      case 'deleteRoom': {
        // Only the host, and only with the room code typed back as confirmation (the UI asks twice).
        const code = String(m.code ?? '').toUpperCase().trim();
        const room = this.rooms[code];
        if (!room) return this.send(c, { t: 'error', k: 'no_room' });
        if (room.host !== p.id) return this.send(c, { t: 'error', k: 'host_only' });
        if (String(m.confirm ?? '').toUpperCase().trim() !== code) return this.send(c, { t: 'error', k: 'confirm_needed' });
        if (!(await this.pinOk(room, m.pin))) return this.send(c, { t: 'error', k: 'pin_wrong' });
        await this.dropRoom(code);
        this.metaDirty = true;
        await this.save();
        return this.send(c, { t: 'roomDeleted', code });
      }
      case 'joinRoom':
        if (!this.allowJoinAttempt(p.id)) return this.send(c, { t: 'error', k: 'join_slow' });
        return this.enter(c, String(m.code ?? '').toUpperCase().trim());
      case 'leaveRoom':
        return this.leave(c, p);
      case 'cmd': {
        const sim = c.room ? this.sims.get(c.room) : null;
        if (!sim || !m.c || typeof m.c !== 'object') return;
        const res = sim.command(p.id, m.c as GameCommand);
        if (!res.ok) this.send(c, { t: 'reject', seq: m.seq ?? null, reason: res.reason });
        else if (m.seq !== undefined) this.send(c, { t: 'ack', seq: m.seq });
        this.dirty.add(c.room!);
        return;
      }
      case 'say': {
        const key = String(m.key ?? '');
        if (!c.room || !this.phraseOk(key)) return;
        this.bcast(c.room, { t: 'said', id: p.id, key });
        return;
      }
      case 'claimCompanion': {
        const sim = c.room ? this.sims.get(c.room) : null;
        if (!sim || !c.room || m.id !== 'jacqueline') return;
        const room = this.rooms[c.room]!;
        const asKid = p.char === 'jacqueline' && p.profile === 'child';
        // Any guest of a family room (not its host) may become Jacqueline: she is the daughter's character.
        if (!asKid && !(room.mode === 'family' && room.host !== p.id)) return this.send(c, { t: 'error', k: 'wrong_character' });
        if (room.jacBy) return this.send(c, { t: 'error', k: room.jacBy === p.id ? 'already_yours' : 'already_claimed' });
        if (sim.command(p.id, { type: 'claimJacqueline' }).ok && sim.game.state.companions.jacqueline.controller === 'player') {
          p.char = 'jacqueline';
          p.profile = 'child';
          room.jacBy = p.id;
          this.metaDirty = true;
          this.bcast(c.room, { t: 'companionClaimed', id: 'jacqueline', playerId: p.id });
        }
        this.dirty.add(c.room);
        this.pushRoom(c.room);
        return;
      }
      case 'setAppearance': {
        const app = decodeAppearance(m.app);
        if (!app) return this.send(c, { t: 'error', k: 'bad_appearance' });
        p.app = encodeAppearance(app);
        this.metaDirty = true;
        if (c.room) this.pushRoom(c.room);
        return;
      }
      case 'chat': {
        const room = c.room ? this.rooms[c.room] : null;
        if (!room) return;
        const text = cleanText(m.text);
        if (!text) return;
        const t = this.now();
        if (t - (this.lastChat.get(p.id) ?? 0) < CHAT_MIN_GAP_MS) return this.send(c, { t: 'error', k: 'chat_slow' });
        let ch: ChatChannel = m.ch === 'family' ? 'family' : m.ch === 'whisper' ? 'whisper' : 'all';
        const to = ch === 'whisper' ? String(m.to ?? '') : undefined;
        if (ch === 'whisper' && (!to || to === p.id || !room.members.includes(to))) return this.send(c, { t: 'error', k: 'no_such_player' });
        if (ch === 'family' && p.guest) ch = 'all';
        this.lastChat.set(p.id, t);
        const shown = room.filter === false ? { text, masked: false } : maskText(text);
        const msg: ChatMsg = { n: (room.chatN = (room.chatN ?? 0) + 1), at: t, ch, from: p.id, ...(to ? { to } : {}), text: shown.text, ...(shown.masked ? { masked: true } : {}) };
        pushBounded((room.chat ??= []), msg, CHAT_HISTORY);
        this.metaDirty = true;
        for (const o of this.roomConns(room.code)) {
          const op = this.players[o.pid!];
          if (op && canSee(msg, { id: op.id, guest: !!op.guest }, !!p.guest)) this.send(o, { t: 'chat', msg });
        }
        return;
      }
      case 'report': {
        const room = c.room ? this.rooms[c.room] : null;
        const about = String(m.id ?? '');
        if (!room || about === p.id || !room.members.includes(about)) return;
        const evidence = (room.chat ?? []).filter((x) => x.from === about && x.ch !== 'whisper').slice(-3).map((x) => x.text);
        pushBounded((room.reports ??= []), { at: this.now(), by: p.id, about, note: cleanText(m.note).slice(0, 80), evidence }, REPORTS_KEPT);
        this.metaDirty = true;
        return this.send(c, { t: 'reported', id: about });
      }
      case 'reports': {
        const room = c.room ? this.rooms[c.room] : null;
        if (!room || room.host !== p.id) return this.send(c, { t: 'error', k: 'host_only' });
        return this.send(c, { t: 'reports', list: room.reports ?? [] });
      }
      // ==== LEAD ==== SAVE-SAFE-1 stage 2: the host sees the copies made before updates and can put one back
      case 'worldCopies': {
        const room = c.room ? this.rooms[c.room] : null;
        if (!room || room.host !== p.id) return this.send(c, { t: 'error', k: 'host_only' });
        return this.send(c, { t: 'worldCopies', code: room.code, copies: await this.premig.info(room.code) });
      }
      case 'restoreWorld': {
        const code = String(m.code ?? '').toUpperCase().trim();
        const room = this.rooms[code];
        if (!room) return this.send(c, { t: 'error', k: 'no_room' });
        if (room.host !== p.id) return this.send(c, { t: 'error', k: 'host_only' });
        if (String(m.confirm ?? '').toUpperCase().trim() !== code) return this.send(c, { t: 'error', k: 'confirm_needed' });
        if (!(await this.pinOk(room, m.pin))) return this.send(c, { t: 'error', k: 'pin_wrong' });
        // ==== LIVEOPS begin ==== W2-05 (Agent05 #1036): check the copy BEFORE the live world is detached (a refusal keeps it and its pending autosave)
        const chosen = Number.isInteger(Number(m.slot)) && Number(m.slot) >= 0 ? await this.store.get(preKey(code, Number(m.slot))) : undefined;
        if (chosen === undefined) return this.send(c, { t: 'error', k: 'no_copy' });
        if (!this.copyLoads(code, chosen)) return this.send(c, { t: 'error', k: 'copy_unreadable' });
        const latest = this.sims.get(code)?.save(); // progress since the last autosave is kept apart too, not only the stored world
        if (latest !== undefined && latest !== chosen && latest !== (await this.store.get('sim:' + code))) await this.store.put(await freeUndoKey(this.store, `simbad:${code}:${this.now()}:live`, latest), latest);
        // ==== LIVEOPS end ====
        const live = this.sims.get(code);
        this.sims.delete(code); // nothing may autosave the old world over the copy
        this.dirty.delete(code);
        if (!(await this.premig.restore(code, Number(m.slot)))) {
          if (live) this.sims.set(code, live);
          return this.send(c, { t: 'error', k: 'no_copy' });
        }
        live?.dispose();
        this.watch.forget(code);
        this.vitals.forget(code);
        for (const k of this.roomConns(code)) {
          this.send(k, { t: 'worldRestored', code });
          k.room = null;
        }
        return;
      }
      // ==== end LEAD ====
      case 'setPin': {
        const room = c.room ? this.rooms[c.room] : null;
        if (!room || room.host !== p.id) return this.send(c, { t: 'error', k: 'host_only' });
        const pin = String(m.pin ?? '');
        if (!PIN_RE.test(pin)) return this.send(c, { t: 'error', k: 'pin_format' });
        if (!(await this.pinOk(room, m.old))) return this.send(c, { t: 'error', k: 'pin_wrong' });
        const salt = this.hex(8);
        room.pin = { salt, hash: await pinHash(salt, pin) };
        this.metaDirty = true;
        this.pushRoom(room.code);
        return;
      }
      case 'setFilter': {
        const room = c.room ? this.rooms[c.room] : null;
        if (!room || room.host !== p.id) return this.send(c, { t: 'error', k: 'host_only' });
        if (!(await this.pinOk(room, m.pin))) return this.send(c, { t: 'error', k: 'pin_wrong' });
        room.filter = m.on !== false;
        this.metaDirty = true;
        this.pushRoom(room.code);
        return;
      }
      case 'kick': {
        const room = c.room ? this.rooms[c.room] : null;
        const id = String(m.id ?? '');
        if (!room || room.host !== p.id) return this.send(c, { t: 'error', k: 'host_only' });
        if (id === p.id || !room.members.includes(id)) return this.send(c, { t: 'error', k: 'no_such_player' });
        const target = this.players[id]!;
        const theirs = this.roomConns(room.code).filter((o) => o.pid === id);
        for (const o of theirs) this.send(o, { t: 'kicked', code: room.code });
        this.leave(theirs[0] ?? { sock: { send() {}, close() {} }, pid: id, room: room.code, win: 0, cnt: 0 }, target);
        for (const o of theirs) o.room = null;
        (room.kicked ??= []).push(id);
        this.metaDirty = true;
        return;
      }
      case 'ask': { // ==== LIVEOPS ==== S-679472b «ask to bring it»: relay to one online member of the same room
        const room = c.room ? this.rooms[c.room] : null, to = this.players[String(m.to ?? '')];
        const online = !!room && !!to && this.roomConns(room.code).some((o) => o.pid === to.id);
        const r = askBring(room, p, to ? { id: to.id, name: to.name, online } : null, m.item, this.now(), this.asks);
        if (r.relay) for (const o of this.roomConns(room!.code)) if (o.pid === to!.id) this.send(o, r.relay);
        return this.send(c, r.reply);
      } // ==== LIVEOPS end ====
      case 'ping':
        return this.send(c, { t: 'pong', at: this.now(), gap: this.vitals.gapMs() }); // ==== LIVEOPS ==== S-c9aa539 hub step gap for the busy line
    }
  }

  /** G177: true if this player may create/join now; records the attempt when allowed. */
  private allowJoinAttempt(pid: string): boolean {
    const t = this.now();
    const prev = this.lastJoin.get(pid) ?? 0;
    if (t - prev < JOIN_MIN_GAP_MS) return false;
    this.lastJoin.set(pid, t);
    return true;
  }

  /** Drive the simulation and the outgoing streams. Call every ~20–50 ms. */
  async pump() {
    const t = this.now();
    const dt = this.lastPump ? (t - this.lastPump) / 1000 : 0;
    this.lastPump = t;
    const doFrame = t - this.lastFrame >= FRAME_MS;
    const doPose = t - this.lastPose >= POSE_MS;
    if (doFrame) this.lastFrame = t;
    if (doFrame) this.frameNo++; // ==== LIVEOPS ==== S-2388d1c
    if (doPose) this.lastPose = t;
    this.vitals.begin(); // ==== LIVEOPS ==== S-06d3063
    for (const [code, sim] of this.sims) {
      if (!this.roomConns(code).length) continue;
      sim.advance(dt);
      const ev = sim.takeEvents();
      if (ev.world.length) this.bcast(code, { t: 'ev', list: ev.world });
      for (const [pid, list] of Object.entries(ev.byPlayer)) {
        if (!list.length) continue;
        for (const c of this.roomConns(code)) if (c.pid === pid) this.send(c, { t: 'ev', list: list as GameEvent[] });
      }
      if (doFrame) {
        for (const c of this.roomConns(code)) {
          const w = sim.frame(c.pid!);
          if (w) this.send(c, { t: 'frame', ...w });
          if (w && this.probeEvery && this.frameNo % this.probeEvery === 0) this.send(c, { t: 'probe', ...sim.probe(c.pid!) }); // ==== LIVEOPS ==== S-2388d1c
        }
      }
      if (doPose) {
        const list = this.rooms[code]!.members.flatMap((id) => {
          const v = sim.game.playerView(id);
          if (!v) return [];
          const q = v.player;
          return [{ i: id, x: r2(q.position.x), y: r2(q.position.y), z: r2(q.position.z), yaw: r2(q.yaw), anim: q.anim, mounted: !!q.mounted }];
        });
        if (list.length) this.bcast(code, { t: 'poses', list });
      }
      this.dirty.add(code);
      this.vitals.room(code); // ==== LIVEOPS ==== S-d9e4140 per-room step time
    }
    this.vitals.end(); // ==== LIVEOPS ==== S-06d3063
    if (t - this.lastSave >= SAVE_EVERY_MS) await this.save();
  }

  async save() {
    this.lastSave = this.now();
    if (this.metaDirty) {
      this.metaDirty = false;
      await saveMeta(this.store, JSON.stringify({ players: this.players, rooms: this.rooms })); // ==== COMBAT ==== VQ2-b roster + copy
    }
    for (const code of [...this.dirty]) {
      this.dirty.delete(code);
      const sim = this.sims.get(code);
      if (sim) await this.store.put('sim:' + code, this.vitals.snap(code, sim.save())); // ==== LIVEOPS ==== S-159782a snapshot size (value unchanged)
      if (sim) { const pm = nextPlayed(this.rooms[code]?.played, sim.game.state.simTime); if (pm !== undefined && this.rooms[code]) { this.rooms[code]!.played = pm; this.metaDirty = true; } } // ==== LEAD ==== ORPHAN-1
      if (sim) this.watch.maybe(code, sim.game.state, this.rooms[code]?.mode ?? 'family'); // ==== LIVEOPS ==== S-b7e4cd5 read-only check, never throws
      if (sim && this.watch.allowBackup(code)) await this.backups.maybeBackup(code, sim); // COMBAT: hourly backup ring (room-backup.ts); LIVEOPS: paused while the world is worse than at load
      if (sim) await this.daily.maybeDaily(code, sim); // ==== LEAD ==== Q9 daily copy (room-daily.ts)
    }
  }

  // ==== LEAD begin ==== owner Q9: list a room's copies / put it back to one (room-daily.ts); only while nobody is in it
  async roomCopies(code: string) { return this.rooms[code] ? { ok: true, code, copies: await this.daily.list(code) } : { ok: false, err: 'no_room' }; }
  async restoreRoom(code: string, from: string): Promise<RestoreResult> {
    const r = this.rooms[code];
    if (r && this.roomConns(code).length === 0) await this.save(); // the live world is stored first, so restore keeps it as simprev
    return restoreRoom(this.store, this.now, code, from, {
      exists: !!r, busy: this.roomConns(code).length > 0,
      closeLive: () => { this.sims.get(code)?.dispose(); this.sims.delete(code); this.dirty.delete(code); this.watch.forget(code); /* ==== LIVEOPS ==== S-b7e4cd5 */ },
      loadsCleanly: (save) => { const t = new RoomSim({ seed: roomSeed(code), mapId: r?.map ?? 'moontrail', hardcore: r?.mode === 'hardcore', save, worldV: r?.worldV ?? 1 }); const ok = !t.loadFailed; t.dispose(); return ok; },
    });
  }
  // ==== LEAD end ====
  /** ==== LIVEOPS ==== W2-05: a world copy opens as a room (same test as the daily restore's loadsCleanly). */
  private copyLoads(code: string, save: string): boolean { const r = this.rooms[code]; try { const t = new RoomSim({ seed: roomSeed(code), mapId: r?.map ?? 'moontrail', hardcore: r?.mode === 'hardcore', save, worldV: r?.worldV ?? 1 }); const ok = !t.loadFailed; t.dispose(); return ok; } catch { return false; } }
  adminVitals() { return { slowRooms: this.vitals.slowRoomsList(), physRooms: physRoomsList(this.sims.entries()), at: new Date(this.now()).toISOString() }; } // ==== LIVEOPS ==== S-0d4f95d: /admin/vitals (owner token)
  stats() {
    return { conns: this.conns.size, rooms: Object.keys(this.rooms).length, sims: this.sims.size, players: Object.keys(this.players).length, physRooms: [...this.sims.values()].filter((x) => x.phys || x.mobPhys).length, ...this.watch.stats(), ...this.vitals.stats(), ...hubShape(this.sims.values(), this.rooms), saveBuild: this.premig.build }; // ==== COMBAT ==== C-A4 physRooms; LIVEOPS S-b7e4cd5 inv*, S-06d3063 pump*, S-9d2a22f shape; BUILD-ID saveBuild
  }
}

export type { Json };
