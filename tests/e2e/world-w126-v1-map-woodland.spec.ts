/* eslint-disable @typescript-eslint/no-explicit-any */
import { test, expect } from '@playwright/test';
import { launch, tap } from './helpers/touch';

/**
 * WORLD W126 V1-MAP-WOODLAND: the family (v1) map draws small tree symbols over each real wood (the planted v1
 * trees) and names the biggest woods, in RU and EN. 956x440 emulated touch (software GL: the smallest forest budget).
 * Shots: docs/shots/world-w126-v1-map-woodland-956x440.png (EN), …-ru-… (RU).
 */
async function openMap(q: string) {
  const { browser, page, cdp } = await launch({ width: 956, height: 440 }, `?world=1&bgfast=1${q}`);
  await page.evaluate(() => {
    const tf = (window as any).__tf;
    document.getElementById('tutSkip')?.click();
    if (tf.state.story) tf.state.story.card = null;
    document.querySelectorAll('.q1-scene,.q1-foot,#storyCard,#tf-region-card,#pwaHint').forEach((e) => e.remove());
  });
  expect(await page.evaluate(() => (window as any).__tf.state.worldV ?? 1)).toBe(1);
  // the map is drawn once the forest stands (the woods it shows are the planted trees)
  await page.waitForFunction(() => ((window as any).__tfV1Country?.colliders() ?? 0) > 0, null, { timeout: 90_000 });
  await page.waitForFunction(() => (window as any).__tfMiniRelief?.ready === true, null, { timeout: 120_000, polling: 250 });
  await page.waitForFunction(() => getComputedStyle(document.getElementById('mapV2Open')!).display !== 'none', null, { timeout: 30_000 });
  for (let i = 0; i < 6; i++) {
    await page.evaluate(() => document.querySelectorAll('button').forEach((b) => { if (/Skip all/.test(b.textContent ?? '')) (b as HTMLButtonElement).click(); }));
    const ob = (await page.locator('#mapV2Open').boundingBox())!;
    await tap(cdp, { x: ob.x + ob.width / 2, y: ob.y + ob.height / 2 });
    if (await page.waitForFunction(() => !(document.getElementById('mapV2') as HTMLElement).hidden, null, { timeout: 8_000 }).then(() => true, () => false)) break;
  }
  await page.waitForFunction(() => document.getElementById('mapV2Canvas')!.dataset.relief === '1', null, { timeout: 180_000, polling: 250 });
  await page.waitForTimeout(800);
  await page.waitForFunction(() => ((window as any).__tfMapWoodland?.draws ?? 0) > 0, null, { timeout: 30_000 });
  const wl = await page.evaluate(() => ({ ...(window as any).__tfMapWoodland }));
  return { browser, page, wl };
}

test('W126: the family map names its woods and draws tree symbols over them', async () => {
  test.setTimeout(420_000);
  const en = await openMap("&lang=en&woodsfound=0"); // W128: every name shown (before the found-woods view)
  console.log('W126 EN', JSON.stringify(en.wl));
  expect(en.wl.woods).toBeGreaterThan(0);
  expect(en.wl.glyphs).toBeGreaterThan(10);
  expect(en.wl.named.length).toBeGreaterThan(0);
  expect(en.wl.labels).toBeGreaterThan(0);
  for (const n of en.wl.named) expect(n).toMatch(/^[A-Za-z ]+$/);
  await en.page.screenshot({ path: 'docs/shots/world-w126-v1-map-woodland-956x440.png' });
  await en.browser.close();
  const ru = await openMap("&lang=ru&woodsfound=0");
  console.log('W126 RU', JSON.stringify(ru.wl));
  expect(ru.wl.named.length).toBe(en.wl.named.length);
  for (const n of ru.wl.named) expect(n).toMatch(/^[А-Яа-яЁё ]+$/);
  await ru.page.screenshot({ path: 'docs/shots/world-w126-v1-map-woodland-ru-956x440.png' });
  await ru.browser.close();
});
