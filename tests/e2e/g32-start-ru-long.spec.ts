import { test } from '@playwright/test';
import { chromium } from '@playwright/test';
import { mkdirSync, writeFileSync } from 'node:fs';
import { APP, SWIFT, centerOf, swipe, tap } from './helpers/touch';

/**
 * G32: title, who is playing, creator, new world, join and settings in EN and RU at the three phone sizes with real touches,
 * worst-case input (16-character name, 24-character world name, 6-character code), a check at every screen that nothing sticks out
 * and the footer is on screen, and a real touch scroll to the bottom of every scrollable screen. Emulation, not a physical iPhone.
 */
const SIZES = [{ width: 956, height: 440 }, { width: 874, height: 402 }, { width: 844, height: 390 }];
type Row = { vp: string; lang: string; screen: string; check: string; status: 'PASS' | 'FAIL'; note?: string };
const rows: Row[] = [];

test('G32: start screens EN/RU worst-case input', async () => {
  test.setTimeout(3_000_000);
  mkdirSync('docs/shots/g32', { recursive: true });
  for (const vp of process.env.G32_ONE ? SIZES.slice(0, 1) : SIZES) for (const lg of ['en', 'ru']) {
    const tag = `${vp.width}x${vp.height}`;
    const browser = await chromium.launch({ headless: true, args: SWIFT });
    const context = await browser.newContext({ viewport: vp, hasTouch: true, isMobile: true });
    await context.addInitScript((l) => { try { localStorage.setItem('tf.locale', l); } catch { /* ignore */ } }, lg);
    const page = await context.newPage();
    const cdp = await context.newCDPSession(page);
    await page.goto(APP + '?title=1&gpu=1&server=ws://127.0.0.1:1/tf-ws', { waitUntil: 'domcontentloaded' });
    const press = async (sel: string) => {
      await page.waitForSelector(sel, { state: 'visible', timeout: 90_000 });
      await tap(cdp, await centerOf(page, sel));
      await page.waitForTimeout(300);
    };
    const check = async (screen: string, ready: string) => {
      const rec = (check: string, ok: boolean, note?: string) => { rows.push({ vp: tag, lang: lg, screen, check, status: ok ? 'PASS' : 'FAIL', note }); console.log(`${ok ? 'PASS' : 'FAIL'} ${tag} ${lg} ${screen} ${check}${note ? ' :: ' + note : ''}`); };
      await page.waitForSelector(ready, { timeout: 90_000 });
      await page.waitForTimeout(700);
      const r = await page.evaluate(() => {
        const out: string[] = [];
        const vw = innerWidth, vh = innerHeight;
        if (document.documentElement.scrollWidth > vw + 1) out.push('page scrolls sideways');
        for (const b of document.querySelectorAll<HTMLElement>('.st-root button, .st-root input, .st-root textarea, .st-root h1, .st-root p, .st-root label')) {
          const cs = getComputedStyle(b); const rc = b.getBoundingClientRect();
          if (rc.width === 0 || cs.display === 'none') continue;
          const sc = b.closest('.st-scroll'); const cl = sc ? sc.getBoundingClientRect() : { left: 0, right: vw, top: 0, bottom: vh };
          if (rc.right > cl.right + 1 || rc.left < cl.left - 1) out.push(`sideways ${b.id || b.className || b.tagName} ${Math.round(rc.left)}..${Math.round(rc.right)}`);
          if (!sc && ['BUTTON', 'INPUT'].includes(b.tagName) && (rc.bottom > vh + 1 || rc.top < -1)) out.push(`off screen ${b.id || b.className}`);
          if (['BUTTON', 'INPUT'].includes(b.tagName) && rc.height < 40 && !b.classList.contains('st-sw')) out.push(`small ${b.id || b.className} ${Math.round(rc.height)}`);
          if (b.scrollWidth > b.clientWidth + 2 && ['BUTTON', 'H1', 'LABEL'].includes(b.tagName) && cs.overflowX !== 'visible') out.push(`text clipped ${b.id || b.textContent?.slice(0, 20)}`);
        }
        return out;
      });
      rec('fits, nothing sticks out, targets >= 40px', r.length === 0, r.join('; '));
      const sc = await page.evaluate(() => {
        const e = [...document.querySelectorAll<HTMLElement>('.st-scroll, .st-screen')].find((x) => x.scrollHeight > x.clientHeight + 4 && ['auto', 'scroll'].includes(getComputedStyle(x).overflowY));
        if (!e) return null; e.setAttribute('data-g32-sc', '1'); const b = e.getBoundingClientRect(); return { x: b.left + b.width / 2, top: b.top, h: b.height };
      });
      if (sc) {
        const left = () => page.evaluate(() => { const e = document.querySelector('[data-g32-sc]') as HTMLElement; return e.scrollHeight - e.clientHeight - e.scrollTop; });
        for (let i = 0; i < 12 && (await left()) > 2; i++) { await swipe(cdp, { x: sc.x, y: sc.top + sc.h - 14 }, { x: sc.x, y: sc.top + 14 }, 8); await page.waitForTimeout(80); }
        const l = await left();
        rec('touch scroll reaches the bottom', l <= 2, `left=${Math.round(l)}`);
        const foot = await page.evaluate(() => { const b = [...document.querySelectorAll<HTMLElement>('.st-root button')].filter((x) => x.getBoundingClientRect().width > 0).map((x) => x.getBoundingClientRect().bottom); return b.length ? Math.max(...b) : 0; });
        rec('last button on screen after scroll', foot <= vp.height + 1, `bottom=${Math.round(foot)}`);
        await page.evaluate(() => { const e = document.querySelector('[data-g32-sc]') as HTMLElement; e.scrollTop = 0; e.removeAttribute('data-g32-sc'); });
      }
      await page.screenshot({ path: `docs/shots/g32/${tag}-${lg}-${screen}.png` });
    };
    await check('title', '#st-new');
    await press('#st-new');
    await check('who', '[data-preset="dad"]');
    await press('[data-preset="other"]');
    await press('#age-ok'); // J1 #10: the age screen comes before the creator
    await page.waitForSelector('#cr-name', { timeout: 90_000 });
    await page.fill('#cr-name', 'Aleksandrovich-XL'.slice(0, 16));
    await check('creator', '#cr-save');
    await press('#cr-save');
    await page.waitForSelector('#wd-name', { timeout: 90_000 });
    await page.fill('#wd-name', 'ЩЩЩЩЩЩЩЩЩЩЩЩ WWWWWWWWWWWW');
    await check('new world', '#wd-start');
    await press('#st-back');
    await press('#st-join');
    await page.waitForSelector('#jn-code');
    await page.fill('#jn-code', 'WWWWWW');
    await check('join', '#jn-code');
    await press('#st-back');
    await press('#st-settings');
    await check('settings', '#set-export');
    await browser.close();
    writeFileSync('docs/qa/g32-start-screens.json', JSON.stringify({ emulation: 'Playwright Chromium SwiftShader', physicalPhone: false, rows }, null, 2));
  }
});
