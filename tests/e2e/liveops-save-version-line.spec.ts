/* ==== LIVEOPS ==== S-1ae49a1 at 956x440: the pause menu's version line («Версия 1.4.0 · <sha>») ends with
   «· сохранения v<SAVE_VERSION>» (RU) / «· saves v<N>» (EN), once, also after the menu re-renders.
   Shots: docs/shots/liveops-save-version-{ru,en}-956x440.png. */
import { test, expect } from '@playwright/test';
import { launch } from './helpers/touch';
import { readFileSync } from 'node:fs';

const SAVE_VERSION = Number(/export const SAVE_VERSION = (\d+)/.exec(readFileSync('shared/save.ts', 'utf8'))![1]);

/* eslint-disable @typescript-eslint/no-explicit-any */
for (const lang of ['ru', 'en'] as const) {
  test(`S-1ae49a1: the pause menu names the save format (${lang}) @956x440`, async () => {
    test.setTimeout(240_000);
    const { browser, page } = await launch({ width: 956, height: 440 });
    try {
      await page.evaluate((l) => localStorage.setItem('tf.locale', l), lang);
      await page.reload({ waitUntil: 'domcontentloaded' });
      await page.waitForFunction(() => !!(window as any).__tf?.game, null, { timeout: 90_000 });
      await page.waitForSelector('#tutSkip', { state: 'attached', timeout: 120_000 });
      await page.evaluate(() => {
        document.getElementById('tutSkip')?.click();
        setInterval(() => document.querySelectorAll('.q1-scene,.q1-foot').forEach((e) => e.remove()), 150);
      });
      const open = () => page.evaluate(() => { const tf = (window as any).__tf; tf.command({ type: 'openPanel', panel: null }); tf.command({ type: 'openPanel', panel: 'pause' }); });
      await open();
      const line = page.locator('#menu .ver-line');
      await expect(line).toBeVisible({ timeout: 10_000 });
      const want = lang === 'ru' ? `сохранения v${SAVE_VERSION}` : `saves v${SAVE_VERSION}`;
      await expect(line).toContainText(want);
      await expect(line).toContainText(lang === 'ru' ? 'Версия' : 'Version');
      await open(); // re-render: still exactly once
      await expect(line).toContainText(want);
      expect(await page.locator('#menu .ver-line [data-save-v]').count()).toBe(1);
      await line.scrollIntoViewIfNeeded();
      await page.waitForTimeout(300);
      await page.screenshot({ path: `docs/shots/liveops-save-version-${lang}-956x440.png` });
    } finally {
      await browser.close();
    }
  });
}
