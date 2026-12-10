/* eslint-disable @typescript-eslint/no-explicit-any */
import { test, expect } from '@playwright/test';
import { launch, tap } from './helpers/touch';
import { readFileSync } from 'node:fs';

/**
 * WORLD W76 in the real client, world v2 maps:
 *  1) S-9d9f295: on the toddler map a complete region's «🎉 n / n» pops (scale 1 → 1.3 → 1) once, the first time the
 *     map opens after it completes; a second look keeps it still (seen list per device);
 *  2) S-401bcbb: a reader (kid map) and grown-ups see the horse's name under the 🐴; the toddler gets the 🐴 alone.
 * QA: ?kid=toddler under webdriver = the toddler profile. 956x440 emulated touch (not an iPhone).
 * Shots: docs/shots/world-w76-toddler-region-pop-956x440.png, docs/shots/world-w76-map-horse-name-956x440.png.
 */
async function openMap(page: any, cdp: any) {
  await page.waitForFunction(() => getComputedStyle(document.getElementById('mapV2Open')!).display !== 'none', null, { timeout: 20_000 });
  const ob = (await page.locator('#mapV2Open').boundingBox())!;
  await tap(cdp, { x: ob.x + ob.width / 2, y: ob.y + ob.height / 2 });
  await page.waitForFunction(() => !(document.getElementById('mapV2') as HTMLElement).hidden, null, { timeout: 10_000 });
}
function prep(k: string[]) {
  const tf = (window as any).__tf;
  document.getElementById('tutSkip')?.click();
  if (tf.state.story) tf.state.story.card = null;
  if (k[0] !== 'adult') tf.command({ type: 'setChildMode', on: true });
  (tf.state.discovered ??= ['camp']).push(...k.slice(1));
  const st = tf.state;
  const p = st.player.position;
  let h = st.horses.find((x: any) => !x.tamed) ?? st.horses[0];
  if (!h) {
    st.horses.push({ id: 'e2e_h', x: p.x + 2, y: p.y, z: p.z + 1, yaw: 0, mounted: false, tamed: false });
    h = st.horses[st.horses.length - 1];
  }
  h.tamed = true;
  h.mounted = false;
  h.x = p.x + 40;
  h.z = p.z + 30;
}

test('toddler map: a complete region pops once, then stays still', async () => {
  test.setTimeout(240_000);
  const pack = JSON.parse(readFileSync('data/regions/forest.json', 'utf8'));
  const keys: string[] = pack.discoveries.filter((d: any) => d.claimPolicy === 'once_per_world').map((d: any) => `find:${d.id}`);
  const { browser, page, cdp } = await launch({ width: 956, height: 440 }, '?world=2&kid=toddler');
  await page.evaluate(prep, ['toddler', ...keys]);
  await page.evaluate(() => {
    localStorage.removeItem('tf.map.regionPop');
    (window as any).__pop = [];
    const c = document.getElementById('mapV2Canvas')!;
    new MutationObserver(() => (window as any).__pop.push(Number(c.dataset.regionPopScale ?? 1))).observe(c, { attributes: true, attributeFilter: ['data-region-pop-scale'] });
  });
  await openMap(page, cdp);
  await page.waitForFunction(() => (window as any).__pop.some((s: number) => s > 1.2), null, { timeout: 8000 });
  await page.screenshot({ path: 'docs/shots/world-w76-toddler-region-pop-956x440.png' });
  await page.waitForTimeout(1200);
  const d = await page.evaluate(() => ({ pop: document.getElementById('mapV2Canvas')!.dataset.regionPop, scales: (window as any).__pop as number[], seen: localStorage.getItem('tf.map.regionPop'), name: document.getElementById('mapV2Canvas')!.dataset.horseName }));
  console.log('W76 pop', JSON.stringify(d));
  expect(d.pop).toBe(pack.id);
  expect(Math.max(...d.scales)).toBeGreaterThan(1.2);
  expect(Math.max(...d.scales)).toBeLessThanOrEqual(1.3);
  expect(d.scales[d.scales.length - 1]).toBeLessThan(1.05); // settles back
  expect(d.seen).toContain(`:${pack.id}`);
  expect(d.name).toBe(''); // the toddler gets the 🐴 alone
  // a second look: no pop
  const cb = (await page.locator('#mapV2Close').boundingBox())!;
  await tap(cdp, { x: cb.x + cb.width / 2, y: cb.y + cb.height / 2 });
  await page.waitForFunction(() => (document.getElementById('mapV2') as HTMLElement).hidden, null, { timeout: 10_000 });
  await page.evaluate(() => {
    document.getElementById('mapV2Canvas')!.dataset.regionPop = '';
    (window as any).__pop = [];
  });
  await openMap(page, cdp);
  await page.waitForTimeout(1500);
  const again = await page.evaluate(() => ({ pop: document.getElementById('mapV2Canvas')!.dataset.regionPop, scales: (window as any).__pop as number[] }));
  console.log('W76 again', JSON.stringify(again));
  expect(again.pop).toBe('');
  expect(again.scales.filter((s) => s > 1.05).length).toBe(0);
  await browser.close();
});

test('kid and grown-up maps: the horse name under the 🐴', async () => {
  test.setTimeout(240_000);
  for (const who of ['kid', 'adult']) {
    const { browser, page, cdp } = await launch({ width: 956, height: 440 }, '?world=2');
    await page.evaluate(prep, [who]);
    await openMap(page, cdp);
    await page.waitForTimeout(1000);
    const name = await page.evaluate(() => document.getElementById('mapV2Canvas')!.dataset.horseName ?? '');
    console.log('W76 name', who, name);
    expect(name.length).toBeGreaterThan(1);
    if (who === 'kid') await page.screenshot({ path: 'docs/shots/world-w76-map-horse-name-956x440.png' });
    await browser.close();
  }
});
