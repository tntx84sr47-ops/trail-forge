import { describe, it, expect } from 'vitest';
import { TfClient, type SocketLike } from '../client/src/net/tf-client.ts';

class FakeSocket implements SocketLike {
  readyState = 0;
  sent: Record<string, unknown>[] = [];
  onopen: SocketLike['onopen'] = null;
  onclose: SocketLike['onclose'] = null;
  onmessage: SocketLike['onmessage'] = null;
  onerror: SocketLike['onerror'] = null;
  send(d: string) { this.sent.push(JSON.parse(d)); }
  close() { this.readyState = 3; }
  open() { this.readyState = 1; this.onopen?.({}); }
  recv(m: unknown) { this.onmessage?.({ data: JSON.stringify(m) }); }
}
function create(opts: Parameters<TfClient['createRoom']>[1]) {
  const socks: FakeSocket[] = [];
  const store = new Map<string, string>();
  const c = new TfClient({
    url: 'ws://x/tf-ws',
    identity: () => ({ name: 'Papa', profile: 'adult', char: 'hero', app: '1000000000000000', guest: false }),
    socketFactory: () => { const s = new FakeSocket(); socks.push(s); return s; },
    storage: { getItem: (k) => store.get(k) ?? null, setItem: (k, v) => void store.set(k, v), removeItem: (k) => void store.delete(k) },
    setTimer: () => 0,
    clearTimer: () => {},
  });
  c.createRoom('family', opts);
  const s = socks[0]!;
  s.open();
  s.recv({ t: 'welcome', token: 'tok', playerId: 'me', protocol: 2 });
  return s.sent.find((m) => m.t === 'createRoom')!;
}

describe('G35 create room asks for world v2 only when chosen (T-36 W7 client hook)', () => {
  it('default message has no worldV field (old servers and v1 unchanged)', () => {
    expect(create({ name: 'Camp', map: 'moontrail' })).toEqual({ t: 'createRoom', mode: 'family', name: 'Camp', map: 'moontrail' });
  });
  it('worldV: 2 is sent', () => {
    expect(create({ name: 'Camp', map: 'moontrail', worldV: 2 })).toMatchObject({ t: 'createRoom', worldV: 2 });
  });
  it('worldV: 1 is not sent (v1 is the default)', () => {
    expect(create({ name: 'Camp', worldV: 1 })).not.toHaveProperty('worldV');
  });
});
