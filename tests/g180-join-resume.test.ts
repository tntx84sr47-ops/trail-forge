import { describe, it, expect } from 'vitest';
import { TfClient, type SocketLike } from '../client/src/net/tf-client.ts';

class Sock implements SocketLike {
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

function rig(seed?: Record<string, string>) {
  const socks: Sock[] = [];
  const timers: { fn: () => void; ms: number }[] = [];
  const store = new Map<string, string>(Object.entries(seed ?? {}));
  const c = new TfClient({
    url: 'ws://x/tf-ws',
    identity: () => ({ name: 'Papa', profile: 'adult', char: 'hero' }),
    socketFactory: () => {
      const s = new Sock();
      socks.push(s);
      return s;
    },
    storage: {
      getItem: (k) => store.get(k) ?? null,
      setItem: (k, v) => void store.set(k, v),
      removeItem: (k) => void store.delete(k),
    },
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
  return { c, socks, timers, store };
}

describe('G180 join pending + stale resume', () => {
  it('keeps join pending until room; reconnect re-sends joinRoom', () => {
    const { c, socks, timers } = rig();
    c.joinRoom('AB2CD3');
    socks[0]!.open();
    socks[0]!.recv({ t: 'welcome', token: 'tok', playerId: 'me', protocol: 2 });
    expect(socks[0]!.sent.some((m) => m.t === 'joinRoom' && m.code === 'AB2CD3')).toBe(true);
    expect(c.joiningCode).toBe('AB2CD3');
    socks[0]!.drop();
    timers.shift()!.fn();
    const s2 = socks[1]!;
    s2.open();
    s2.recv({ t: 'welcome', token: 'tok', playerId: 'me', protocol: 2 });
    expect(s2.sent.filter((m) => m.t === 'joinRoom').length).toBeGreaterThanOrEqual(1);
    expect(c.joiningCode).toBe('AB2CD3');
    s2.recv({
      t: 'room',
      room: {
        code: 'AB2CD3',
        name: 'F',
        mode: 'family',
        host: 'me',
        members: [],
        map: 'moontrail',
        companions: { jacqueline: { controller: 'ai', playerId: null, firstLoginAt: null } },
      },
    });
    expect(c.joiningCode).toBeNull();
    expect(c.room?.code).toBe('AB2CD3');
  });

  it('resume with tf_room but no auto-enter re-joins; no_room clears storage', () => {
    const { c, socks, store } = rig({ tf_token: 'old', tf_room: 'AB2CD3' });
    c.resume();
    socks[0]!.open();
    socks[0]!.recv({ t: 'welcome', token: 'old', playerId: 'me', protocol: 2 });
    expect(socks[0]!.sent.some((m) => m.t === 'joinRoom' && m.code === 'AB2CD3')).toBe(true);
    socks[0]!.recv({ t: 'error', k: 'no_room' });
    expect(store.get('tf_room')).toBeUndefined();
    expect(c.joiningCode).toBeNull();
    expect(c.lastError).toBe('no_room');
  });
});
