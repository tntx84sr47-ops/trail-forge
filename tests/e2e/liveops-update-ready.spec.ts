/* ==== LIVEOPS ==== S-45da20b at 956x440 touch: the page HEADs its own URL at boot (baseline ETag); after a new deploy (another
   ETag) the next check shows «Готово обновление игры…» once and never reloads the page; the same build again says nothing.
   The site's answers are stubbed with page.route (HEAD only). RU + EN. Shots: docs/shots/liveops-update-ready-{ru,en}-956x440.png. */
import { test, expect } from '@playwright/test';
import { launch } from './helpers/touch';

/* eslint-disable @typescript-eslint/no-explicit-any */
const TXT = { ru: 'Готово обновление игры — оно включится, когда закроешь и снова откроешь игру', en: 'A game update is ready — it starts when you close and reopen the game' };

for (const lang of ['ru', 'en'] as const) {
  test(`S-45da20b: a new deploy shows the update line once (${lang}) @956x440`, async () => {
    test.setTimeout(240_000);
    const { browser, page } = await launch({ width: 956, height: 440 });
    let etag = '"build-1"';
    let heads = 0;
    await page.route((u) => new URL(u).pathname === new URL(page.url()).pathname, (route) => {
      if (route.request().method() !== 'HEAD') return route.continue();
      heads++;
      return route.fulfill({ status: 200, headers: { etag, 'content-type': 'text/html' }, body: '' });
    });
    await page.evaluate((l) => { localStorage.setItem('tf.locale', l); localStorage.setItem('tf_e2e_update_check', '1'); }, lang);
    await page.reload({ waitUntil: 'domcontentloaded' });
    await page.waitForSelector('#tutSkip', { state: 'attached', timeout: 120_000 });
    await page.evaluate(() => {
      document.getElementById('tutSkip')?.click();
      setInterval(() => document.querySelectorAll('.q1-scene,.q1-foot').forEach((e) => e.remove()), 150);
      (window as any).__tf.state.story && ((window as any).__tf.state.story.card = null);
      (window as any).__tfLoaded = 1; // survives only if the page does not reload
    });
    await expect.poll(() => heads, { timeout: 20_000 }).toBeGreaterThanOrEqual(1); // baseline taken at boot
    const shown = () => page.evaluate((s) => document.body.innerText.includes(s), TXT[lang]);
    await page.evaluate(() => (window as any).__tfUpdate(true));
    expect(await shown()).toBe(false); // same build: nothing
    etag = '"build-2"'; // a deploy
    await page.evaluate(() => (window as any).__tfUpdate(true));
    await Promise.all([
      expect.poll(shown, { timeout: 5_000 }).toBe(true),
      page.screenshot({ path: `docs/shots/liveops-update-ready-${lang}-956x440.png` }),
    ]);
    expect(await page.evaluate(() => (window as any).__tfLoaded)).toBe(1); // no reload
    // the toast goes; the same new build does not bring it back
    await expect.poll(shown, { timeout: 15_000 }).toBe(false);
    await page.evaluate(() => (window as any).__tfUpdate(true));
    await page.waitForTimeout(500);
    expect(await shown()).toBe(false);
    await browser.close();
  });
}
