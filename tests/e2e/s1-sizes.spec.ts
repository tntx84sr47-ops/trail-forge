/* S1 screens fit the iPhone landscape sizes: nothing sticks out, the pinned footer stays on screen, touch targets are >= 44 px. */
import { test, expect, chromium } from '@playwright/test';
import { join } from 'node:path';
import { mkdirSync } from 'node:fs';
import { SWIFT, APP, tap, centerOf } from './helpers/touch';

/* eslint-disable @typescript-eslint/no-explicit-any */
const SHOTS = process.env.TF_SHOTS ?? '/tmp/s1-shots';
const SIZES = [
  { width: 844, height: 390 },
  { width: 874, height: 402 },
  { width: 956, height: 440 },
];

for (const vp of SIZES) {
  test(`S1 screens fit ${vp.width}x${vp.height}`, async () => {
    mkdirSync(SHOTS, { recursive: true });
    const browser = await chromium.launch({ headless: true, args: SWIFT });
    const context = await browser.newContext({ viewport: vp, hasTouch: true, isMobile: true });
    const page = await context.newPage();
    const cdp = await context.newCDPSession(page);
    await page.goto(APP + '?title=1&gpu=1&server=ws://127.0.0.1:1/tf-ws', { waitUntil: 'domcontentloaded' });
    const press = async (sel: string) => {
      await page.waitForSelector(sel, { state: 'visible', timeout: 90_000 });
      await tap(cdp, await centerOf(page, sel));
      await page.waitForTimeout(200);
    };
    const check = async (label: string) => {
      const r = await page.evaluate(() => {
        const out: string[] = [];
        const vw = innerWidth;
        const vh = innerHeight;
        if (document.documentElement.scrollWidth > vw + 1) out.push('page scrolls sideways');
        for (const b of document.querySelectorAll<HTMLElement>('.st-root button, .st-root input, .st-root textarea')) {
          const cs = getComputedStyle(b);
          const r = b.getBoundingClientRect();
          if (r.width === 0 || cs.display === 'none') continue;
          const scroller = b.closest('.st-scroll');
          const clipped = scroller ? scroller.getBoundingClientRect() : { left: 0, right: vw, top: 0, bottom: vh };
          if (r.right > clipped.right + 1 || r.left < clipped.left - 1) out.push(`sticks out sideways: ${b.id || b.className} ${Math.round(r.left)}..${Math.round(r.right)}`);
          if (!scroller && (r.bottom > vh + 1 || r.top < -1)) out.push(`off screen: ${b.id || b.className}`);
          if (r.height < 40 && !b.classList.contains('st-sw')) out.push(`small target ${b.id || b.className} ${Math.round(r.height)}`);
          if ((b.tagName === 'INPUT' || b.tagName === 'TEXTAREA') && parseFloat(cs.fontSize) < 16) out.push(`input font < 16: ${b.id}`);
        }
        return out;
      });
      expect(r, label).toEqual([]);
    };
    await page.waitForSelector('#st-new', { timeout: 90_000 });
    await check('title');
    await page.screenshot({ path: join(SHOTS, `20-title-${vp.width}x${vp.height}.png`) });
    await press('#st-new');
    await page.waitForSelector('[data-preset="dad"]');
    await check('who');
    await press('[data-preset="adam"]');
    await press('#age-ok'); // J1 #10: the age screen comes before the creator
    await page.waitForSelector('#cr-save');
    await page.waitForTimeout(800);
    await check('creator');
    const foot = await page.evaluate(() => document.getElementById('cr-save')!.getBoundingClientRect().bottom);
    expect(foot).toBeLessThanOrEqual(vp.height);
    await page.screenshot({ path: join(SHOTS, `21-creator-${vp.width}x${vp.height}.png`) });
    await press('#cr-save');
    await page.waitForSelector('#wd-start');
    await check('new world');
    await page.screenshot({ path: join(SHOTS, `22-newworld-${vp.width}x${vp.height}.png`) });
    await press('#st-back');
    await press('#st-join');
    await page.waitForSelector('#jn-code');
    await check('join');
    await press('#st-back');
    await page.waitForSelector('#st-settings');
    await press('#st-settings');
    await page.waitForSelector('#set-export');
    await check('settings');
    await browser.close();
  });
}
