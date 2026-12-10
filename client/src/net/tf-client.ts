/** Trail Frontier multiplayer client (protocol v2 with v1 fallback, docs/MULTIPLAYER.md). No DOM/THREE: testable with a fake socket. */
import { applyWireInPlace, type Any, type WireFrame } from './replica';
import { deviceTier } from '../combat/device-tier'; // ==== COMBAT ==== C-A2
import { applyHosted } from '../hosted-worlds'; // ==== LIVEOPS ==== S-017ac69
import { DesyncWatch, type ProbeMsg } from './desync'; // ==== LIVEOPS ==== S-2388d1c

export interface NetPose {
  x: number;
  y: number;
  z: number;
  yaw: number;
  anim: string;
  mounted: boolean;
}

export interface NetMember {
  id: string;
  name: string;
  profile: 'adult' | 'child';
  /** G5: toddler / child / guest label for the safe badge (absent = adult). */
  kind?: 'toddler' | 'child' | 'guest';
  char: 'hero' | 'jacqueline' | 'adam';
  /** Appearance wire code (shared/appearance.ts). */
  app?: string;
  guest?: boolean;
  online: boolean;
  lastSeen?: number;
  pose: NetPose | null;
}

export interface NetRoom {
  code: string;
  name: string;
  mode: 'family' | 'hardcore';
  host: string;
  map?: 'moontrail' | 'florida';
  /** World version of the room (absent = v1). */
  worldV?: 1 | 2;
  seed?: number;
  hasPin?: boolean;
  /** Word filter on (default). */
  filter?: boolean;
  /** Stored world could not be loaded — kept verbatim; room runs a fresh copy (COMBAT / G144). */
  loadFailed?: boolean;
  companions: { jacqueline: { controller: 'ai' | 'player'; playerId: string | null; firstLoginAt: number | null } };
  members: NetMember[];
}

export interface ChatLine {
  n: number;
  at: number;
  ch: 'all' | 'family' | 'whisper';
  from: string;
  to?: string;
  text: string;
  masked?: boolean;
}
export interface ChatReportRow {
  at: number;
  by: string;
  about: string;
  note: string;
  evidence: string[];
}

export type NetStatus = 'idle' | 'connecting' | 'online' | 'offline';

export type NetEvent =
  | { k: 'status'; status: NetStatus }
  | { k: 'room'; room: NetRoom | null }
  | { k: 'said'; id: string; key: string }
  | { k: 'claimed'; playerId: string }
  | { k: 'chat'; line: ChatLine }
  | { k: 'chatHistory' }
  | { k: 'kicked'; code: string }
  | { k: 'deleted'; code: string }
  | { k: 'orphans'; list: { code: string; name: string; created: number }[] } // ==== LEAD ==== S-0519d4d
  | { k: 'orphansCleaned'; removed: string[] }
  | { k: 'restored'; code: string } // ==== LEAD ==== SAVE-SAFE-1
  | { k: 'worldCopies'; copies: { slot: number; from: string; to: string; at: number }[] } // ==== LEAD ==== SAVE-SAFE-1
  | { k: 'reported'; id: string }
  | { k: 'reports'; list: ChatReportRow[] }
  | { k: 'snap'; tick: number }
  | { k: 'frame'; frame: WireFrame }
  | { k: 'events'; list: Any[] }
  | { k: 'reject'; seq: number | null; reason: string }
  | { k: 'notice'; code: string; name: string; item?: string } // ==== LIVEOPS ==== S-279a028 hub notice to the room's adults; S-679472b item
  | { k: 'serverGap'; ms: number } // ==== LIVEOPS ==== S-c9aa539 hub step gap from the pong
  | { k: 'error'; code: string };

export interface PoseSample {
  t: number;
  p: NetPose;
}

export const RECONNECT_MS = [1000, 2000, 5000, 10000];
/** A socket that has not opened by then counts as unreachable. */
export const CONNECT_TIMEOUT_MS = 8000;
/** A first connection (create/join) that fails this many times gives up and the player stays solo. */
export const GIVE_UP_AFTER = 2;
/** An online link that receives nothing for this long is considered dead (the server streams poses ~10 Hz). */
export const SILENT_MS = 20_000;
export const INTERP_DELAY_MS = 100;
export const POSE_INTERVAL_MS = 100;
export const ROOM_CODE_RE = /^[A-HJ-NP-Z2-9]{6}$/;

export function normalizeCode(raw: string): string {
  return raw.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 6);
}

/** Build-time server (VITE_TF_SERVER, e.g. https://x.workers.dev) → ws(s) URL of the game socket. */
export function toSocketUrl(base: string): string {
  let u = base.trim();
  if (!u) return '';
  u = u.replace(/^http/i, 'ws');
  if (!/^wss?:\/\//i.test(u)) u = 'wss://' + u;
  u = u.replace(/\/+$/, '');
  return /\/tf-ws$/.test(u) ? u : u + '/tf-ws';
}

/** Where the socket goes: ?server= override, else the server built into this release, else the page's own host. */
export function serverUrl(loc: { protocol: string; host: string; search: string }, built = ''): string {
  const q = new URLSearchParams(loc.search).get('server');
  if (q) return q;
  if (built.trim()) return toSocketUrl(built);
  return `${loc.protocol === 'https:' ? 'wss' : 'ws'}://${loc.host}/tf-ws`;
}

/** Invite link: the same page with ?room=CODE (keeps a ?server= override so test servers still work). */
export function roomLink(loc: { origin: string; pathname: string; search: string }, code: string): string {
  const keep = new URLSearchParams(loc.search).get('server');
  const q = new URLSearchParams({ room: code });
  if (keep) q.set('server', keep);
  return `${loc.origin}${loc.pathname}?${q.toString()}`;
}

/** ?room=CODE from the page address: a valid code or null. */
export function roomFromSearch(search: string): string | null {
  const raw = new URLSearchParams(search).get('room');
  if (!raw) return null;
  const c = normalizeCode(raw);
  return ROOM_CODE_RE.test(c) ? c : null;
}

const lerp = (a: number, b: number, k: number) => a + (b - a) * k;
function lerpAngle(a: number, b: number, k: number): number {
  let d = (b - a) % (Math.PI * 2);
  if (d > Math.PI) d -= Math.PI * 2;
  if (d < -Math.PI) d += Math.PI * 2;
  return a + d * k;
}

/** Pose at `renderT` from timestamped samples; holds the last pose when the buffer runs dry. */
export function samplePoses(buf: PoseSample[], renderT: number): NetPose | null {
  if (!buf.length) return null;
  if (renderT <= buf[0]!.t) return buf[0]!.p;
  for (let i = 1; i < buf.length; i++) {
    const a = buf[i - 1]!;
    const b = buf[i]!;
    if (renderT <= b.t) {
      const k = (renderT - a.t) / Math.max(1, b.t - a.t);
      return {
        x: lerp(a.p.x, b.p.x, k),
        y: lerp(a.p.y, b.p.y, k),
        z: lerp(a.p.z, b.p.z, k),
        yaw: lerpAngle(a.p.yaw, b.p.yaw, k),
        anim: b.p.anim,
        mounted: b.p.mounted,
      };
    }
  }
  return buf[buf.length - 1]!.p;
}

export interface SocketLike {
  readyState: number;
  send(data: string): void;
  close(): void;
  onopen: ((ev: unknown) => void) | null;
  onclose: ((ev: unknown) => void) | null;
  onmessage: ((ev: { data: unknown }) => void) | null;
  onerror: ((ev: unknown) => void) | null;
}

export interface TfClientOpts {
  url: string;
  identity: () => { name: string; profile: 'adult' | 'child'; kind?: 'adult' | 'child' | 'toddler' | 'guest'; char: 'hero' | 'jacqueline'; app?: string; guest?: boolean };
  socketFactory?: (url: string) => SocketLike;
  now?: () => number;
  storage?: Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>;
  setTimer?: (fn: () => void, ms: number) => unknown;
  clearTimer?: (h: unknown) => void;
  /** ==== LIVEOPS ==== S-017ac69: false = a one-job connection (delete a world): the server must not put us into our last room. */
  resume?: boolean;
}

export interface CreateOpts {
  /** J1: false = the room starts without the AI companion (default in the start flow). */
  companion?: boolean;
  name?: string;
  map?: 'moontrail' | 'florida';
  /** 4-digit adult PIN; Hardcore requires one. */
  pin?: string;
  temp?: boolean;
  /** Ask for a world v2 room; the server may still answer v1. */
  worldV?: 1 | 2;
}
type Pending = { t: 'createRoom'; mode: 'family' | 'hardcore'; opts: CreateOpts } | { t: 'joinRoom'; code: string } | null;

export class TfClient {
  status: NetStatus = 'idle';
  room: NetRoom | null = null;
  playerId: string | null = null;
  lastError: string | null = null;
  readonly buffers = new Map<string, PoseSample[]>();
  /** Protocol in use: 2 = server runs the world (default), 1 = old pose-only server (negotiated from `error protocol`). */
  version = 2;
  /** v2: the server world as this client sees it (snap + frames applied in place). */
  base: Any = null;
  readonly desync = new DesyncWatch(); // ==== LIVEOPS ==== S-2388d1c K2 desync probe (dev: ?desync=1 + TF_PROBE hub)
  /** Chat lines of the room (history on entry + live), newest last. */
  chatLog: ChatLine[] = [];
  snapTick = 0;
  private seq = 0;
  /** Test/diagnostic hooks: wire latency = receive time at the peer minus send time. */
  onSend: ((p: NetPose) => void) | null = null;
  onPoseRecv: ((id: string, p: NetPose) => void) | null = null;
  private sock: SocketLike | null = null;
  private listeners: ((e: NetEvent) => void)[] = [];
  private wantOnline = false;
  private attempt = 0;
  private timer: unknown = null;
  private pending: Pending = null;
  private lastPoseAt = 0;
  private pingTimer: unknown = null;
  private connTimer: unknown = null;
  private lastRx = 0;
  private everWelcomed = false;
  private readonly o: Required<Omit<TfClientOpts, 'identity' | 'url'>> & Pick<TfClientOpts, 'identity' | 'url'>;

  constructor(opts: TfClientOpts) {
    const ls = typeof localStorage !== 'undefined' ? localStorage : undefined;
    this.o = {
      url: opts.url,
      identity: opts.identity,
      socketFactory: opts.socketFactory ?? ((u) => new WebSocket(u) as unknown as SocketLike),
      now: opts.now ?? (() => Date.now()),
      storage: opts.storage ?? ls ?? { getItem: () => null, setItem: () => {}, removeItem: () => {} },
      setTimer: opts.setTimer ?? ((fn, ms) => setTimeout(fn, ms)),
      clearTimer: opts.clearTimer ?? ((h) => clearTimeout(h as ReturnType<typeof setTimeout>)),
      resume: opts.resume ?? true, // ==== LIVEOPS ==== S-017ac69
    };
    if (typeof document !== 'undefined') {
      document.addEventListener('visibilitychange', () => {
        if (document.visibilityState === 'visible') this.wake();
      });
      window.addEventListener('online', () => this.wake());
    }
  }

  on(fn: (e: NetEvent) => void): void {
    this.listeners.push(fn);
  }

  private emit(e: NetEvent): void {
    for (const l of this.listeners) l(e);
  }

  private setStatus(s: NetStatus): void {
    if (this.status === s) return;
    this.status = s;
    this.emit({ k: 'status', status: s });
  }

  /** Reconnect automatically when a room was saved by a previous session. */
  resume(): void {
    const code = this.o.storage.getItem('tf_room');
    if (code && this.o.storage.getItem('tf_token')) {
      this.wantOnline = true;
      this.connect();
    }
  }

  /** Room code the player asked to enter and the server has not confirmed yet. */
  get joiningCode(): string | null {
    return this.pending?.t === 'joinRoom' ? this.pending.code : null;
  }

  get inRoom(): boolean {
    return !!this.room;
  }

  /** Banner is shown only after the player asked to play together and the link is down. */
  get showOfflineBanner(): boolean {
    return this.wantOnline && this.status !== 'online';
  }

  createRoom(mode: 'family' | 'hardcore', opts: CreateOpts = {}): void {
    this.lastError = null;
    this.rememberIdentity();
    this.pending = { t: 'createRoom', mode, opts };
    this.wantOnline = true;
    this.ensure();
  }

  joinRoom(code: string): void {
    this.lastError = null;
    const normalized = normalizeCode(code);
    // G176: refuse junk codes before dialing (empty / short / illegible)
    if (!ROOM_CODE_RE.test(normalized)) {
      this.lastError = 'bad_code';
      this.pending = null;
      this.emit({ k: 'error', code: 'bad_code' });
      return;
    }
    this.rememberIdentity();
    this.pending = { t: 'joinRoom', code: normalized };
    this.wantOnline = true;
    this.ensure();
  }

  /** The identity used to enter a room is kept so a reload into the online world logs in as the same character. */
  private rememberIdentity(): void {
    this.o.storage.setItem('tf_identity', JSON.stringify(this.o.identity()));
  }

  leaveRoom(): void {
    this.rawSend({ t: 'leaveRoom' });
    this.wantOnline = false;
    this.pending = null;
    this.room = null;
    this.base = null;
    this.buffers.clear();
    this.o.storage.removeItem('tf_room');
    this.emit({ k: 'room', room: null });
    this.close();
    this.setStatus('idle');
  }

  /** v2: one game command for the authoritative world. Returns false when not connected. */
  sendCmd(c: Record<string, unknown>, withSeq = false): boolean {
    if (this.version !== 2 || this.status !== 'online' || !this.room || !this.sock || this.sock.readyState !== 1) return false;
    this.rawSend(withSeq ? { t: 'cmd', c, seq: ++this.seq } : { t: 'cmd', c });
    return true;
  }

  /** v1 only; in v2 the server moves the body from move/look/jump commands. */
  sendPose(p: NetPose): void {
    if (this.version !== 1) return;
    if (this.status !== 'online' || !this.room) return;
    const t = this.o.now();
    if (t - this.lastPoseAt < POSE_INTERVAL_MS) return;
    this.lastPoseAt = t;
    this.rawSend({ t: 'pose', ...p });
    this.onSend?.(p);
  }

  /** Drop the connection but keep the saved room, so the next session can come back to it. */
  disconnect(): void {
    this.wantOnline = false;
    this.pending = null;
    this.close();
    this.setStatus('idle');
  }

  /** Free text chat. `ch` 'whisper' needs `to` (a member id). */
  sendChat(text: string, ch: 'all' | 'family' | 'whisper' = 'all', to?: string): void {
    this.rawSend({ t: 'chat', text, ch, ...(to ? { to } : {}) });
  }
  askBring(to: string, item: string): void { this.rawSend({ t: 'ask', to, item }); } // ==== LIVEOPS ==== S-679472b «ask to bring it» (hub-notice.ts)
  reportPlayer(id: string, note = ''): void {
    this.rawSend({ t: 'report', id, note });
  }
  // ==== LEAD ==== SAVE-SAFE-1 stage 2
  fetchWorldCopies(): void {
    this.rawSend({ t: 'worldCopies' });
  }
  restoreWorld(code: string, slot: number, pin?: string): void {
    this.lastError = null;
    this.rawSend({ t: 'restoreWorld', code, slot, confirm: code, ...(pin ? { pin } : {}) });
  }
  // ==== end LEAD ====
  fetchReports(): void {
    this.rawSend({ t: 'reports' });
  }
  kick(id: string): void {
    this.rawSend({ t: 'kick', id });
  }
  setPin(pin: string, old?: string): void {
    this.rawSend({ t: 'setPin', pin, ...(old ? { old } : {}) });
  }
  setFilter(on: boolean, pin?: string): void {
    this.rawSend({ t: 'setFilter', on, ...(pin ? { pin } : {}) });
  }
  setAppearance(app: string): void {
    this.rawSend({ t: 'setAppearance', app });
  }
  /** ==== LEAD ==== S-0519d4d: ask which of my worlds nobody ever played / built in (the server decides; nothing is removed). */
  scanOrphans(): void {
    this.rawSend({ t: 'orphanScan' });
  }
  /** Remove those worlds; the server re-checks each code and keeps anything that is not an orphan any more. */
  cleanOrphans(codes: string[], pin?: string): void {
    this.rawSend({ t: 'orphanClean', codes, ...(pin ? { pin } : {}) });
  }
  deleteWorld(code: string, pin?: string): void {
    this.lastError = null;
    this.rawSend({ t: 'deleteRoom', code, confirm: code, ...(pin ? { pin } : {}) });
  }

  say(key: string): void {
    this.rawSend({ t: 'say', key });
  }

  claimJacqueline(): void {
    this.lastError = null;
    this.rawSend({ t: 'claimCompanion', id: 'jacqueline' });
  }

  member(id: string): NetMember | undefined {
    return this.room?.members.find((m) => m.id === id);
  }

  /** Visual pose of a remote member: interpolated while online, last known place while asleep. */
  poseOf(id: string, at = this.o.now()): NetPose | null {
    const m = this.member(id);
    if (!m) return null;
    if (!m.online) return m.pose;
    return samplePoses(this.buffers.get(id) ?? [], at - INTERP_DELAY_MS) ?? m.pose;
  }

  private ensure(): void {
    if (this.sock && this.sock.readyState === 1 && this.status === 'online') this.flushPending();
    else if (!this.sock || this.sock.readyState > 1) this.connect();
  }

  private flushPending(): void {
    if (!this.pending) return;
    const p = this.pending;
    // G180: keep join pending until room/error so a drop before ack re-sends on reconnect.
    // createRoom clears immediately — re-flush would spawn a second orphan world.
    if (p.t === 'createRoom') {
      this.pending = null;
      this.rawSend({
        t: 'createRoom',
        mode: p.mode,
        name: p.opts.name ?? this.o.identity().name,
        map: p.opts.map,
        pin: p.opts.pin,
        ...(p.opts.temp ? { temp: true } : {}),
        ...(p.opts.worldV === 2 ? { worldV: 2 } : {}),
        ...(p.opts.companion === false ? { companion: false } : {}),
      });
    } else this.rawSend({ t: 'joinRoom', code: p.code });
  }

  private rawSend(m: Record<string, unknown>): void {
    if (this.sock && this.sock.readyState === 1) this.sock.send(JSON.stringify(m));
  }

  private close(): void {
    if (this.timer) this.o.clearTimer(this.timer);
    this.timer = null;
    if (this.connTimer) clearTimeout(this.connTimer as ReturnType<typeof setTimeout>);
    this.connTimer = null;
    if (this.pingTimer) this.o.clearTimer(this.pingTimer);
    this.pingTimer = null;
    const s = this.sock;
    this.sock = null;
    if (s) {
      s.onclose = null;
      s.onmessage = null;
      s.onerror = null;
      try {
        s.close();
      } catch {
        /* already closed */
      }
    }
  }

  connect(): void {
    this.close();
    this.setStatus('connecting');
    let s: SocketLike;
    try {
      s = this.o.socketFactory(this.o.url);
    } catch {
      this.scheduleReconnect();
      return;
    }
    this.sock = s;
    this.connTimer = setTimeout(() => {
      this.connTimer = null;
      if (this.sock !== s || s.readyState === 1) return;
      this.sock = null;
      s.onclose = s.onmessage = s.onerror = s.onopen = null;
      try {
        s.close();
      } catch {
        /* never opened */
      }
      this.scheduleReconnect();
    }, CONNECT_TIMEOUT_MS);
    s.onopen = () => {
      if (this.connTimer) clearTimeout(this.connTimer as ReturnType<typeof setTimeout>);
      this.connTimer = null;
      const id = this.o.identity();
      this.rawSend({
        t: 'hello',
        v: this.version,
        name: id.name,
        profile: id.profile,
        kind: id.kind,
        char: id.char,
        app: id.app,
        guest: id.guest === true ? true : undefined,
        tier: deviceTier(), // ==== COMBAT ==== C-A2 device tier (touch-only phone = lite: never PvP)
        token: this.o.storage.getItem('tf_token') || undefined,
        ...(this.pending || this.o.resume === false ? { resume: false } : {}), // ==== LIVEOPS ==== S-225f37e: creating/joining/deleting — the server must not drop us back into the last room first
      });
    };
    s.onmessage = (ev) => this.onMessage(String(ev.data));
    s.onclose = () => {
      if (this.sock !== s) return;
      if (this.connTimer) clearTimeout(this.connTimer as ReturnType<typeof setTimeout>);
      this.connTimer = null;
      this.sock = null;
      if (this.wantOnline) {
        this.setStatus('offline');
        this.scheduleReconnect();
      } else this.setStatus('idle');
    };
    s.onerror = () => {};
  }

  private scheduleReconnect(): void {
    if (!this.wantOnline || this.timer) return;
    if (this.pending && !this.everWelcomed && !this.room && this.attempt + 1 >= GIVE_UP_AFTER) {
      this.giveUp();
      return;
    }
    const ms = RECONNECT_MS[Math.min(this.attempt, RECONNECT_MS.length - 1)]!;
    this.attempt++;
    this.setStatus('offline');
    this.timer = this.o.setTimer(() => {
      this.timer = null;
      this.connect();
    }, ms);
  }

  /** The server cannot be reached for a brand-new create/join: drop the request and let the player go on alone. */
  private giveUp(): void {
    this.wantOnline = false;
    this.pending = null;
    this.attempt = 0;
    this.lastError = 'unreachable';
    this.close();
    this.setStatus('idle');
    this.emit({ k: 'error', code: 'unreachable' });
  }

  /** App returned from background: iOS drops sockets silently, so retry now / verify the live one. */
  wake(): void {
    if (!this.wantOnline) return;
    if (this.status !== 'online' || !this.sock || this.sock.readyState !== 1) {
      this.attempt = 0;
      this.connect();
      return;
    }
    this.rawSend({ t: 'ping' });
    if (this.pingTimer) this.o.clearTimer(this.pingTimer);
    this.pingTimer = this.o.setTimer(() => {
      this.pingTimer = null;
      this.attempt = 0;
      this.connect();
    }, 3000);
  }

  /** Call every ~10 s: a link that went silent without a close (tunnel, dead Wi-Fi) is detected and re-dialled. */
  heartbeat(): void {
    if (!this.wantOnline || this.status !== 'online' || !this.sock || this.sock.readyState !== 1) return;
    if (this.o.now() - this.lastRx > SILENT_MS) {
      this.attempt = 0;
      this.connect();
      return;
    }
    this.rawSend({ t: 'ping' });
  }

  /** The world is gone for this phone (deleted by its owner, or this player was removed): back to a clean state. */
  private dropRoom(code: string, why: 'kicked' | 'deleted' | 'restored'): void {
    if (this.room && this.room.code !== code) return;
    this.wantOnline = false;
    this.pending = null;
    this.room = null;
    this.base = null;
    this.chatLog = [];
    this.buffers.clear();
    this.o.storage.removeItem('tf_room');
    this.emit({ k: why, code });
    this.emit({ k: 'room', room: null });
    this.close();
    this.setStatus('idle');
  }

  private onMessage(raw: string): void {
    this.lastRx = this.o.now();
    let m: Record<string, unknown>;
    try {
      m = JSON.parse(raw);
    } catch {
      return;
    }
    switch (m.t) {
      case 'snap':
        this.base = m.state;
        this.snapTick = Number(m.tick) || 0;
        this.desync.snap(this.base, this.snapTick); // ==== LIVEOPS ==== S-2388d1c
        this.emit({ k: 'snap', tick: this.snapTick });
        break;
      case 'frame':
        if (this.base) {
          this.base = applyWireInPlace(this.base, m as unknown as WireFrame);
          this.desync.frame(m as unknown as WireFrame); // ==== LIVEOPS ==== S-2388d1c
          this.emit({ k: 'frame', frame: m as unknown as WireFrame });
        }
        break;
      case 'ev':
        this.emit({ k: 'events', list: m.list as Any[] });
        break;
      case 'reject':
        this.emit({ k: 'reject', seq: (m.seq as number | null) ?? null, reason: String(m.reason) });
        break;
      case 'welcome':
        this.playerId = String(m.playerId);
        this.o.storage.setItem('tf_token', String(m.token));
        applyHosted(this.o.storage, m.hosted); // ==== LIVEOPS ==== S-017ac69: a wiped / second phone gets its hosted worlds back in «My worlds»
        this.everWelcomed = true;
        this.attempt = 0;
        const busy = !!this.pending || this.o.resume === false; // ==== LIVEOPS ==== S-017ac69: a create (its pending clears at once) or a one-job connection must not also re-join the last room — the join_slow answer made the start screen create a 2nd, orphan world
        this.setStatus('online');
        this.flushPending();
        // G180: offline resume with stale tf_room — server cleared p.room (deleted/kicked);
        // welcome alone never emits no_room, so re-join (or get terminal error + clear).
        if (!busy && !this.pending && !this.room) { // ==== LIVEOPS ==== S-017ac69 (!busy)
          const stored = normalizeCode(this.o.storage.getItem('tf_room') ?? '');
          if (ROOM_CODE_RE.test(stored)) {
            this.pending = { t: 'joinRoom', code: stored };
            this.flushPending();
          }
        }
        break;
      case 'room': {
        const room = m.room as NetRoom;
        const first = !this.room || this.room.code !== room.code;
        this.room = room;
        this.pending = null;
        this.o.storage.setItem('tf_room', room.code);
        if (first) this.buffers.clear();
        this.emit({ k: 'room', room });
        break;
      }
      case 'presence': {
        const mem = this.member(String(m.id));
        if (m.left) {
          if (this.room) this.room.members = this.room.members.filter((x) => x.id !== m.id);
          this.buffers.delete(String(m.id));
        } else if (mem) {
          mem.online = !!m.online;
          if (m.pose) mem.pose = m.pose as NetPose;
          if (!m.online) this.buffers.delete(mem.id);
        }
        this.emit({ k: 'room', room: this.room });
        break;
      }
      case 'poses': {
        const t = this.o.now();
        for (const e of m.list as ({ i: string } & NetPose)[]) {
          if (e.i === this.playerId) continue;
          let b = this.buffers.get(e.i);
          if (!b) this.buffers.set(e.i, (b = []));
          b.push({ t, p: { x: e.x, y: e.y, z: e.z, yaw: e.yaw, anim: e.anim, mounted: e.mounted } });
          while (b.length > 12 || (b.length > 2 && b[0]!.t < t - 1500)) b.shift();
          const mem = this.member(e.i);
          if (mem) mem.pose = b[b.length - 1]!.p;
          this.onPoseRecv?.(e.i, b[b.length - 1]!.p);
        }
        break;
      }
      case 'chatHistory':
        this.chatLog = (m.list as ChatLine[]) ?? [];
        this.emit({ k: 'chatHistory' });
        break;
      case 'chat': {
        const line = m.msg as ChatLine;
        if (this.chatLog.some((x) => x.n === line.n)) break;
        this.chatLog.push(line);
        if (this.chatLog.length > 200) this.chatLog.shift();
        this.emit({ k: 'chat', line });
        break;
      }
      case 'reported':
        this.emit({ k: 'reported', id: String(m.id) });
        break;
      case 'reports':
        this.emit({ k: 'reports', list: m.list as ChatReportRow[] });
        break;
      case 'orphans': // ==== LEAD ==== S-0519d4d
        this.emit({ k: 'orphans', list: Array.isArray(m.list) ? (m.list as { code: string; name: string; created: number }[]) : [] });
        break;
      case 'orphansCleaned':
        this.emit({ k: 'orphansCleaned', removed: Array.isArray(m.removed) ? (m.removed as string[]).map(String) : [] });
        break;
      case 'kicked':
      case 'roomDeleted':
        this.dropRoom(String(m.code), m.t === 'kicked' ? 'kicked' : 'deleted');
        break;
      case 'worldRestored': // ==== LEAD ==== SAVE-SAFE-1: the world went back to a copy; everyone re-enters from the start screen
        this.dropRoom(String(m.code), 'restored');
        break;
      case 'worldCopies':
        this.emit({ k: 'worldCopies', copies: (m.copies as { slot: number; from: string; to: string; at: number }[]) ?? [] });
        break;
      case 'said':
        this.emit({ k: 'said', id: String(m.id), key: String(m.key) });
        break;
      case 'companionClaimed':
        if (this.room) {
          this.room.companions.jacqueline = { controller: 'player', playerId: String(m.playerId), firstLoginAt: this.o.now() };
        }
        this.emit({ k: 'claimed', playerId: String(m.playerId) });
        this.emit({ k: 'room', room: this.room });
        break;
      case 'error':
        if (m.k === 'protocol' && typeof m.need === 'number' && m.need !== this.version) {
          this.version = m.need;
          this.attempt = 0;
          this.connect();
          break;
        }
        this.lastError = String(m.k);
        // G176: clear join/create pending on any terminal join error (incl. join_failed)
        if (
          m.k === 'no_room' ||
          m.k === 'room_full' ||
          m.k === 'hardcore_adults_only' ||
          m.k === 'kicked' ||
          m.k === 'pin_needed' ||
          m.k === 'pin_format' ||
          m.k === 'join_failed' ||
          m.k === 'bad_code' ||
          m.k === 'join_slow'
        )
          this.pending = null;
        if (m.k === 'no_room') {
          this.o.storage.removeItem('tf_room');
        }
        this.emit({ k: 'error', code: String(m.k) });
        break;
      case 'probe': this.desync.probe(m as unknown as ProbeMsg, this.base); break; // ==== LIVEOPS ==== S-2388d1c
      case 'notice': this.emit({ k: 'notice', code: String(m.k), name: String(m.name ?? ''), ...(typeof m.item === 'string' ? { item: m.item } : {}) }); break; // ==== LIVEOPS ==== S-279a028, S-679472b
      case 'pong':
        if (typeof m.gap === 'number') this.emit({ k: 'serverGap', ms: m.gap }); // ==== LIVEOPS ==== S-c9aa539
        if (this.pingTimer) this.o.clearTimer(this.pingTimer);
        this.pingTimer = null;
        break;
    }
  }
}
