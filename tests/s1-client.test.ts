import { describe, it, expect } from 'vitest';
import { TfClient, type NetEvent, type SocketLike } from '../client/src/net/tf-client.ts';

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
function rig() {
  const socks: FakeSocket[] = [];
  const store = new Map<string, string>();
  const events: NetEvent[] = [];
  const c = new TfClient({
    url: 'ws://x/tf-ws',
    identity: () => ({ name: 'Papa', profile: 'adult', char: 'hero', app: '1000000000000000', guest: false }),
    socketFactory: () => { const s = new FakeSocket(); socks.push(s); return s; },
    storage: { getItem: (k) => store.get(k) ?? null, setItem: (k, v) => void store.set(k, v), removeItem: (k) => void store.delete(k) },
    setTimer: () => 0,
    clearTimer: () => {},
  });
  c.on((e) => events.push(e));
  return { c, socks, store, events };
}
const room = { code: 'ABCDEF', name: 'F', mode: 'family', host: 'me', map: 'florida', seed: 7, hasPin: true, filter: true, companions: { jacqueline: { controller: 'ai', playerId: null, firstLoginAt: null } }, members: [{ id: 'me', name: 'Papa', profile: 'adult', char: 'hero', online: true, pose: null }] };

async function inRoom() {
  const r = rig();
  r.c.createRoom('family', { name: 'Camp', map: 'florida', pin: '4821' });
  const s = r.socks[0]!;
  s.open();
  s.recv({ t: 'welcome', token: 'tok', playerId: 'me', protocol: 2 });
  s.recv({ t: 'room', room });
  return { ...r, s };
}

describe('S1 client net', () => {
  it('hello carries the look and guest flag; createRoom carries name, map, PIN', async () => {
    const { s } = await inRoom();
    expect(s.sent[0]).toMatchObject({ t: 'hello', app: '1000000000000000', name: 'Papa' });
    expect(s.sent[1]).toEqual({ t: 'createRoom', mode: 'family', name: 'Camp', map: 'florida', pin: '4821' });
  });

  it('chat: history, live lines, no duplicates; send helpers use the wire format', async () => {
    const { c, s, events } = await inRoom();
    s.recv({ t: 'chatHistory', list: [{ n: 1, at: 1, ch: 'all', from: 'me', text: 'old' }] });
    s.recv({ t: 'chat', msg: { n: 2, at: 2, ch: 'all', from: 'x', text: 'new' } });
    s.recv({ t: 'chat', msg: { n: 2, at: 2, ch: 'all', from: 'x', text: 'new' } });
    expect(c.chatLog.map((l) => l.text)).toEqual(['old', 'new']);
    expect(events.filter((e) => e.k === 'chat')).toHaveLength(1);
    c.sendChat('hi', 'whisper', 'x');
    c.reportPlayer('x', 'rude');
    c.kick('x');
    c.setFilter(false, '4821');
    c.setPin('1111', '4821');
    c.deleteWorld('ABCDEF', '4821');
    expect(s.sent.slice(2)).toEqual([
      { t: 'chat', text: 'hi', ch: 'whisper', to: 'x' },
      { t: 'report', id: 'x', note: 'rude' },
      { t: 'kick', id: 'x' },
      { t: 'setFilter', on: false, pin: '4821' },
      { t: 'setPin', pin: '1111', old: '4821' },
      { t: 'deleteRoom', code: 'ABCDEF', confirm: 'ABCDEF', pin: '4821' },
    ]);
  });

  it('roomDeleted and kicked send the phone back to a clean start: room forgotten, socket closed', async () => {
    for (const t of ['roomDeleted', 'kicked'] as const) {
      const { c, s, store, events } = await inRoom();
      expect(store.get('tf_room')).toBe('ABCDEF');
      s.recv({ t, code: 'ABCDEF' });
      expect(c.room).toBeNull();
      expect(store.get('tf_room')).toBeUndefined();
      expect(c.chatLog).toEqual([]);
      expect(events.some((e) => e.k === (t === 'kicked' ? 'kicked' : 'deleted'))).toBe(true);
      expect(events.at(-1)).toMatchObject({ k: 'status', status: 'idle' });
      expect(c.showOfflineBanner).toBe(false);
    }
  });

  it('a delete for another room does not touch this one; disconnect keeps the saved room for Continue', async () => {
    const { c, s, store } = await inRoom();
    s.recv({ t: 'roomDeleted', code: 'ZZZZZZ' });
    expect(c.room?.code).toBe('ABCDEF');
    c.disconnect();
    expect(store.get('tf_room')).toBe('ABCDEF');
    expect(c.status).toBe('idle');
  });
});
