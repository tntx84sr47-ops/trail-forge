// LIVEOPS S-679472b «ask to bring it»: hub relay rules (pure) + client text / item pick (pure).
import { describe, expect, it } from 'vitest';
import { askBring, ASK_MIN_GAP_MS } from '../server/world/hub-notice.ts';
import { noticeText } from '../client/src/net/notice-text.ts';
import { canAsk, pickAskItem } from '../client/src/net/ask-pick.ts';

const room = { members: ['dad', 'kid', 'mom'] };
const dad = { id: 'dad', name: 'Папа' };
const kid = (online = true) => ({ id: 'kid', name: 'Аня', online });

describe('S-679472b hub: askBring', () => {
  it('an online member of the same room gets the ask; the asker hears it went', () => {
    const r = askBring(room, dad, kid(), 'axe', 1000, new Map());
    expect(r.relay).toEqual({ t: 'notice', k: 'ask_bring', name: 'Папа', item: 'axe' });
    expect(r.reply).toEqual({ t: 'notice', k: 'ask_sent', name: 'Аня', item: 'axe' });
  });
  it('offline → no relay, the asker is told; not a member / self / no room / odd item → bad', () => {
    expect(askBring(room, dad, kid(false), 'axe', 1000, new Map())).toMatchObject({ relay: null, reply: { k: 'ask_offline' } });
    expect(askBring(room, dad, { id: 'stranger', online: true }, 'axe', 1000, new Map()).reply.k).toBe('ask_bad');
    expect(askBring(room, dad, { ...dad, online: true }, 'axe', 1000, new Map()).reply.k).toBe('ask_bad');
    expect(askBring(null, dad, kid(), 'axe', 1000, new Map()).reply.k).toBe('ask_bad');
    expect(askBring(room, { id: 'outsider' }, kid(), 'axe', 1000, new Map()).reply.k).toBe('ask_bad');
    for (const bad of ['', 'Axe', '<b>', 'a'.repeat(41), 42, null]) expect(askBring(room, dad, kid(), bad, 1000, new Map()).relay).toBeNull();
  });
  it('one ask per sender every ASK_MIN_GAP_MS (a tapping child cannot flood a phone); an offline try does not use the turn', () => {
    const last = new Map<string, number>();
    expect(askBring(room, dad, kid(false), 'axe', 0, last).reply.k).toBe('ask_offline');
    expect(askBring(room, dad, kid(), 'axe', 10, last).reply.k).toBe('ask_sent');
    expect(askBring(room, dad, kid(), 'pick', 10 + ASK_MIN_GAP_MS - 1, last).reply.k).toBe('ask_slow');
    expect(askBring(room, dad, kid(), 'pick', 10 + ASK_MIN_GAP_MS, last).reply.k).toBe('ask_sent');
    expect(askBring(room, { id: 'mom', name: 'Мама' }, kid(), 'pick', 20, last).reply.k).toBe('ask_sent'); // per sender
  });
});

describe('S-679472b client', () => {
  const ru: Record<string, string> = { 'liveops.notice_ask_bring': '{name} просит: {item}', 'liveops.notice_ask_sent': 'Попросили {name}: {item}', 'liveops.notice_someone': 'Кто-то' };
  const tr = (k: string) => ru[k] ?? k;
  const names: Record<string, string> = { axe: 'Топор', pick: 'Кирка' };
  it('the receiver names the item in its own language', () => {
    expect(noticeText('ask_bring', 'Папа', tr, 'axe', (id) => names[id])).toBe('Папа просит: Топор');
    expect(noticeText('ask_sent', 'Аня', tr, 'pick', (id) => names[id])).toBe('Попросили Аня: Кирка');
    expect(noticeText('ask_bring', ' ', tr, 'axe', (id) => names[id])).toBe('Кто-то просит: Топор');
    expect(noticeText('ask_bad', 'x', tr, 'axe')).toBeNull();
  });
  it('a chip title maps back to one of the member\'s own items; asking needs a room and another member', () => {
    expect(pickAskItem('Кирка', ['axe', 'pick'], (id) => names[id])).toBe('pick');
    expect(pickAskItem('Меч', ['axe', 'pick'], (id) => names[id])).toBeNull();
    expect(canAsk({ code: 'R' }, 'dad', 'kid')).toBe(true);
    expect(canAsk(null, 'dad', 'kid')).toBe(false);
    expect(canAsk({ code: 'R' }, 'dad', 'dad')).toBe(false);
  });
});
