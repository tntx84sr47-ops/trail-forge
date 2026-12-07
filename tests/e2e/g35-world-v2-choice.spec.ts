import { test, expect, chromium } from '@playwright/test';
import { mkdirSync, writeFileSync } from 'node:fs';
import { APP, SWIFT, centerOf, tap } from './helpers/touch';

/**
 * G35 / T-36 W7 client hook: the new-world screen offers "Big world v2" to adults only; the choice goes out as
 * createRoom {worldV: 2} and the room's version is remembered for the game boot. A scripted fake server stands in for the hub
 * (the hub part of W7 is not merged yet). Real touches, emulation (not a physical iPhone).
 */
test('G35: new-world screen sends worldV and remembers the room version', async () => {
  test.setTimeout(900_000);
  mkdirSync('docs/shots/g35', { recursive: true });
  const out: Record<string, unknown>[] = [];
  for (const lg of ['ru', 'en']) {
    const browser = await chromium.launch({ headless: true, args: SWIFT });
    const context = await browser.newContext({ viewport: { width: 844, height: 390 }, hasTouch: true, isMobile: true });
    await context.addInitScript((l) => { try { localStorage.setItem('tf.locale', l); } catch { /* ignore */ } }, lg);
    const page = await context.newPage();
    const sent: Record<string, unknown>[] = [];
    await page.routeWebSocket('**/tf-ws', (ws) => {
      ws.onMessage((raw) => {
        const m = JSON.parse(String(raw));
        sent.push(m);
        if (m.t === 'hello') ws.send(JSON.stringify({ t: 'welcome', token: 'tok', playerId: 'me', protocol: 2 }));
        if (m.t === 'createRoom') {
          ws.send(JSON.stringify({ t: 'room', room: { code: 'ABCDEF', name: m.name, mode: m.mode, host: 'me', map: m.map, seed: 77, worldV: m.worldV === 2 ? 2 : 1, filter: true, companions: { jacqueline: { controller: 'ai', playerId: null, firstLoginAt: null } }, members: [] } }));
        }
      });
    });
    const cdp = await context.newCDPSession(page);
    await page.goto(APP + '?title=1&gpu=1&server=ws://127.0.0.1:4999/tf-ws', { waitUntil: 'domcontentloaded' });
    const press = async (sel: string) => { await page.waitForSelector(sel, { state: 'visible', timeout: 90_000 }); await tap(cdp, await centerOf(page, sel)); await page.waitForTimeout(300); };
    await press('#st-new');
    await press('[data-preset="dad"]');
    await press('#age-ok'); // J1 #10: the age screen comes before the creator
    await page.waitForSelector('#cr-save', { timeout: 90_000 });
    await press('#cr-save');
    await page.waitForSelector('#wd-name', { timeout: 90_000 });
    const choice = await page.evaluate(() => [...document.querySelectorAll<HTMLElement>('[data-wv]')].map((b) => b.dataset.wv + ':' + b.textContent));
    expect(choice.map((c) => c.split(':')[0])).toEqual(['1', '2']);
    const v1On = await page.evaluate(() => document.querySelector('[data-wv="1"]')!.classList.contains('on'));
    expect(v1On).toBe(true);
    await page.evaluate(() => document.querySelector('[data-wv="2"]')!.scrollIntoView({ block: 'center' }));
    await press('[data-wv="2"]');
    await page.screenshot({ path: `docs/shots/g35/844x390-${lg}-new-world-v2.png` });
    await press('#wd-start');
    await expect.poll(() => sent.find((m) => m.t === 'createRoom'), { timeout: 60_000 }).toBeTruthy();
    const cr = sent.find((m) => m.t === 'createRoom')!;
    expect(cr.worldV).toBe(2);
    await expect.poll(() => page.evaluate(() => sessionStorage.getItem('tf_net_world')).catch(() => null), { timeout: 60_000 }).toContain('"worldV":2');
    out.push({ lang: lg, choice, createRoom: cr, status: 'PASS' });
    console.log('PASS', lg, JSON.stringify(choice), JSON.stringify(cr));
    await browser.close();
  }
  writeFileSync('docs/qa/g35-world-v2-choice.json', JSON.stringify({ emulation: true, physicalPhone: false, runs: out }, null, 2));
});
