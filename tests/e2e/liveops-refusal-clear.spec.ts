/* ==== LIVEOPS ==== S-bf177b7 at 956x440: the parent panel's refusals list (S-ff90c36) has «🧹 Clear the list»; the
   first tap only arms it (the label asks again), the second wipes this phone's list — gone after a reload too.
   Shots: docs/shots/liveops-refusal-clear-{ru,en}-956x440.png (the button under the list). */
import { test, expect, type Page } from '@playwright/test';
import { launch } from './helpers/touch';

/* eslint-disable @typescript-eslint/no-explicit-any */
async function ready(page: Page, lang: 'ru' | 'en') {
  await page.evaluate((l) => localStorage.setItem('tf.locale', l), lang);
  await page.reload({ waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => !!(window as any).__tf?.net, null, { timeout: 90_000 });
  await page.waitForSelector('#tutSkip', { state: 'attached', timeout: 120_000 });
  await page.evaluate(() => {
    document.getElementById('tutSkip')?.click();
    setInterval(() => document.querySelectorAll('.q1-scene,.q1-foot').forEach((e) => e.remove()), 150);
  });
}
async function openCoop(page: Page) {
  await page.evaluate(() => {
    const tf = (window as any).__tf;
    tf.command({ type: 'openPanel', panel: null });
    tf.command({ type: 'openPanel', panel: 'parental' });
  });
  await page.waitForSelector('#panel details[data-sec="coop"]', { state: 'attached' });
  await page.evaluate(() => { const d = document.querySelector('#panel details[data-sec="coop"]') as HTMLDetailsElement; d.open = true; });
}

for (const lang of ['ru', 'en'] as const) {
  test(`S-bf177b7: two taps clear the refusals list (${lang}) @956x440`, async () => {
    test.setTimeout(240_000);
    const { browser, page } = await launch({ width: 956, height: 440 });
    try {
      await page.evaluate(() => localStorage.setItem('tf_refusals', JSON.stringify([{ name: 'Аня', at: Date.now() - 60_000 }, { name: 'Миша', at: Date.now() - 120_000 }])));
      await ready(page, lang);
      await openCoop(page);
      const list = page.locator('#panel #tfRefusals');
      const btn = page.locator('#tfRefusalsClear');
      await expect(btn).toBeVisible({ timeout: 10_000 });
      await expect(btn).toHaveText(lang === 'ru' ? '🧹 Очистить список' : '🧹 Clear the list');
      await btn.scrollIntoViewIfNeeded();
      await btn.click();
      await expect(btn).toHaveAttribute('data-armed', '1');
      await expect(btn).toContainText(lang === 'ru' ? 'Нажми ещё раз' : 'Tap again');
      await expect(list).toContainText('Аня'); // first tap wipes nothing
      await page.screenshot({ path: `docs/shots/liveops-refusal-clear-${lang}-956x440.png` });
      await expect(btn).not.toHaveAttribute('data-armed', '1', { timeout: 6_000 }); // the arming runs out after 3 s
      await expect(btn).toHaveText(lang === 'ru' ? '🧹 Очистить список' : '🧹 Clear the list');
      await expect(list).toContainText('Миша');
      // two quick taps at the button (mouse at fixed coordinates: Playwright's own checks can take >3 s in a slow container)
      const box = (await btn.boundingBox())!;
      await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
      await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
      await expect(list).toHaveCount(0);
      expect(await page.evaluate(() => localStorage.getItem('tf_refusals'))).toBeNull();
      await ready(page, lang); // gone for good on this phone
      await openCoop(page);
      await page.waitForTimeout(500);
      expect(await page.locator('#panel #tfRefusals').count()).toBe(0);
    } finally {
      await browser.close();
    }
  });
}
