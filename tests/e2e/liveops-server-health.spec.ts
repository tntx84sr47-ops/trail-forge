/* ==== LIVEOPS ==== S-74384f6 + S-740b41b at 956x440 touch: …/game/?health shows the owner's server card.
   1) against a REAL room server (needs `npm run build:server`): its real /health numbers, green;
   2) with /health answering a bad day (stubbed): busy minutes amber, world refusals and the step gap red, side by side,
      RU + EN; ✕ closes it. Without ?health there is no card.
   Shots: docs/shots/liveops-server-health-{ru,en}-956x440.png. */
import { test, expect, type Page } from '@playwright/test';
import { spawn, type ChildProcess } from 'node:child_process';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { launch, tapExactly } from './helpers/touch';

const PORT = 3897;
const BASE = `http://127.0.0.1:${PORT}`;
let srv: ChildProcess | null = null;

test.beforeAll(async () => {
  srv = spawn('node', ['server/dist/tf2.mjs'], { env: { ...process.env, PORT: String(PORT), TF_DATA: mkdtempSync(join(tmpdir(), 'tf2-health-')) }, stdio: 'ignore' });
  for (let i = 0; i < 60; i++) {
    try {
      if ((await fetch(`${BASE}/health`)).ok) return;
    } catch {
      /* not up yet */
    }
    await new Promise((r) => setTimeout(r, 250));
  }
  throw new Error('server did not start');
});
test.afterAll(() => srv?.kill());

const level = (page: Page, key: string) => page.getAttribute(`#tfServerHealth [data-row="${key}"]`, 'data-level');
const BAD_DAY = { busyMin24h: 3, busyMax24h: 3, worldCapRefusals24h: 14, pumpGapMs: 120.4, physSlowSteps: 0, physErrorRooms: 0, players: 4, rooms: 2, conns: 5, commit: 'abc1234' };

test('?health: the real server card, then a bad day coloured, RU + EN, ✕ closes @956x440', async () => {
  test.setTimeout(300_000);
  const { browser, page, cdp } = await launch({ width: 956, height: 440 }, `?server=ws://127.0.0.1:${PORT}/tf-ws&health`);
  try {
    await page.evaluate(() => document.getElementById('tutSkip')?.click());
    // 1) the real server: every row is there, nothing red on a quiet server
    await page.waitForSelector('#tfServerHealth [data-row="busyMin24h"]', { timeout: 30_000 });
    expect(await page.textContent('#tfServerHealth [data-row="busyMin24h"] b')).toBe('0');
    expect(await level(page, 'busyMin24h')).toBe('ok');
    expect(await level(page, 'worldCapRefusals24h')).toBe('ok');
    expect(await page.textContent('#tfServerHealth [data-row="busyMax24h"] b')).toBe('0'); // S-e974f0b: the real server sends it
    expect(await page.getAttribute('#tfServerHealth', 'data-level')).not.toBe('bad');

    // 2) a bad day, both languages
    await page.route(`${BASE}/health`, (r) => r.fulfill({ status: 200, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: JSON.stringify(BAD_DAY) }));
    for (const lang of ['ru', 'en'] as const) {
      await page.evaluate((l) => localStorage.setItem('tf.locale', l), lang);
      await page.reload({ waitUntil: 'domcontentloaded' });
      await page.waitForFunction(() => !!(window as unknown as { __tf?: unknown }).__tf, null, { timeout: 90_000 });
      await page.evaluate(() => {
        document.getElementById('tutSkip')?.click();
        const gate = document.getElementById('rotateGate');
        if (gate) gate.hidden = true;
        document.getElementById('hud')?.classList.remove('portrait-blocked');
      });
      await expect.poll(() => level(page, 'worldCapRefusals24h'), { timeout: 30_000 }).toBe('bad');
      expect(await level(page, 'busyMin24h')).toBe('warn');
      expect(await level(page, 'pumpGapMs')).toBe('bad');
      expect(await level(page, 'busyMax24h')).toBe('warn'); // S-e974f0b: 3 busy minutes in a row
      expect(await page.getAttribute('#tfServerHealth', 'data-level')).toBe('bad');
      // side by side: the two 24-hour counts are the first two rows
      const keys = await page.$$eval('#tfServerHealth [data-row]', (els) => els.map((e) => e.getAttribute('data-row')));
      expect(keys.slice(0, 2)).toEqual(['busyMin24h', 'worldCapRefusals24h']);
      const txt = (await page.textContent('#tfServerHealth')) ?? '';
      expect(txt).toContain(lang === 'ru' ? 'Отказов «уже 5 миров» за сутки' : '“Already 5 worlds” refusals, 24 h');
      // the whole card is on screen at 956x440
      const box = await page.locator('#tfServerHealth').boundingBox();
      expect(box && box.y + box.height <= 440 && box.x + box.width <= 956 && box.x >= 0).toBe(true);
      await page.waitForTimeout(600);
      await page.screenshot({ path: `docs/shots/liveops-server-health-${lang}-956x440.png` });
    }
    await tapExactly(page, cdp, '#tfServerHealth [data-sh="close"]');
    expect(await page.$('#tfServerHealth')).toBeNull();
  } finally {
    await browser.close();
  }
});

test('no ?health, no card @956x440', async () => {
  test.setTimeout(120_000);
  const { browser, page } = await launch({ width: 956, height: 440 }, `?server=ws://127.0.0.1:${PORT}/tf-ws`);
  try {
    await page.waitForTimeout(1500);
    expect(await page.$('#tfServerHealth')).toBeNull();
  } finally {
    await browser.close();
  }
});

// S-7b9e677: the parent menu has a «🩺 Server health» button that opens the same card in place (no reload).
for (const lang of ['ru', 'en'] as const) {
  test(`S-7b9e677: parent menu → 🩺 opens the server card (${lang}) @956x440`, async () => {
    test.setTimeout(240_000);
    const { browser, page, cdp } = await launch({ width: 956, height: 440 }, `?server=ws://127.0.0.1:${PORT}/tf-ws`);
    try {
      await page.evaluate((l) => localStorage.setItem('tf.locale', l), lang);
      await page.reload({ waitUntil: 'domcontentloaded' });
      await page.waitForFunction(() => !!(window as unknown as { __tf?: unknown }).__tf, null, { timeout: 90_000 });
      const url0 = page.url();
      await page.evaluate(() => {
        document.getElementById('tutSkip')?.click();
        const gate = document.getElementById('rotateGate');
        if (gate) gate.hidden = true;
        document.getElementById('hud')?.classList.remove('portrait-blocked');
        setInterval(() => document.querySelectorAll('.q1-scene,.q1-foot').forEach((e) => e.remove()), 150);
        const tf = (window as unknown as { __tf: { command: (c: unknown) => void } }).__tf;
        tf.command({ type: 'openPanel', panel: 'parental' });
      });
      const btn = page.locator('#panel #tfHealthBtn');
      await expect(btn).toBeVisible({ timeout: 10_000 });
      expect(await btn.textContent()).toBe(lang === 'ru' ? '🩺 Сервер: состояние' : '🩺 Server health');
      expect(await page.locator('#tfHealthBtn [data-health-dot]').count()).toBe(0); // S-36e7c79: never read on this phone → no dot
      await btn.scrollIntoViewIfNeeded();
      expect(await page.$('#tfServerHealth')).toBeNull();
      await tapExactly(page, cdp, '#panel #tfHealthBtn');
      await page.waitForSelector('#tfServerHealth [data-row="busyMin24h"]', { timeout: 20_000 });
      expect(await page.textContent('#tfServerHealth [data-row="busyMin24h"] b')).toBe('0'); // the real server's number
      expect(page.url()).toBe(url0); // in place, no reload
      // S-36e7c79: the read is remembered → a green dot on the button (the real quiet server), with its age
      await expect(page.locator('#tfHealthBtn [data-health-dot]')).toHaveAttribute('data-health-dot', 'ok');
      expect(await page.getAttribute('#tfHealthBtn [data-health-dot]', 'title')).toBe(lang === 'ru' ? 'Последняя проверка: всё хорошо, только что' : 'Last check: all fine, just now');
      // a second tap does not stack a second card
      await tapExactly(page, cdp, '#panel #tfHealthBtn').catch(() => {});
      expect(await page.locator('#tfServerHealth').count()).toBe(1);
      await page.waitForTimeout(500);
      await page.screenshot({ path: `docs/shots/liveops-health-parent-${lang}-956x440.png` });
      // S-36e7c79: an old bad read (card closed, so nothing newer) shows grey when the panel opens again
      await tapExactly(page, cdp, '#tfServerHealth [data-sh="close"]');
      await page.evaluate(() => localStorage.setItem('tf_health_last', JSON.stringify({ level: 'bad', at: Date.now() - 2 * 86400_000 })));
      const cmd = (panel: string | null) => page.evaluate((pn) => (window as unknown as { __tf: { command: (c: unknown) => void } }).__tf.command({ type: 'openPanel', panel: pn }), panel);
      await cmd(null); // the parent closes the menu…
      await page.waitForTimeout(400);
      await cmd('parental'); // …and opens it again
      await expect(page.locator('#tfHealthBtn [data-health-dot]')).toHaveAttribute('data-health-dot', 'stale');
    } finally {
      await browser.close();
    }
  });
}
