import { describe, it, expect } from 'vitest';
import {
  TfClient,
  samplePoses,
  serverUrl,
  normalizeCode,
  RECONNECT_MS,
  type SocketLike,
  type NetPose,
} from '../client/src/net/tf-client.ts';
import { phraseKey, phraseFromKey } from '../shared/index.ts';

class FakeSocket implements SocketLike {
  readyState = 0;
  sent: Record<string, unknown>[] = [];
  onopen: SocketLike['onopen'] = null;
  onclose: SocketLike['onclose'] = null;
  onmessage: SocketLike['onmessage'] = null;
  onerror: SocketLike['onerror'] = null;
  send(d: string) {
    this.sent.push(JSON.parse(d));
  }
  close() {
    this.readyState = 3;
  }
  open() {
    this.readyState = 1;
    this.onopen?.({});
  }
  drop() {
    this.readyState = 3;
    this.onclose?.({});
  }
  recv(m: unknown) {
    this.onmessage?.({ data: JSON.stringify(m) });
  }
}

function rig() {
  const socks: FakeSocket[] = [];
  const timers: { fn: () => void; ms: number }[] = [];
  const store = new Map<string, string>();
  let clock = 1000;
  const c = new TfClient({
    url: 'ws://x/tf-ws',
    identity: () => ({ name: 'Papa', profile: 'adult', char: 'hero' }),
    socketFactory: () => {
      const s = new FakeSocket();
      socks.push(s);
      return s;
    },
    now: () => clock,
    storage: { getItem: (k) => store.get(k) ?? null, setItem: (k, v) => void store.set(k, v), removeItem: (k) => void store.delete(k) },
    setTimer: (fn, ms) => {
      const t = { fn, ms };
      timers.push(t);
      return t;
    },
    clearTimer: (h) => {
      const i = timers.indexOf(h as (typeof timers)[number]);
      if (i >= 0) timers.splice(i, 1);
    },
  });
  c.version = 1;
  return { c, socks, timers, store, tick: (ms: number) => (clock += ms) };
}

const welcome = { t: 'welcome', token: 'tok', playerId: 'me', protocol: 1 };
const room = (members: unknown[] = []) => ({
  t: 'room',
  room: { code: 'ABCDEF', name: 'Family', mode: 'family', host: 'me', companions: { jacqueline: { controller: 'ai', playerId: null, firstLoginAt: null } }, members },
});

describe('M1 tf-client', () => {
  it('server url: ?server= wins, else same host /tf-ws', () => {
    expect(serverUrl({ protocol: 'http:', host: 'h:1', search: '' })).toBe('ws://h:1/tf-ws');
    expect(serverUrl({ protocol: 'https:', host: 'h', search: '' })).toBe('wss://h/tf-ws');
    expect(serverUrl({ protocol: 'https:', host: 'h', search: '?server=wss://x.y/tf-ws' })).toBe('wss://x.y/tf-ws');
    expect(normalizeCode(' ab-c d e f g')).toBe('ABCDEF');
  });

  it('hello carries profile, char and the stored token; welcome stores a new token and sends the room request', () => {
    const { c, socks, store } = rig();
    store.set('tf_token', 'old');
    c.createRoom('family');
    expect(c.status).toBe('connecting');
    socks[0]!.open();
    expect(socks[0]!.sent[0]).toMatchObject({ t: 'hello', v: 1, name: 'Papa', profile: 'adult', char: 'hero', token: 'old' });
    socks[0]!.recv(welcome);
    expect(store.get('tf_token')).toBe('tok');
    expect(c.status).toBe('online');
    expect(socks[0]!.sent[1]).toMatchObject({ t: 'createRoom', mode: 'family' });
    socks[0]!.recv(room());
    expect(c.room?.code).toBe('ABCDEF');
    expect(store.get('tf_room')).toBe('ABCDEF');
  });

  it('banner only after the player asked for multiplayer; reconnect waits 1-2-5-10-10 s', () => {
    const { c, socks, timers } = rig();
    expect(c.showOfflineBanner).toBe(false);
    c.joinRoom('abcdef');
    socks[0]!.open();
    socks[0]!.recv(welcome);
    expect(c.showOfflineBanner).toBe(false);
    const waits: number[] = [];
    socks[0]!.drop();
    for (let i = 0; i < 5; i++) {
      expect(c.status).toBe('offline');
      expect(c.showOfflineBanner).toBe(true);
      const t = timers.shift()!;
      waits.push(t.ms);
      t.fn();
      socks[socks.length - 1]!.drop();
    }
    expect(waits).toEqual([...RECONNECT_MS, 10000]);
  });

  it('wake() (visibilitychange) reconnects at once with a fresh backoff', () => {
    const { c, socks, timers } = rig();
    c.createRoom('family');
    socks[0]!.open();
    socks[0]!.recv(welcome);
    socks[0]!.drop();
    expect(timers.length).toBe(1);
    const n = socks.length;
    c.wake();
    expect(socks.length).toBe(n + 1);
    expect(timers.length).toBe(0);
  });

  it('wake() on a silently dead socket: ping, and reconnect if no pong', () => {
    const { c, socks, timers } = rig();
    c.createRoom('family');
    socks[0]!.open();
    socks[0]!.recv(welcome);
    c.wake();
    expect(socks[0]!.sent.at(-1)).toMatchObject({ t: 'ping' });
    const n = socks.length;
    timers.at(-1)!.fn();
    expect(socks.length).toBe(n + 1);
  });

  it('resume() reconnects only when a room and token were saved', () => {
    const a = rig();
    a.c.resume();
    expect(a.socks.length).toBe(0);
    const b = rig();
    b.store.set('tf_room', 'ABCDEF');
    b.store.set('tf_token', 't');
    b.c.resume();
    expect(b.socks.length).toBe(1);
  });

  it('poses: ignores own id, buffers others at 100 ms interpolation delay, offline member keeps last pose', () => {
    const { c, socks, tick } = rig();
    c.joinRoom('ABCDEF');
    socks[0]!.open();
    socks[0]!.recv(welcome);
    const p = (x: number): NetPose => ({ x, y: 0, z: 0, yaw: 0, anim: 'walk', mounted: false });
    socks[0]!.recv(room([{ id: 'me', name: 'Papa', profile: 'adult', char: 'hero', online: true, pose: null }, { id: 'kid', name: 'Jac', profile: 'child', char: 'jacqueline', online: true, pose: null }]));
    socks[0]!.recv({ t: 'poses', list: [{ i: 'me', ...p(99) }, { i: 'kid', ...p(0) }] });
    tick(100);
    socks[0]!.recv({ t: 'poses', list: [{ i: 'kid', ...p(10) }] });
    expect(c.buffers.has('me')).toBe(false);
    expect(c.poseOf('kid', 1000 + 150)!.x).toBeCloseTo(5, 5);
    socks[0]!.recv({ t: 'presence', id: 'kid', online: false, pose: p(10) });
    expect(c.member('kid')!.online).toBe(false);
    expect(c.poseOf('kid')!.x).toBe(10);
  });

  it('samplePoses interpolates yaw over the short way and holds at the ends', () => {
    const mk = (t: number, yaw: number): { t: number; p: NetPose } => ({ t, p: { x: 0, y: 0, z: 0, yaw, anim: 'idle', mounted: false } });
    const buf = [mk(0, 3.0), mk(100, -3.0)];
    const mid = samplePoses(buf, 50)!.yaw;
    expect(Math.abs(Math.abs(mid) - Math.PI)).toBeLessThan(0.2);
    expect(samplePoses(buf, 500)!.yaw).toBe(-3.0);
    expect(samplePoses([], 5)).toBeNull();
  });

  it('pose is rate limited to 10 Hz and only sent inside a room', () => {
    const { c, socks, tick } = rig();
    c.joinRoom('ABCDEF');
    socks[0]!.open();
    socks[0]!.recv(welcome);
    const p: NetPose = { x: 1, y: 0, z: 2, yaw: 0, anim: 'idle', mounted: false };
    c.sendPose(p);
    expect(socks[0]!.sent.filter((m) => m.t === 'pose').length).toBe(0);
    socks[0]!.recv(room());
    for (let i = 0; i < 30; i++) {
      c.sendPose(p);
      tick(16);
    }
    const n = socks[0]!.sent.filter((m) => m.t === 'pose').length;
    expect(n).toBeGreaterThanOrEqual(4);
    expect(n).toBeLessThanOrEqual(6);
  });

  it('claimed companion event updates the room', () => {
    const { c, socks } = rig();
    c.joinRoom('ABCDEF');
    socks[0]!.open();
    socks[0]!.recv(welcome);
    socks[0]!.recv(room());
    socks[0]!.recv({ t: 'companionClaimed', id: 'jacqueline', playerId: 'kid' });
    expect(c.room!.companions.jacqueline.controller).toBe('player');
  });

  it('phrase keys map to the catalog in either language', () => {
    expect(phraseKey('Привет!', 'ru')).toBe('ph0');
    expect(phraseFromKey('ph0', 'en')).toBe('Hi!');
    expect(phraseFromKey('em1', 'ru')).toBe('👍');
    expect(phraseFromKey('ph99', 'ru')).toBeNull();
    expect(phraseKey('свободный текст', 'ru')).toBeNull();
  });
});
