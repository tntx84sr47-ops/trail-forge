import { test, expect, chromium, type Page } from '@playwright/test';
import { SWIFT, APP, tap, centerOf } from './helpers/touch';
import path from 'node:path';

/**
 * T-36 A4 — release rules on a real device flow (`?world=auto` = the rule a phone applies; automated browsers otherwise
 * keep v1 so the other lanes' suites stay on v1):
 *  1. a brand-new device boots a v2 world and saves it in the v2 slot;
 *  2. a device with a family v1 save keeps booting v1 and its progress;
 *  3. the host taps the minimap -> v1 map -> "The big world v2" (W31) -> card "The big world v2" -> "Open world v2" (real taps): a fresh v2 world;
 *     the family save is untouched;
 *  4. from the v2 map the host taps "Family world v1" and gets the family world back as it was.
 */
const VP = { width: 956, height: 440 };
type TF = { state: any }; // eslint-disable-line @typescript-eslint/no-explicit-any

async function boot(page: Page, query: string | null) {
  if (query !== null) await page.goto(APP + query, { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => !!(window as unknown as { __tf?: { goCamp?: unknown } }).__tf?.goCamp, null, { timeout: 90_000 });
  await page.waitForTimeout(2500); // autosave restore is async
  await page.evaluate(() => {
    const gate = document.getElementById('rotateGate');
    if (gate) (gate as HTMLElement).hidden = true;
    document.getElementById('hud')?.classList.remove('portrait-blocked');
    document.getElementById('tutSkip')?.click();
  });
  await page.addStyleTag({ content: '#q1-scene{display:none!important}' });
}
const st = (page: Page) =>
  page.evaluate(() => {
    const s = (window as unknown as { __tf: TF }).__tf.state;
    return { worldV: (s.worldV ?? 1) as number, score: s.captureScore as number };
  });
/** Flush the autosave the way backgrounding the app does (pagehide -> localStorage mirror + IndexedDB). */
const flush = async (page: Page) => {
  await page.evaluate(() => window.dispatchEvent(new Event('pagehide')));
  await page.waitForTimeout(300);
};
const slot = (page: Page, key: string) => page.evaluate((k) => localStorage.getItem(k), key);

test('world2-a4: new device -> v2; family v1 world stays v1; host switches to v2 and back by real taps', async () => {
  test.setTimeout(300_000);
  const browser = await chromium.launch({ headless: true, args: SWIFT });
  const mod = '/@fs' + path.resolve('shared/save.ts');
  const decode = (page: Page, raw: string | null) =>
    page.evaluate(
      async ([mod, raw]) => {
        const { deserializeSave } = await import(/* @vite-ignore */ mod as string);
        const code = raw ? (JSON.parse(raw as string) as { code: string }).code : '';
        const b = code ? deserializeSave(code) : null;
        return b ? { worldV: b.worldV ?? 1, score: b.score } : null;
      },
      [mod, raw] as const,
    );

  // 1) brand-new device
  {
    const ctx = await browser.newContext({ viewport: VP, hasTouch: true, isMobile: true });
    const page = await ctx.newPage();
    await boot(page, '?world=auto');
    expect((await st(page)).worldV).toBe(2);
    await flush(page);
    expect(await slot(page, 'tf.worldV.last')).toBe('2');
    expect((await decode(page, await slot(page, 'tf.autosave.v2')))?.worldV).toBe(2);
    expect(await slot(page, 'tf.autosave.v1')).toBeNull();
    await ctx.close();
  }

  // 2) a family device: a v1 world with progress
  const ctx = await browser.newContext({ viewport: VP, hasTouch: true, isMobile: true });
  const page = await ctx.newPage();
  await boot(page, '?world=1');
  await page.evaluate(() => ((window as unknown as { __tf: TF }).__tf.state.captureScore = 777));
  await flush(page);
  // the device forgets the last version (as before this update): the family save alone decides
  await page.evaluate(() => localStorage.removeItem('tf.worldV.last'));
  await boot(page, '?world=auto');
  expect(await st(page)).toEqual({ worldV: 1, score: 777 });

  // 3) host: minimap -> card -> open world v2 (real taps)
  const cdp = await ctx.newCDPSession(page); // stays attached across the reloads below
  await page.waitForTimeout(600);
  await tap(cdp, await centerOf(page, '#minimapWrap'));
  await page.waitForTimeout(600);
  // W31: the host's v1 map opens first; its "The big world v2" button shows the switch card
  expect(await page.evaluate(() => getComputedStyle(document.getElementById('mapV1ToV2')!).display)).not.toBe('none');
  await page.screenshot({ path: 'docs/shots/world-w31-adult-v1-map.png' });
  await tap(cdp, await centerOf(page, '#mapV1ToV2'));
  await page.waitForTimeout(600);
  expect(await page.evaluate(() => getComputedStyle(document.getElementById('mapV2Switch')!).display)).toBe('block');
  await page.screenshot({ path: 'docs/shots/world2-a4-switch.png' });
  await Promise.all([page.waitForNavigation({ waitUntil: 'domcontentloaded' }), tap(cdp, await centerOf(page, '#mapV2Go'))]);
  await boot(page, null);
  const v2 = await st(page);
  expect(v2.worldV).toBe(2);
  expect(v2.score).not.toBe(777);
  await flush(page);
  const fam = await decode(page, await slot(page, 'tf.autosave.v1'));
  expect(fam).toEqual({ worldV: 1, score: 777 }); // family save untouched
  expect((await decode(page, await slot(page, 'tf.autosave.v2')))?.worldV).toBe(2);

  // 4) v2 map -> "Family world v1"
  await tap(cdp, await centerOf(page, '#minimapWrap'));
  await page.waitForTimeout(800);
  await page.screenshot({ path: 'docs/shots/world2-a4-map-v2.png' });
  await Promise.all([page.waitForNavigation({ waitUntil: 'domcontentloaded' }), tap(cdp, await centerOf(page, '#mapV2ToV1'))]);
  await boot(page, null);
  expect(await st(page)).toEqual({ worldV: 1, score: 777 });
  await browser.close();
});
