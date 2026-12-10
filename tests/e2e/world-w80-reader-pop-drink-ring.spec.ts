/* eslint-disable @typescript-eslint/no-explicit-any */
import { test, expect } from '@playwright/test';
import { launch, tap } from './helpers/touch';
import { readFileSync } from 'node:fs';

/**
 * WORLD W80 in the real client, world v2 kid (reader) map:
 *  1) S-676a314: «Finds n / N» pops once (1 → 1.3 → 1) when n rose since the last look; a second look stays still;
 *     one more find → it pops again;
 *  2) S-f36a67d: while «💧 Go drink» shows, the spring it walks to has a breathing blue ring.
 * 956x440 emulated touch (not an iPhone). Shots: docs/shots/world-w80-reader-finds-pop-956x440.png, docs/shots/world-w80-drink-ring-956x440.png.
 */
const pack = JSON.parse(readFileSync('data/regions/forest.json', 'utf8'));
const keys: string[] = pack.discoveries.filter((d: any) => d.claimPolicy === 'once_per_world').map((d: any) => `find:${d.id}`);

async function boot(q: string, thirst?: number) {
  const { browser, page, cdp } = await launch({ width: 956, height: 440 }, q);
  await page.evaluate((t) => {
    const tf = (window as any).__tf;
    document.getElementById('tutSkip')?.click();
    if (tf.state.story) tf.state.story.card = null;
    if (t !== null) tf.state.vitals.thirst = t;
    localStorage.removeItem('tf.map.regionPop');
  }, thirst ?? null);
  await page.waitForFunction(() => { const tf = (window as any).__tf; if (!tf.state.childMode) tf.command({ type: 'setChildMode', on: true }); return tf.state.childMode; }, null, { timeout: 20_000, polling: 500 });
  return { browser, page, cdp };
}
async function look(page: any, cdp: any, add: string[]) {
  await page.evaluate((k: string[]) => {
    const tf = (window as any).__tf;
    (tf.state.discovered ??= ['camp']).push(...k);
    (window as any).__pop = [];
    const c = document.getElementById('mapV2Canvas')!;
    c.dataset.regionPop = '';
    (window as any).__obs?.disconnect();
    (window as any).__obs = new MutationObserver(() => (window as any).__pop.push(Number(c.dataset.regionPopScale ?? 1)));
    (window as any).__obs.observe(c, { attributes: true, attributeFilter: ['data-region-pop-scale'] });
  }, add);
  await page.waitForFunction(() => getComputedStyle(document.getElementById('mapV2Open')!).display !== 'none', null, { timeout: 20_000 });
  const ob = (await page.locator('#mapV2Open').boundingBox())!;
  await tap(cdp, { x: ob.x + ob.width / 2, y: ob.y + ob.height / 2 });
  await page.waitForFunction(() => !(document.getElementById('mapV2') as HTMLElement).hidden, null, { timeout: 10_000 });
}
async function shut(page: any, cdp: any) {
  const cb = (await page.locator('#mapV2Close').boundingBox())!;
  await tap(cdp, { x: cb.x + cb.width / 2, y: cb.y + cb.height / 2 });
  await page.waitForFunction(() => (document.getElementById('mapV2') as HTMLElement).hidden, null, { timeout: 10_000 });
}
const state = (page: any) => page.evaluate(() => ({ pop: document.getElementById('mapV2Canvas')!.dataset.regionPop ?? '', max: Math.max(1, ...((window as any).__pop as number[])), texts: document.getElementById('mapV2Canvas')!.dataset.findTexts }));

test('reader map: a risen «Finds n / N» pops once, again after one more find', async () => {
  test.setTimeout(240_000);
  const { browser, page, cdp } = await boot('?world=2&lang=en', 90);
  await look(page, cdp, keys.slice(0, 2));
  await page.waitForFunction(() => (window as any).__pop.some((s: number) => s > 1.1), null, { timeout: 8000 });
  await page.screenshot({ path: 'docs/shots/world-w80-reader-finds-pop-956x440.png' });
  await page.waitForTimeout(1000);
  let s = await state(page);
  console.log('W80 first', JSON.stringify(s));
  expect(s.pop).toBe(pack.id);
  expect(s.max).toBeGreaterThan(1.1);
  await shut(page, cdp);
  await look(page, cdp, []);
  await page.waitForTimeout(1500);
  s = await state(page);
  console.log('W80 again', JSON.stringify(s));
  expect(s.pop).toBe('');
  expect(s.max).toBeLessThan(1.05);
  await shut(page, cdp);
  await look(page, cdp, keys.slice(2, 3));
  await page.waitForFunction(() => (window as any).__pop.some((s: number) => s > 1.1), null, { timeout: 8000 });
  s = await state(page);
  console.log('W80 one more', JSON.stringify(s));
  expect(s.pop).toBe(pack.id);
  await browser.close();
});

test('kid map: the spring «Go drink» walks to has a ring', async () => {
  test.setTimeout(240_000);
  const { browser, page, cdp } = await boot('?world=2&lang=en', 10);
  await look(page, cdp, []);
  await page.waitForTimeout(1200);
  const d = await page.evaluate(() => ({ drink: document.getElementById('mapV2Canvas')!.dataset.drink, ring: document.getElementById('mapV2Canvas')!.dataset.drinkRing }));
  console.log('W80 drink', JSON.stringify(d));
  expect(d.drink).not.toBe('');
  expect(d.ring).toMatch(/^\d+,\d+$/);
  await page.screenshot({ path: 'docs/shots/world-w80-drink-ring-956x440.png' });
  await browser.close();
});
