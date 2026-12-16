/* eslint-disable @typescript-eslint/no-explicit-any */
import { test, expect, type Page } from '@playwright/test';
import { launch, tap } from './helpers/touch';

/**
 * WORLD W129 V1-WOOD-FRAME: the family (v1) map's default view also frames the nearest named wood not reached yet, so a
 * «?» (W128) is always on the map to go and explore. On the test seed the nearest (Oak Wood) is already in the old
 * view; once it is found the next one (Deer Grove, ~490 m out) used to be off the map — now the view takes it in.
 * 956x440 emulated touch, SwiftShader. Shot: docs/shots/world-w129-v1-wood-frame-956x440.png («Oak Wood ✓» and the next «?»).
 */
async function openMap(page: Page, cdp: any) {
  for (let i = 0; i < 6; i++) {
    await page.evaluate(() => document.querySelectorAll('button').forEach((b) => { if (/Skip all/.test(b.textContent ?? '')) (b as HTMLButtonElement).click(); }));
    const ob = (await page.locator('#mapV2Open').boundingBox())!;
    await tap(cdp, { x: ob.x + ob.width / 2, y: ob.y + ob.height / 2 });
    if (await page.waitForFunction(() => !(document.getElementById('mapV2') as HTMLElement).hidden, null, { timeout: 8_000 }).then(() => true, () => false)) break;
  }
  await page.waitForFunction(() => document.getElementById('mapV2Canvas')!.dataset.relief === '1', null, { timeout: 180_000, polling: 250 });
  await page.waitForFunction(() => ((window as any).__tfMapWoodland?.draws ?? 0) > 0, null, { timeout: 60_000 });
  await page.waitForTimeout(800);
}

test('W129: the family map frames the nearest wood still to find', async () => {
  test.setTimeout(420_000);
  const { browser, page, cdp } = await launch({ width: 956, height: 440 }, '?world=1&bgfast=1&jac=0&lang=en');
  await page.evaluate(() => {
    const tf = (window as any).__tf;
    document.getElementById('tutSkip')?.click();
    const st = tf.state;
    setInterval(() => { st.quests.scenes.length = 0; if (st.story) st.story.card = null; st.dialog = null; }, 100);
    document.querySelectorAll('.q1-scene,.q1-foot,#storyCard,#pwaHint').forEach((e) => e.remove());
  });
  expect(await page.evaluate(() => (window as any).__tf.state.worldV ?? 1)).toBe(1);
  await page.waitForFunction(() => ((window as any).__tfV1Country?.colliders() ?? 0) > 0, null, { timeout: 90_000 });
  await page.waitForFunction(() => (window as any).__tfMiniRelief?.ready === true, null, { timeout: 120_000, polling: 250 });
  await page.waitForFunction(() => getComputedStyle(document.getElementById('mapV2Open')!).display !== 'none', null, { timeout: 30_000 });

  // the family has already found the nearest wood (the W127 arrival memory on this device): the next is to be framed
  const pick = await page.evaluate(() => {
    const st = (window as any).__tf.state;
    const W = (window as any).__tfV1Woodland;
    const first = W.toFind(st);
    localStorage.setItem(`tf.v1woods.${st.seed}`, JSON.stringify([first]));
    return { first, next: W.toFind(st), named: W.named(st).map((w: any) => [w.id, Math.round(Math.hypot(w.x - st.camp.x, w.z - st.camp.z))]) };
  });
  console.log('W129 pick', JSON.stringify(pick));
  expect(pick.first).toBeTruthy();
  expect(pick.next).toBeTruthy();
  expect(pick.next).not.toBe(pick.first);

  await openMap(page, cdp);
  const wl = await page.evaluate(() => ({ ...(window as any).__tfMapWoodland, half: Number(document.getElementById('mapV2Canvas')!.dataset.half) }));
  console.log('W129 map', JSON.stringify(wl));
  expect(wl.shownIds).toContain(pick.next); // its «?» is on the map
  expect(wl.shownIds).toContain(pick.first); // and the found one stays in view, named
  expect(wl.found.length).toBe(1);
  expect(wl.unknown).toBeGreaterThan(0);
  await page.screenshot({ path: 'docs/shots/world-w129-v1-wood-frame-956x440.png' });
  await browser.close();
});
