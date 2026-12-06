import { describe, it, expect } from 'vitest';
import { Hub, JOIN_MIN_GAP_MS, type Store } from '../server/world/hub.ts';
import { cleanText, maskText } from '../server/world/chat.ts';
import { defaultAppearance, encodeAppearance, sanitizeAppearance } from '../shared/index.ts';

function memStore(): Store & { m: Map<string, string> } {
  const m = new Map<string, string>();
  return { m, get: async (k) => m.get(k), put: async (k, v) => void m.set(k, v), del: async (k) => void m.delete(k) };
}
let clock = 5_000_000;
const rnd = (() => { let s = 99; return (n: number) => Uint8Array.from({ length: n }, () => (s = (s * 1103515245 + 12345) & 0x7fffffff) >> 16 & 255); })();
const mkHub = async (store = memStore()) => {
  const hub = new Hub(store, { now: () => clock, random: rnd });
  await hub.init();
  return { hub, store };
};
type Msg = Record<string, any>;
function phone(hub: Hub) {
  const msgs: Msg[] = [];
  const h = hub.accept({ send: (d) => msgs.push(JSON.parse(d)), close: () => {} });
  const c = {
    msgs,
    send: (o: unknown) => h.message(JSON.stringify(o)),
    last: (t: string) => [...msgs].reverse().find((m) => m.t === t) as Msg | undefined,
    all: (t: string) => msgs.filter((m) => m.t === t),
    id: '',
    token: '',
    close: h.close,
    async hello(name: string, extra: Msg = {}) {
      await c.send({ t: 'hello', v: 2, name, profile: 'adult', char: 'hero', ...extra });
      const w = c.last('welcome')!;
      c.id = w.playerId;
      c.token = w.token;
    },
  };
  return c;
}
const kidApp = encodeAppearance({ ...defaultAppearance('child'), hairColor: 6, accent: 3 });

describe('S1 world: appearance, map, PIN', () => {
  it('both players see each other look; setAppearance updates it for the room', async () => {
    const { hub } = await mkHub();
    const dad = phone(hub);
    await dad.hello('Papa', { app: encodeAppearance({ ...defaultAppearance(), beard: 3, hairColor: 2 }) });
    await dad.send({ t: 'createRoom', name: 'Camp', mode: 'family' });
    const code = dad.last('room')!.room.code;
    const kid = phone(hub);
    await kid.hello('Jac', { profile: 'child', app: kidApp });
    await kid.send({ t: 'joinRoom', code });
    const view = kid.last('room')!.room;
    const byId = Object.fromEntries(view.members.map((m: Msg) => [m.id, m]));
    expect(byId[dad.id].app).toBe(encodeAppearance({ ...defaultAppearance(), beard: 3, hairColor: 2 }));
    expect(byId[kid.id].app).toBe(kidApp);
    const next = encodeAppearance({ ...defaultAppearance('child'), hat: 2, hairColor: 1 });
    await kid.send({ t: 'setAppearance', app: next });
    const upd = dad.last('room')!.room.members.find((m: Msg) => m.id === kid.id);
    expect(upd.app).toBe(next);
    await kid.send({ t: 'setAppearance', app: 'garbage' });
    expect(kid.last('error')).toMatchObject({ k: 'bad_appearance' });
  });

  it('players without a look (old saves, old clients) get the default one', async () => {
    const { hub } = await mkHub();
    const a = phone(hub);
    await a.hello('Old');
    await a.send({ t: 'createRoom', name: 'x', mode: 'family' });
    expect(a.last('room')!.room.members[0].app).toBe(encodeAppearance(sanitizeAppearance({})));
  });

  it('the chosen map reaches the simulation', async () => {
    const { hub } = await mkHub();
    const a = phone(hub);
    await a.hello('A');
    await a.send({ t: 'createRoom', name: 'South', mode: 'family', map: 'florida' });
    expect(a.last('room')!.room.map).toBe('florida');
    const code = a.last('room')!.room.code;
    expect(hub.peekSim(code)!.game.state.mapId).toBe('florida');
  });

  it('Hardcore needs a 4-digit PIN; deleting a world with a PIN needs it too', async () => {
    const { hub } = await mkHub();
    const a = phone(hub);
    await a.hello('A');
    await a.send({ t: 'createRoom', name: 'H', mode: 'hardcore' });
    expect(a.last('error')).toMatchObject({ k: 'pin_needed' });
    // Invalid attempts still consume the G177 anti-spam throttle; advance the test clock.
    clock += JOIN_MIN_GAP_MS;
    await a.send({ t: 'createRoom', name: 'H', mode: 'hardcore', pin: '12' });
    expect(a.last('error')).toMatchObject({ k: 'pin_format' });
    clock += JOIN_MIN_GAP_MS;
    await a.send({ t: 'createRoom', name: 'H', mode: 'hardcore', pin: '4821' });
    const code = a.last('room')!.room.code;
    expect(a.last('room')!.room.hasPin).toBe(true);
    await a.send({ t: 'deleteRoom', code, confirm: code });
    expect(a.last('error')).toMatchObject({ k: 'pin_wrong' });
    await a.send({ t: 'deleteRoom', code, confirm: code, pin: '0000' });
    expect(a.last('error')).toMatchObject({ k: 'pin_wrong' });
    expect(hub.stats().rooms).toBe(1);
    await a.send({ t: 'deleteRoom', code, confirm: code, pin: '4821' });
    expect(a.last('roomDeleted')).toMatchObject({ code });
    expect(hub.stats().rooms).toBe(0);
  });

  it('the PIN is stored hashed, can be changed only with the old one, and guards the filter switch', async () => {
    const { hub, store } = await mkHub();
    const a = phone(hub);
    await a.hello('A');
    await a.send({ t: 'createRoom', name: 'F', mode: 'family' });
    await a.send({ t: 'setPin', pin: '1111' });
    await a.send({ t: 'setPin', pin: '2222', old: '9999' });
    expect(a.last('error')).toMatchObject({ k: 'pin_wrong' });
    await a.send({ t: 'setPin', pin: '2222', old: '1111' });
    await hub.save();
    expect(store.m.get('meta')).not.toContain('2222');
    await a.send({ t: 'setFilter', on: false });
    expect(a.last('error')).toMatchObject({ k: 'pin_wrong' });
    expect(a.last('room')!.room.filter).toBe(true);
    await a.send({ t: 'setFilter', on: false, pin: '2222' });
    expect(a.last('room')!.room.filter).toBe(false);
  });

  it('a family world and its chat survive a server restart', async () => {
    const store = memStore();
    let { hub } = await mkHub(store);
    const a = phone(hub);
    await a.hello('A', { app: kidApp });
    await a.send({ t: 'createRoom', name: 'Keep', mode: 'family', map: 'florida' });
    const code = a.last('room')!.room.code;
    await a.send({ t: 'chat', text: 'hello family', ch: 'all' });
    clock += 5000;
    await hub.save();
    ({ hub } = await mkHub(store));
    const b = phone(hub);
    await b.hello('A', { token: a.token });
    expect(b.id).toBe(a.id);
    expect(b.last('room')!.room).toMatchObject({ code, map: 'florida' });
    expect(b.last('room')!.room.members[0].app).toBe(kidApp);
    expect(b.last('chatHistory')!.list.map((m: Msg) => m.text)).toEqual(['hello family']);
  });
});

describe('S1 chat', () => {
  async function room() {
    const { hub } = await mkHub();
    const dad = phone(hub);
    await dad.hello('Dad');
    await dad.send({ t: 'createRoom', name: 'R', mode: 'family' });
    const code = dad.last('room')!.room.code;
    const kid = phone(hub);
    await kid.hello('Jac', { profile: 'child' });
    await kid.send({ t: 'joinRoom', code });
    const guest = phone(hub);
    await guest.hello('Guest', { guest: true });
    await guest.send({ t: 'joinRoom', code });
    return { hub, dad, kid, guest, code };
  }

  it('free text reaches everyone; length is capped; one message per second', async () => {
    const { dad, kid, guest } = await room();
    await dad.send({ t: 'chat', text: '  Привет,   как дела?  ' });
    for (const p of [dad, kid, guest]) expect(p.last('chat')!.msg).toMatchObject({ text: 'Привет, как дела?', ch: 'all', from: dad.id });
    await dad.send({ t: 'chat', text: 'again' });
    expect(dad.last('error')).toMatchObject({ k: 'chat_slow' });
    clock += 1100;
    await dad.send({ t: 'chat', text: 'x'.repeat(500) });
    expect(dad.last('chat')!.msg.text).toHaveLength(200);
    clock += 1100;
    await dad.send({ t: 'chat', text: '   ' });
    expect(dad.all('chat')).toHaveLength(2);
  });

  it('Family channel skips guests; a whisper reaches only its two people', async () => {
    const { dad, kid, guest } = await room();
    await dad.send({ t: 'chat', text: 'family only', ch: 'family' });
    expect(kid.last('chat')!.msg.text).toBe('family only');
    expect(guest.all('chat')).toHaveLength(0);
    clock += 1100;
    await kid.send({ t: 'chat', text: 'psst', ch: 'whisper', to: guest.id });
    expect(guest.last('chat')!.msg).toMatchObject({ ch: 'whisper', text: 'psst' });
    expect(dad.all('chat').filter((m) => m.msg.text === 'psst')).toHaveLength(0);
    clock += 1100;
    await kid.send({ t: 'chat', text: 'nobody', ch: 'whisper', to: 'nope' });
    expect(kid.last('error')).toMatchObject({ k: 'no_such_player' });
    clock += 1100;
    await guest.send({ t: 'chat', text: 'guest hello', ch: 'family' });
    expect(guest.last('chat')!.msg.ch).toBe('all');
  });

  it('the word filter masks swear words and links, and the owner can switch it off with the PIN', async () => {
    expect(maskText('well shit happens').text).toBe('well **** happens');
    expect(maskText('ты мудак!').text).toBe('ты ******');
    expect(maskText('f u c k').masked).toBe(false);
    expect(maskText('sh1t').text).toBe('****');
    expect(maskText('see https://evil.example/x now').masked).toBe(true);
    expect(maskText('a class assignment').masked).toBe(false);
    expect(cleanText('a\u0000b\n\nc<script>')).toBe('a b c script');
    const { dad, kid } = await room();
    await kid.send({ t: 'chat', text: 'oh shit' });
    expect(dad.last('chat')!.msg).toMatchObject({ text: 'oh ****', masked: true });
    await dad.send({ t: 'setFilter', on: false });
    clock += 1100;
    await kid.send({ t: 'chat', text: 'oh shit' });
    expect(dad.last('chat')!.msg.text).toBe('oh shit');
  });

  it('history is replayed on entry (without other people whispers); reports go to the owner only; kick is final', async () => {
    const { hub, dad, kid, guest, code } = await room();
    await dad.send({ t: 'chat', text: 'one' });
    clock += 1100;
    await dad.send({ t: 'chat', text: 'secret', ch: 'whisper', to: kid.id });
    clock += 1100;
    await guest.send({ t: 'chat', text: 'rude' });
    const late = phone(hub);
    await late.hello('Late');
    await late.send({ t: 'joinRoom', code });
    expect(late.last('chatHistory')!.list.map((m: Msg) => m.text)).toEqual(['one', 'rude']);

    await kid.send({ t: 'report', id: guest.id, note: 'rude words' });
    expect(kid.last('reported')).toMatchObject({ id: guest.id });
    await kid.send({ t: 'reports' });
    expect(kid.last('error')).toMatchObject({ k: 'host_only' });
    await dad.send({ t: 'reports' });
    expect(dad.last('reports')!.list[0]).toMatchObject({ by: kid.id, about: guest.id, evidence: ['rude'] });

    await kid.send({ t: 'kick', id: guest.id });
    expect(kid.last('error')).toMatchObject({ k: 'host_only' });
    await dad.send({ t: 'kick', id: guest.id });
    expect(guest.last('kicked')).toMatchObject({ code });
    expect(dad.last('room')!.room.members.map((m: Msg) => m.id)).not.toContain(guest.id);
    await guest.send({ t: 'joinRoom', code });
    expect(guest.last('error')).toMatchObject({ k: 'kicked' });
    await dad.send({ t: 'kick', id: dad.id });
    expect(dad.last('error')).toMatchObject({ k: 'no_such_player' });
  });
});
