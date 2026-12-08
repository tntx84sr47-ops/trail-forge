import { describe, it, expect } from 'vitest';
import { Hub, type Store } from '../server/world/hub.ts';
import { childRefusalNotice, NOTICE_EVERY_MS, NOTICE_SEEN_MAX } from '../server/world/hub-notice.ts';

function memStore(): Store {
  const m = new Map<string, string>();
  return { get: async (k) => m.get(k), put: async (k, v) => void m.set(k, v) };
}
let clock = 5_000_000;
const rnd = (() => { let s = 777; return (n: number) => Uint8Array.from({ length: n }, () => (s = (s * 1103515245 + 12345) & 0x7fffffff) >> 16 & 255); })();
function client(hub: Hub) {
  const msgs: Record<string, unknown>[] = [];
  const h = hub.accept({ send: (d) => msgs.push(JSON.parse(d)), close: () => {} });
  return {
    msgs,
    send: (o: unknown) => h.message(JSON.stringify(o)),
    take: (t: string) => { const i = msgs.findIndex((m) => m.t === t); return i >= 0 ? msgs.splice(i, 1)[0]! : null; },
    all: (t: string) => msgs.filter((m) => m.t === t),
    close: h.close,
  };
}
type C = ReturnType<typeof client>;
const notices = (c: C) => c.all('notice');

async function hardcoreRoom() {
  const hub = new Hub(memStore(), { now: () => clock, random: rnd });
  await hub.init();
  const dad = client(hub);
  await dad.send({ t: 'hello', v: 2, name: 'Dad', profile: 'adult', char: 'hero' });
  await dad.send({ t: 'createRoom', name: 'Night', mode: 'hardcore', pin: '2468' });
  const code = (dad.take('room') as { room: { code: string } }).room.code;
  return { hub, dad, code };
}

describe('LIVEOPS S-279a028: the adults learn when a child is refused at a Hardcore room', () => {
  it('join: the child is refused as before, the online adult gets one calm notice with the name', async () => {
    const { hub, dad, code } = await hardcoreRoom();
    const kid = client(hub);
    await kid.send({ t: 'hello', v: 2, name: 'Anya', profile: 'child', char: 'hero', kind: 'child' });
    await kid.send({ t: 'joinRoom', code });
    expect(kid.take('error')).toMatchObject({ k: 'hardcore_adults_only' });
    expect(kid.take('room')).toBeNull();
    expect(notices(dad)).toEqual([{ t: 'notice', k: 'child_hardcore', name: 'Anya' }]);
    expect(notices(kid)).toEqual([]); // the child itself only sees its own error
    // tries again at once: refused again, no second notice
    clock += 20_000;
    await kid.send({ t: 'joinRoom', code });
    expect(kid.take('error')).toMatchObject({ k: 'hardcore_adults_only' });
    expect(notices(dad).length).toBe(1);
    // after 10 minutes the adults are told again
    clock += NOTICE_EVERY_MS;
    await kid.send({ t: 'joinRoom', code });
    expect(notices(dad).length).toBe(2);
  });

  it('hello auto-enter: a member whose phone now says child is not let back in, and the adults hear of it', async () => {
    const { hub, dad, code } = await hardcoreRoom();
    const uncle = client(hub);
    await uncle.send({ t: 'hello', v: 2, name: 'Max', profile: 'adult', char: 'hero' });
    const tok = (uncle.take('welcome') as { token: string }).token;
    await uncle.send({ t: 'joinRoom', code });
    expect(uncle.take('room')).toBeTruthy();
    uncle.close();
    clock += 60_000;
    // the same player comes back with a child profile (the phone's profile was switched)
    const again = client(hub);
    await again.send({ t: 'hello', v: 2, token: tok, name: 'Max', profile: 'child', char: 'hero' });
    expect(again.take('welcome')).toBeTruthy();
    expect(again.take('room')).toBeNull();
    expect(again.take('snap')).toBeNull();
    expect(again.take('error')).toMatchObject({ k: 'hardcore_adults_only' });
    expect(notices(dad)).toEqual([{ t: 'notice', k: 'child_hardcore', name: 'Max' }]);
  });

  it('family rooms and adults: no notice; adults in other rooms are never told', async () => {
    const { hub, dad, code } = await hardcoreRoom();
    const mom = client(hub);
    await mom.send({ t: 'hello', v: 2, name: 'Mom', profile: 'adult', char: 'hero' });
    await mom.send({ t: 'createRoom', name: 'Home', mode: 'family' });
    const home = (mom.take('room') as { room: { code: string } }).room.code;
    const kid = client(hub);
    await kid.send({ t: 'hello', v: 2, name: 'Anya', profile: 'child', char: 'hero' });
    await kid.send({ t: 'joinRoom', code: home });
    expect(kid.take('room')).toBeTruthy(); // family room: welcome as always
    expect(notices(mom)).toEqual([]);
    clock += 20_000;
    await kid.send({ t: 'joinRoom', code });
    expect(notices(dad).length).toBe(1);
    expect(notices(mom)).toEqual([]); // Mom is in another room
  });

  it('pure rule: only Hardcore + non-adult, per room and child, bounded memory', () => {
    const seen = new Map<string, number>();
    const hc = { code: 'AAAAAA', mode: 'hardcore' };
    expect(childRefusalNotice({ code: 'AAAAAA', mode: 'family' }, { id: 'k', name: 'A', profile: 'child' }, 0, seen)).toBeNull();
    expect(childRefusalNotice(hc, { id: 'a', name: 'D', profile: 'adult' }, 0, seen)).toBeNull();
    expect(childRefusalNotice(hc, { id: 'k', name: 'A'.repeat(40), profile: 'child' }, 0, seen)?.name.length).toBe(24);
    expect(childRefusalNotice(hc, { id: 'k', name: 'A', profile: 'child' }, NOTICE_EVERY_MS - 1, seen)).toBeNull();
    expect(childRefusalNotice({ code: 'BBBBBB', mode: 'hardcore' }, { id: 'k', name: 'A', profile: 'child' }, 1, seen)).not.toBeNull();
    for (let i = 0; i < NOTICE_SEEN_MAX * 2; i++) childRefusalNotice(hc, { id: 'x' + i, profile: 'child' }, i, seen);
    expect(seen.size).toBe(NOTICE_SEEN_MAX);
  });
});

import { noticeText } from '../client/src/net/notice-text.ts';
import ru from '../client/src/i18n/ru.json';
import en from '../client/src/i18n/en.json';

describe('LIVEOPS S-279a028 notice text (RU / EN)', () => {
  const tr = (d: Record<string, string>) => (k: string) => d[k] ?? k;
  it('names the child, says adults-only, in both languages', () => {
    expect(noticeText('child_hardcore', 'Аня', tr(ru as Record<string, string>))).toBe('Аня (детский профиль) пытается войти в этот Хардкор-мир. Вход только для взрослых — помогите выбрать семейный мир');
    expect(noticeText('child_hardcore', 'Anya', tr(en as Record<string, string>))).toMatch(/^Anya \(child profile\) .* adults-only/);
    expect(noticeText('child_hardcore', '  ', tr(en as Record<string, string>))).toMatch(/^Someone \(child profile\)/);
  });
  it('unknown notices are ignored (an old phone on a newer hub shows nothing)', () => {
    expect(noticeText('something_new', 'X', tr(en as Record<string, string>))).toBeNull();
  });
});
