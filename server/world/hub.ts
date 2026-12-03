/* Trail Frontier — multiplayer hub, protocol v2 (authoritative worlds). Owner: Claude.
   Transport-agnostic: Node (ws) and Cloudflare Durable Objects both call accept()/pump().
   v2 = v1 (rooms, presence, phrases, tokens) + the server runs the world: cmd → snap/frame/ev/poses. */
import type { GameCommand, GameEvent, Json } from '../../shared/index.ts';
import { RoomSim } from './room-sim.ts';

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
}

interface Player {
  id: string;
  token: string;
  name: string;
  profile: 'adult' | 'child';
  char: 'hero' | 'jacqueline';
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
  /** Member who became Jacqueline for good (first child login). */
  jacBy?: string;
  /** Guest / test room: expires EMPTY_ROOM_TTL_MS after the last visit. Family worlds are persistent. */
  temp?: boolean;
}
interface Conn {
  sock: Sock;
  pid: string | null;
  room: string | null;
  win: number;
  cnt: number;
}

const r2 = (n: number) => Math.round(n * 100) / 100;
const clean = (s: unknown) => String(s ?? '').replace(/[<>&"'`\\]/g, '').trim().slice(0, 16) || 'Player';

export class Hub {
  private players: Record<string, Player> = {};
  private rooms: Record<string, Room> = {};
  private sims = new Map<string, RoomSim>();
  private conns = new Set<Conn>();
  private dirty = new Set<string>();
  private metaDirty = false;
  private lastPump = 0;
  private lastFrame = 0;
  private lastPose = 0;
  private lastSave = 0;
  private readonly now: () => number;
  private readonly rnd: (n: number) => Uint8Array;
  private readonly phraseOk: (k: string) => boolean;

  constructor(private store: Store, opts: HubOpts = {}) {
    this.now = opts.now ?? (() => Date.now());
    this.rnd = opts.random ?? ((n) => crypto.getRandomValues(new Uint8Array(n)));
    this.phraseOk = opts.phraseOk ?? ((k) => /^[a-z0-9_.-]{1,40}$/.test(k));
  }

  async init() {
    const meta = await this.store.get('meta');
    if (meta) {
      try {
        const j = JSON.parse(meta) as { players: Record<string, Player>; rooms: Record<string, Room> };
        this.players = j.players ?? {};
        this.rooms = j.rooms ?? {};
      } catch {
        /* start empty */
      }
    }
    await this.gc();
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
    this.sims.delete(code);
    this.dirty.delete(code);
    await this.store.del?.('sim:' + code);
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
    const r = this.rooms[code]!;
    s = new RoomSim({ seed: parseInt(code.slice(0, 5), 36) % 100000, hardcore: r.mode === 'hardcore', save: saved });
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
        return { id, name: p.name, profile: p.profile, char: p.char, online: this.isOnline(r.code, id), lastSeen: p.lastSeen, pose };
      }),
      companions: { jacqueline: { controller: r.jacBy ? 'player' : 'ai', playerId: r.jacBy ?? null } },
    };
  }
  private pushRoom(code: string) {
    const r = this.rooms[code];
    if (r) this.bcast(code, { t: 'room', room: this.roomView(r) });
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
    if (r.mode === 'hardcore' && p.profile !== 'adult') return this.send(c, { t: 'error', k: 'hardcore_adults_only' });
    if (p.room && p.room !== code) this.leave(c, p);
    if (!r.members.includes(p.id)) {
      if (r.members.length >= MAX_MEMBERS) return this.send(c, { t: 'error', k: 'room_full' });
      r.members.push(p.id);
    }
    const sim = await this.sim(code);
    if (!sim.join(p.id, { profile: p.profile, char: p.char })) return this.send(c, { t: 'error', k: 'join_failed' });
    c.room = code;
    p.room = code;
    this.metaDirty = true;
    this.dirty.add(code);
    this.send(c, { t: 'room', room: this.roomView(r) });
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
      if (p.room && this.rooms[p.room]?.jacBy === p.id) {
        p.char = 'jacqueline';
        p.profile = 'child';
      }
      p.lastSeen = this.now();
      c.pid = p.id;
      this.metaDirty = true;
      for (const o of this.conns) if (o !== c && o.pid === p.id) try { o.sock.close(4000, 'replaced'); } catch { /* closed */ }
      this.send(c, { t: 'welcome', token: p.token, playerId: p.id, protocol: PROTOCOL });
      if (p.room && this.rooms[p.room]) await this.enter(c, p.room);
      return;
    }
    if (!c.pid) return this.send(c, { t: 'error', k: 'hello_first' });
    const p = this.players[c.pid]!;
    switch (m.t) {
      case 'createRoom': {
        const mode = m.mode === 'hardcore' ? 'hardcore' : 'family';
        if (mode === 'hardcore' && p.profile !== 'adult') return this.send(c, { t: 'error', k: 'hardcore_adults_only' });
        const code = this.newCode();
        this.rooms[code] = { code, name: clean(m.name || 'Family'), mode, host: p.id, members: [], created: this.now(), ...(m.temp === true ? { temp: true } : {}) };
        this.metaDirty = true;
        return this.enter(c, code);
      }
      case 'deleteRoom': {
        // Only the host, and only with the room code typed back as confirmation (the UI asks twice).
        const code = String(m.code ?? '').toUpperCase().trim();
        const room = this.rooms[code];
        if (!room) return this.send(c, { t: 'error', k: 'no_room' });
        if (room.host !== p.id) return this.send(c, { t: 'error', k: 'host_only' });
        if (String(m.confirm ?? '').toUpperCase().trim() !== code) return this.send(c, { t: 'error', k: 'confirm_needed' });
        await this.dropRoom(code);
        this.metaDirty = true;
        await this.save();
        return this.send(c, { t: 'roomDeleted', code });
      }
      case 'joinRoom':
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
      case 'ping':
        return this.send(c, { t: 'pong', at: this.now() });
    }
  }

  /** Drive the simulation and the outgoing streams. Call every ~20–50 ms. */
  async pump() {
    const t = this.now();
    const dt = this.lastPump ? (t - this.lastPump) / 1000 : 0;
    this.lastPump = t;
    const doFrame = t - this.lastFrame >= FRAME_MS;
    const doPose = t - this.lastPose >= POSE_MS;
    if (doFrame) this.lastFrame = t;
    if (doPose) this.lastPose = t;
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
    }
    if (t - this.lastSave >= SAVE_EVERY_MS) await this.save();
  }

  async save() {
    this.lastSave = this.now();
    if (this.metaDirty) {
      this.metaDirty = false;
      await this.store.put('meta', JSON.stringify({ players: this.players, rooms: this.rooms }));
    }
    for (const code of [...this.dirty]) {
      this.dirty.delete(code);
      const sim = this.sims.get(code);
      if (sim) await this.store.put('sim:' + code, sim.save());
    }
  }

  stats() {
    return { conns: this.conns.size, rooms: Object.keys(this.rooms).length, sims: this.sims.size, players: Object.keys(this.players).length };
  }
}

export type { Json };
