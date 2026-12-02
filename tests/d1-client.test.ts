import { describe, it, expect } from 'vitest';
import { TfClient, serverUrl, toSocketUrl, roomLink, roomFromSearch, type SocketLike } from '../client/src/net/tf-client.ts';

class Sock implements SocketLike {
  readyState = 0;
  sent: Record<string, unknown>[] = [];
  onopen: SocketLike['onopen'] = null;
  onclose: SocketLike['onclose'] = null;
  onmessage: SocketLike['onmessage'] = null;
  onerror: SocketLike['onerror'] = null;
  send(d: string) { this.sent.push(JSON.parse(d)); }
  close() { this.readyState = 3; }
  open() { this.readyState = 1; this.onopen?.({}); }
  drop() { this.readyState = 3; this.onclose?.({}); }
  recv(m: unknown) { this.onmessage?.({ data: JSON.stringify(m) }); }
}

function rig() {
  const socks: Sock[] = [];
  const timers: { fn: () => void; ms: number }[] = [];
  const store = new Map<string, string>();
  const c = new TfClient({
    url: 'ws://x/tf-ws',
    identity: () => ({ name: 'Papa', profile: 'adult', char: 'hero' }),
    socketFactory: () => { const s = new Sock(); socks.push(s); return s; },
    storage: { getItem: (k) => store.get(k) ?? null, setItem: (k, v) => void store.set(k, v), removeItem: (k) => void store.delete(k) },
    setTimer: (fn, ms) => { const t = { fn, ms }; timers.push(t); return t; },
    clearTimer: (h) => { const i = timers.indexOf(h as (typeof timers)[number]); if (i >= 0) timers.splice(i, 1); },
  });
  return { c, socks, timers, store };
}

describe('D1 client: live server address, invite links, unreachable server', () => {
  it('the built-in server (VITE_TF_SERVER) is used unless ?server= overrides it', () => {
    const loc = { protocol: 'https:', host: 'me.github.io', search: '' };
    expect(toSocketUrl('https://trail-forge-server.fam.workers.dev')).toBe('wss://trail-forge-server.fam.workers.dev/tf-ws');
    expect(toSocketUrl('https://x.workers.dev/')).toBe('wss://x.workers.dev/tf-ws');
    expect(toSocketUrl('ws://127.0.0.1:8787/tf-ws')).toBe('ws://127.0.0.1:8787/tf-ws');
    expect(toSocketUrl('')).toBe('');
    expect(serverUrl(loc, 'https://x.workers.dev')).toBe('wss://x.workers.dev/tf-ws');
    expect(serverUrl({ ...loc, search: '?server=ws://127.0.0.1:8787/tf-ws' }, 'https://x.workers.dev')).toBe('ws://127.0.0.1:8787/tf-ws');
    expect(serverUrl(loc, '')).toBe('wss://me.github.io/tf-ws');
  });

  it('invite link carries ?room=CODE and parses back; junk is ignored', () => {
    const loc = { origin: 'https://me.github.io', pathname: '/trail-forge/game/', search: '?gpu=1' };
    const link = roomLink(loc, 'K7M2QX');
    expect(link).toBe('https://me.github.io/trail-forge/game/?room=K7M2QX');
    expect(roomLink({ ...loc, search: '?server=ws://h/tf-ws' }, 'K7M2QX')).toContain('server=ws');
    expect(roomFromSearch('?room=k7m2qx')).toBe('K7M2QX');
    expect(roomFromSearch('?room=K7M2')).toBeNull();
    expect(roomFromSearch('?room=ILO000')).toBeNull();
    expect(roomFromSearch('')).toBeNull();
  });

  it('a first create/join against an unreachable server gives up with a clear error and the player stays solo', () => {
    const { c, socks, timers } = rig();
    const errs: string[] = [];
    c.on((e) => e.k === 'error' && errs.push(e.code));
    c.joinRoom('K7M2QX');
    expect(c.joiningCode).toBe('K7M2QX');
    socks[0]!.drop();
    timers.shift()!.fn();
    socks[1]!.drop();
    expect(errs).toEqual(['unreachable']);
    expect(c.status).toBe('idle');
    expect(c.showOfflineBanner).toBe(false);
    expect(c.joiningCode).toBeNull();
    expect(timers.length).toBe(0);
  });

  it('after the first welcome a dropped link keeps reconnecting with the same token', () => {
    const { c, socks, timers, store } = rig();
    c.joinRoom('K7M2QX');
    socks[0]!.open();
    socks[0]!.recv({ t: 'welcome', token: 'secret', playerId: 'me', protocol: 2 });
    socks[0]!.drop();
    for (let i = 0; i < 6; i++) {
      timers.shift()!.fn();
      socks[socks.length - 1]!.drop();
    }
    expect(c.showOfflineBanner).toBe(true);
    timers.shift()!.fn();
    const last = socks[socks.length - 1]!;
    last.open();
    expect(last.sent[0]).toMatchObject({ t: 'hello', token: 'secret' });
    expect(store.get('tf_token')).toBe('secret');
  });
});

describe('D1 client: heartbeat', () => {
  it('re-dials a link that went silent, keeps a talking one', () => {
    let clock = 1000;
    const socks: Sock[] = [];
    const timers: unknown[] = [];
    const c = new TfClient({
      url: 'ws://x/tf-ws',
      identity: () => ({ name: 'Papa', profile: 'adult', char: 'hero' }),
      socketFactory: () => { const s = new Sock(); socks.push(s); return s; },
      now: () => clock,
      storage: { getItem: () => null, setItem: () => {}, removeItem: () => {} },
      setTimer: (fn, ms) => { const t = { fn, ms }; timers.push(t); return t; },
      clearTimer: () => {},
    });
    c.joinRoom('K7M2QX');
    socks[0]!.open();
    socks[0]!.recv({ t: 'welcome', token: 't', playerId: 'me', protocol: 2 });
    clock += 9000;
    c.heartbeat();
    expect(socks.length).toBe(1);
    expect(socks[0]!.sent.some((m) => m.t === 'ping')).toBe(true);
    socks[0]!.recv({ t: 'poses', list: [] });
    clock += 15_000;
    c.heartbeat();
    expect(socks.length).toBe(1);
    clock += 21_000;
    c.heartbeat();
    expect(socks.length).toBe(2);
  });
});
