/* ==== LIVEOPS ==== S-74384f6 + S-740b41b: the owner's ?health card colours /health numbers and puts the two
   24-hour counts side by side. Pure parts here; the card itself in tests/e2e/liveops-server-health.spec.ts. */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { countLevel, gapLevel, healthRows, worst, pauseButton, busyRunLevel, healthDot, parseHealthLast, HEALTH_DOT_STALE_MS } from '../client/src/ui/server-health-rows';

describe('S-74384f6 + S-740b41b: server health card', () => {
  it('counts: 0 green, 1–10 amber, more red', () => {
    expect(countLevel(0)).toBe('ok');
    expect(countLevel(1)).toBe('warn');
    expect(countLevel(10)).toBe('warn');
    expect(countLevel(11)).toBe('bad');
    expect(countLevel(NaN)).toBe('ok');
  });

  it('step gap: idle is plain, ≈ 50 green, up to 100 amber, more red (the deploy soak line)', () => {
    expect(gapLevel(0)).toBe('info');
    expect(gapLevel(50.2)).toBe('ok');
    expect(gapLevel(80)).toBe('warn');
    expect(gapLevel(100)).toBe('warn');
    expect(gapLevel(101)).toBe('bad');
    const soak = readFileSync('scripts/health-soak.mjs', 'utf8');
    expect(soak).toContain('export const MAX_GAP_MS = 100;');
  });

  it('busy minutes and world refusals come first, side by side; missing numbers read 0', () => {
    const rows = healthRows({ busyMin24h: 3, worldCapRefusals24h: 0, pumpGapMs: 50.1, physSlowSteps: 0, physErrorRooms: 0, players: 2, rooms: 1, conns: 2, commit: 'abc1234' });
    expect(rows.slice(0, 2).map((r) => r.key)).toEqual(['busyMin24h', 'worldCapRefusals24h']);
    expect(rows[0]).toMatchObject({ value: '3', level: 'warn' });
    expect(rows[1]).toMatchObject({ value: '0', level: 'ok' });
    expect(worst(rows)).toBe('warn');
    const empty = healthRows({});
    expect(empty.find((r) => r.key === 'pumpGapMs')).toMatchObject({ value: '—', level: 'info' });
    expect(worst(empty)).toBe('ok');
    expect(worst(healthRows({ physErrorRooms: 1 }))).toBe('bad');
  });

  it('labels are RU and EN only, and the card never shows a room code', () => {
    for (const r of healthRows({})) {
      expect(r.ru).toMatch(/[а-яё]/i);
      expect(r.en).not.toMatch(/[а-яё]/i);
    }
    expect(healthRows({ code: 'ABCD' }).some((r) => r.value.includes('ABCD'))).toBe(false);
  });
});

// S-4a9494b: ⏸ / ▶ on the card
describe('S-4a9494b: pause the health card refresh', () => {
  it('⏸ while updating, ▶ + a «paused» note while paused, RU and EN', () => {
    expect(pauseButton(false, 'ru')).toEqual({ icon: '⏸', label: 'Пауза обновления', note: '' });
    expect(pauseButton(false, 'en').label).toBe('Pause updates');
    expect(pauseButton(true, 'ru')).toEqual({ icon: '▶', label: 'Обновлять снова', note: '⏸ пауза' });
    expect(pauseButton(true, 'en')).toEqual({ icon: '▶', label: 'Resume updates', note: '⏸ paused' });
  });
});

describe('S-e974f0b: the card shows the longest busy stretch', () => {
  it('third row, right after the two 24 h counts; 1 green, 2–5 amber, longer red', () => {
    expect([0, 1].map(busyRunLevel)).toEqual(['ok', 'ok']);
    expect([2, 5].map(busyRunLevel)).toEqual(['warn', 'warn']);
    expect(busyRunLevel(6)).toBe('bad');
    const rows = healthRows({ busyMin24h: 12, busyMax24h: 12 });
    expect(rows.slice(0, 3).map((r) => r.key)).toEqual(['busyMin24h', 'worldCapRefusals24h', 'busyMax24h']);
    expect(rows[2]).toMatchObject({ value: '12', level: 'bad', ru: 'Самый долгий перегруз подряд, мин', en: 'Longest busy stretch, min' });
    expect(healthRows({ busyMin24h: 12, busyMax24h: 1 })[2]!.level).toBe('ok'); // many blips: the count row already warns
    expect(healthRows({})[2]!.value).toBe('0'); // an old server without the field
  });
});

describe('S-36e7c79: the 🩺 button dot (last level read on this phone)', () => {
  const now = 1_800_000_000_000;
  it('parses only a sane stored value', () => {
    expect(parseHealthLast(null)).toBeNull();
    expect(parseHealthLast('garbage')).toBeNull();
    expect(parseHealthLast(JSON.stringify({ level: 'info', at: 1 }))).toBeNull();
    expect(parseHealthLast(JSON.stringify({ level: 'warn', at: 5 }))).toEqual({ level: 'warn', at: 5 });
  });
  it('colour of the level and its age, RU / EN; nothing read → no dot', () => {
    expect(healthDot(null, now, 'ru')).toBeNull();
    expect(healthDot({ level: 'ok', at: now - 5 * 60_000 }, now, 'ru')).toEqual({ level: 'ok', color: '#5fd07a', title: 'Последняя проверка: всё хорошо, 5 мин назад' });
    expect(healthDot({ level: 'bad', at: now - 3 * 3600_000 }, now, 'en')).toEqual({ level: 'bad', color: '#ff5c5c', title: 'Last check: trouble, 3 h ago' });
    expect(healthDot({ level: 'warn', at: now }, now, 'en')!.title).toBe('Last check: worth a look, just now');
  });
  it('older than a day → grey (it may have changed since)', () => {
    const d = healthDot({ level: 'bad', at: now - HEALTH_DOT_STALE_MS - 1 }, now, 'ru')!;
    expect(d.level).toBe('stale');
    expect(d.title).toContain('больше суток назад');
  });
});

// E2E-SWEEP-REST: a /health read that lands after ✕ (or after a newer read) must not repaint / remember its level
describe('E2E-SWEEP-REST: late /health reads are dropped', async () => {
  const { readGate } = await import('../client/src/ui/server-health-rows');
  it('only the newest read of an open card counts', () => {
    const g = readGate();
    const a = g.begin();
    const b = g.begin();
    expect(g.current(a)).toBe(false); // overtaken by b
    expect(g.current(b)).toBe(true);
    const c = g.begin();
    g.close(); // ✕ while c is in flight
    expect(g.current(c)).toBe(false);
    expect(g.current(g.begin())).toBe(false); // closed stays closed
  });
  it('the card checks the gate after the fetch, in both outcomes, and closes it on ✕', () => {
    const src = readFileSync('client/src/ui/server-health.ts', 'utf8');
    expect(src.match(/if \(!gate\.current\(t\)\) return;/g)?.length).toBe(2);
    expect(src).toMatch(/const off = \(\) => \{\s*gate\.close\(\);/);
  });
});
