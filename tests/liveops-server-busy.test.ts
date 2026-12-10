/* ==== LIVEOPS ==== S-c9aa539: the hub's pong carries its step gap; two slow pongs in a row → one «server busy» line. */
import { describe, it, expect } from 'vitest';
import { Hub, PROTOCOL, type Store } from '../server/world/hub.ts';
import { HubVitals } from '../server/world/hub-vitals.ts';
import { BUSY_GAP_MS, BUSY_KEY, ServerBusy, TOLD_EVERY_MS, watchServerBusy } from '../client/src/net/server-busy.ts';
import ru from '../client/src/i18n/ru.json';
import en from '../client/src/i18n/en.json';

function memStore(): Store {
  const m = new Map<string, string>();
  return { get: async (k) => m.get(k), put: async (k, v) => void m.set(k, v), del: async (k) => void m.delete(k) };
}

describe('S-c9aa539 hub: pong carries the step gap', () => {
  it('a ping is answered with { t: pong, at, gap } where gap = vitals.gapMs()', async () => {
    let clock = 1_000_000;
    const hub = new Hub(memStore(), { now: () => clock });
    await hub.init();
    const msgs: Record<string, unknown>[] = [];
    const h = hub.accept({ send: (d) => msgs.push(JSON.parse(d)), close: () => {} });
    await h.message(JSON.stringify({ t: 'hello', v: PROTOCOL, name: 'Dad', profile: 'adult', char: 'hero' }));
    await h.message(JSON.stringify({ t: 'createRoom', mode: 'family', name: 'F' }));
    for (let i = 0; i < 3; i++) { clock += 50; await hub.pump(); }
    await h.message(JSON.stringify({ t: 'ping' }));
    const pong = msgs.filter((m) => m.t === 'pong').at(-1)!;
    expect(pong.at).toBe(clock);
    expect(typeof pong.gap).toBe('number');
    expect(pong.gap).toBe(hub.vitals.gapMs());
    expect(JSON.stringify(pong).length).toBeLessThan(60); // numbers only, tiny
  });
  it('gapMs follows the timer-to-timer time (0.1 ms steps)', () => {
    let t = 0;
    const v = new HubVitals(() => t, () => {}, () => 0);
    for (let i = 0; i < 4; i++) { v.begin(); t += 1; v.end(); t += 219.97; }
    expect(v.gapMs()).toBeGreaterThan(BUSY_GAP_MS);
    expect(Math.round(v.gapMs() * 10)).toBe(v.gapMs() * 10);
  });
});

describe('S-c9aa539 client: ServerBusy', () => {
  it('two slow pongs in a row → once; a fast pong in between resets', () => {
    const b = new ServerBusy();
    expect(b.feed(200, 0)).toBe(false);
    expect(b.feed(60, 10_000)).toBe(false);
    expect(b.feed(200, 20_000)).toBe(false);
    expect(b.feed(BUSY_GAP_MS, 30_000)).toBe(false); // exactly the limit is fine
    expect(b.feed(200, 40_000)).toBe(false);
    expect(b.feed(220, 50_000)).toBe(true);
    expect(b.feed(230, 60_000)).toBe(false); // already said
    expect(b.feed(230, 50_000 + TOLD_EVERY_MS)).toBe(true); // still busy 10 min later: once more
  });
  it('watchServerBusy: serverGap events → the hud toast key; other events and old servers say nothing', () => {
    let fn: (e: { k: string; ms?: number }) => void = () => {};
    const told: string[] = [];
    let t = 0;
    watchServerBusy({ on: (f) => (fn = f) }, (k) => told.push(k), () => t);
    fn({ k: 'notice' });
    fn({ k: 'serverGap', ms: 300 }); t += 10_000;
    fn({ k: 'serverGap', ms: 300 });
    expect(told).toEqual([BUSY_KEY]);
  });
  it('the line in RU and EN', () => {
    expect((ru as Record<string, string>)[BUSY_KEY]).toContain('Сервер');
    expect((en as Record<string, string>)[BUSY_KEY]).toContain('server');
  });
});
