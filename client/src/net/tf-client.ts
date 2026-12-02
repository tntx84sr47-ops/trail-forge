/** Trail Frontier multiplayer client (protocol v1, docs/MULTIPLAYER.md). No DOM/THREE: testable with a fake socket. */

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
  char: 'hero' | 'jacqueline' | 'adam';
  online: boolean;
  lastSeen?: number;
  pose: NetPose | null;
}

export interface NetRoom {
  code: string;
  name: string;
  mode: 'family' | 'hardcore';
  host: string;
  companions: { jacqueline: { controller: 'ai' | 'player'; playerId: string | null; firstLoginAt: number | null } };
  members: NetMember[];
}

export type NetStatus = 'idle' | 'connecting' | 'online' | 'offline';

export type NetEvent =
  | { k: 'status'; status: NetStatus }
  | { k: 'room'; room: NetRoom | null }
  | { k: 'said'; id: string; key: string }
  | { k: 'claimed'; playerId: string }
  | { k: 'error'; code: string };

export interface PoseSample {
  t: number;
  p: NetPose;
}

export const RECONNECT_MS = [1000, 2000, 5000, 10000];
export const INTERP_DELAY_MS = 100;
export const POSE_INTERVAL_MS = 100;
export const ROOM_CODE_RE = /^[A-HJ-NP-Z2-9]{6}$/;

export function normalizeCode(raw: string): string {
  return raw.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 6);
}

export function serverUrl(loc: { protocol: string; host: string; search: string }): string {
  const q = new URLSearchParams(loc.search).get('server');
  if (q) return q;
  return `${loc.protocol === 'https:' ? 'wss' : 'ws'}://${loc.host}/tf-ws`;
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
  identity: () => { name: string; profile: 'adult' | 'child'; char: 'hero' | 'jacqueline' };
  socketFactory?: (url: string) => SocketLike;
  now?: () => number;
  storage?: Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>;
  setTimer?: (fn: () => void, ms: number) => unknown;
  clearTimer?: (h: unknown) => void;
}

type Pending = { t: 'createRoom'; mode: 'family' | 'hardcore' } | { t: 'joinRoom'; code: string } | null;

export class TfClient {
  status: NetStatus = 'idle';
  room: NetRoom | null = null;
  playerId: string | null = null;
  lastError: string | null = null;
  readonly buffers = new Map<string, PoseSample[]>();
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

  get inRoom(): boolean {
    return !!this.room;
  }

  /** Banner is shown only after the player asked to play together and the link is down. */
  get showOfflineBanner(): boolean {
    return this.wantOnline && this.status !== 'online';
  }

  createRoom(mode: 'family' | 'hardcore'): void {
    this.lastError = null;
    this.pending = { t: 'createRoom', mode };
    this.wantOnline = true;
    this.ensure();
  }

  joinRoom(code: string): void {
    this.lastError = null;
    this.pending = { t: 'joinRoom', code: normalizeCode(code) };
    this.wantOnline = true;
    this.ensure();
  }

  leaveRoom(): void {
    this.rawSend({ t: 'leaveRoom' });
    this.wantOnline = false;
    this.pending = null;
    this.room = null;
    this.buffers.clear();
    this.o.storage.removeItem('tf_room');
    this.emit({ k: 'room', room: null });
    this.close();
    this.setStatus('idle');
  }

  sendPose(p: NetPose): void {
    if (this.status !== 'online' || !this.room) return;
    const t = this.o.now();
    if (t - this.lastPoseAt < POSE_INTERVAL_MS) return;
    this.lastPoseAt = t;
    this.rawSend({ t: 'pose', ...p });
    this.onSend?.(p);
  }

  say(key: string): void {
    this.rawSend({ t: 'say', key });
  }

  claimJacqueline(): void {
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
    this.pending = null;
    if (p.t === 'createRoom') this.rawSend({ t: 'createRoom', mode: p.mode, name: this.o.identity().name });
    else this.rawSend({ t: 'joinRoom', code: p.code });
  }

  private rawSend(m: Record<string, unknown>): void {
    if (this.sock && this.sock.readyState === 1) this.sock.send(JSON.stringify(m));
  }

  private close(): void {
    if (this.timer) this.o.clearTimer(this.timer);
    this.timer = null;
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
    s.onopen = () => {
      const id = this.o.identity();
      this.rawSend({
        t: 'hello',
        v: 1,
        name: id.name,
        profile: id.profile,
        char: id.char,
        token: this.o.storage.getItem('tf_token') || undefined,
      });
    };
    s.onmessage = (ev) => this.onMessage(String(ev.data));
    s.onclose = () => {
      if (this.sock !== s) return;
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
    const ms = RECONNECT_MS[Math.min(this.attempt, RECONNECT_MS.length - 1)]!;
    this.attempt++;
    this.setStatus('offline');
    this.timer = this.o.setTimer(() => {
      this.timer = null;
      this.connect();
    }, ms);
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

  private onMessage(raw: string): void {
    let m: Record<string, unknown>;
    try {
      m = JSON.parse(raw);
    } catch {
      return;
    }
    switch (m.t) {
      case 'welcome':
        this.playerId = String(m.playerId);
        this.o.storage.setItem('tf_token', String(m.token));
        this.attempt = 0;
        this.setStatus('online');
        this.flushPending();
        break;
      case 'room': {
        const room = m.room as NetRoom;
        const first = !this.room || this.room.code !== room.code;
        this.room = room;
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
        this.lastError = String(m.k);
        if (m.k === 'no_room') {
          this.o.storage.removeItem('tf_room');
        }
        this.emit({ k: 'error', code: String(m.k) });
        break;
      case 'pong':
        if (this.pingTimer) this.o.clearTimer(this.pingTimer);
        this.pingTimer = null;
        break;
    }
  }
}
