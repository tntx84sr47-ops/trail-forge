/* ==== LIVEOPS ==== S-4a9494b at 956x440 touch: the ?health server card has ⏸ — tapped, the 10 s refresh stops (no
   /health read for 12 s, the numbers stay, «⏸ paused» shows); ▶ reads at once and the refresh goes on. RU + EN.
   S-6dd1a16: no reads while the page is hidden, one read at once when shown.
   /health is stubbed (counted), so no server is needed. Shots: docs/shots/liveops-health-pause-{ru,en}-956x440.png. */
import { test, expect } from '@playwright/test';
import { launch, tapExactly } from './helpers/touch';

const BASE = 'http://127.0.0.1:3899';
const DAY = { busyMin24h: 1, worldCapRefusals24h: 0, pumpGapMs: 20, physSlowSteps: 0, physErrorRooms: 0, players: 2, rooms: 1, conns: 2, commit: 'abc1234' };

for (const lang of ['ru', 'en'] as const) {
  test(`S-4a9494b: ⏸ stops the health card refresh, ▶ resumes (${lang}) @956x440`, async () => {
    test.setTimeout(240_000);
    const { browser, page, cdp } = await launch({ width: 956, height: 440 }, `?server=ws://127.0.0.1:3899/tf-ws&health`);
    try {
      let reads = 0;
      await page.route(`${BASE}/health`, (r) => {
        reads++;
        return r.fulfill({ status: 200, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: JSON.stringify(DAY) });
      });
      await page.evaluate((l) => localStorage.setItem('tf.locale', l), lang);
      await page.reload({ waitUntil: 'domcontentloaded' });
      await page.waitForFunction(() => !!(window as unknown as { __tf?: unknown }).__tf, null, { timeout: 90_000 });
      await page.evaluate(() => {
        document.getElementById('tutSkip')?.click();
        const gate = document.getElementById('rotateGate');
        if (gate) gate.hidden = true;
        document.getElementById('hud')?.classList.remove('portrait-blocked');
      });
      await page.waitForSelector('#tfServerHealth [data-row="busyMin24h"]', { timeout: 30_000 });
      const pause = page.locator('#tfServerHealth [data-sh="pause"]');
      await expect(pause).toHaveText('⏸');
      await expect(pause).toHaveAttribute('aria-label', lang === 'ru' ? 'Пауза обновления' : 'Pause updates');
      await expect.poll(() => reads, { timeout: 25_000 }).toBeGreaterThanOrEqual(2); // it refreshes by itself

      await tapExactly(page, cdp, '#tfServerHealth [data-sh="pause"]');
      await expect(pause).toHaveText('▶');
      await expect(page.locator('#tfServerHealth')).toHaveAttribute('data-paused', '1');
      await expect(page.locator('#tfServerHealth [data-sh="note"]')).toHaveText(lang === 'ru' ? '⏸ пауза' : '⏸ paused');
      await page.waitForTimeout(400);
      await page.screenshot({ path: `docs/shots/liveops-health-pause-${lang}-956x440.png` });
      const atPause = reads;
      await page.waitForTimeout(12_000); // longer than the 10 s refresh
      expect(reads).toBe(atPause);
      expect(await page.textContent('#tfServerHealth [data-row="busyMin24h"] b')).toBe('1'); // the numbers stay

      await tapExactly(page, cdp, '#tfServerHealth [data-sh="pause"]');
      await expect.poll(() => reads, { timeout: 5_000 }).toBe(atPause + 1); // ▶ reads at once
      await expect(pause).toHaveText('⏸');
      expect(await page.getAttribute('#tfServerHealth', 'data-paused')).toBeNull();
      await expect.poll(() => reads, { timeout: 15_000 }).toBeGreaterThanOrEqual(atPause + 2); // and refreshes again
    } finally {
      await browser.close();
    }
  });
}

// S-6dd1a16: the page hidden (phone locked / another app) → no /health reads; shown again → one read at once, then every 10 s.
test('S-6dd1a16: no health reads while the page is hidden @956x440', async () => {
  test.setTimeout(240_000);
  const { browser, page } = await launch({ width: 956, height: 440 }, `?server=ws://127.0.0.1:3899/tf-ws&health`);
  try {
    let reads = 0;
    await page.route(`${BASE}/health`, (r) => {
      reads++;
      return r.fulfill({ status: 200, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: JSON.stringify(DAY) });
    });
    await page.reload({ waitUntil: 'domcontentloaded' });
    await page.waitForSelector('#tfServerHealth [data-row="busyMin24h"]', { timeout: 90_000 });
    const setHidden = (h: boolean) =>
      page.evaluate((hid) => {
        Object.defineProperty(document, 'hidden', { configurable: true, get: () => hid });
        Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => (hid ? 'hidden' : 'visible') });
        document.dispatchEvent(new Event('visibilitychange'));
      }, h);
    await setHidden(true);
    const atHide = reads;
    await page.waitForTimeout(12_000); // longer than the 10 s refresh
    expect(reads).toBe(atHide);
    await setHidden(false);
    await expect.poll(() => reads, { timeout: 5_000 }).toBe(atHide + 1); // reads at once when shown
    await expect.poll(() => reads, { timeout: 15_000 }).toBeGreaterThanOrEqual(atHide + 2); // and refreshes again
    // paused + hidden + shown → still paused (no read)
    await page.click('#tfServerHealth [data-sh="pause"]');
    const atPause = reads;
    await setHidden(true);
    await setHidden(false);
    await page.waitForTimeout(1500);
    expect(reads).toBe(atPause);
    await expect(page.locator('#tfServerHealth [data-sh="pause"]')).toHaveText('▶');
  } finally {
    await browser.close();
  }
});
