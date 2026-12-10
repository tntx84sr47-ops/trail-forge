/* ==== LIVEOPS ==== S-ff90c36 at 956x440: the hub tells this (grown-up's) phone that Аня (child profile) tried to enter
   this Hardcore world (the S-279a028 notice, fed into the client's receive path as the room server sends it) → the
   toast as before, and the parent panel's «Playing together» lists it with the time; it survives a reload (this phone
   only). Nothing recorded → no list. Shots: docs/shots/liveops-refusal-log-{ru,en}-956x440.png. */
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
const openCoop = (page: Page) => page.evaluate(() => {
  const tf = (window as any).__tf;
  tf.command({ type: 'openPanel', panel: null });
  tf.command({ type: 'openPanel', panel: 'parental' });
});

for (const lang of ['ru', 'en'] as const) {
  test(`S-ff90c36: the parent panel lists a child's Hardcore refusal (${lang}) @956x440`, async () => {
    test.setTimeout(240_000);
    const { browser, page } = await launch({ width: 956, height: 440 });
    try {
      await page.evaluate(() => localStorage.removeItem('tf_refusals'));
      await ready(page, lang);
      await openCoop(page);
      await page.waitForSelector('#panel details[data-sec="coop"]', { state: 'attached' });
      expect(await page.locator('#tfRefusals').count()).toBe(0); // nothing recorded yet
      await page.evaluate(() => (window as any).__tf.net.onMessage(JSON.stringify({ t: 'notice', k: 'child_hardcore', name: 'Аня' })));
      await expect(page.locator('#pn-toast')).toContainText('Аня');
      await page.reload({ waitUntil: 'domcontentloaded' }); // kept on this phone
      await ready(page, lang);
      await openCoop(page);
      await page.evaluate(() => { const d = document.querySelector('#panel details[data-sec="coop"]') as HTMLDetailsElement; d.open = true; d.scrollIntoView(); });
      const list = page.locator('#panel details[data-sec="coop"] #tfRefusals');
      await expect(list).toBeVisible({ timeout: 10_000 });
      const txt = (await list.textContent()) ?? '';
      expect(txt).toContain(lang === 'ru' ? '🚫 Не пустили в Хардкор' : '🚫 Kept out of Hardcore');
      expect(txt).toMatch(lang === 'ru' ? /Аня — сегодня \d\d:\d\d/ : /Аня — today \d\d:\d\d/);
      await list.scrollIntoViewIfNeeded();
      await page.waitForTimeout(300);
      await page.screenshot({ path: `docs/shots/liveops-refusal-log-${lang}-956x440.png` });
    } finally {
      await browser.close();
    }
  });
}
