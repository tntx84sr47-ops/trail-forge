/* eslint-disable @typescript-eslint/no-explicit-any */
import { test, expect, type Page } from '@playwright/test';
import { launch, tap } from './helpers/touch';

/**
 * WORLD W128 V1-WOODS-FOUND: on the family (v1) map, a named wood (W126) the family has not walked into yet shows a
 * quiet «?» badge instead of its name; once they walk in (the W127 arrival card), the map shows its name with a ✓.
 * 956x440 emulated touch, SwiftShader (a few frames a second here: long waits). Shot:
 * docs/shots/world-w128-v1-woods-found-before-956x440.png (a «?» badge) and …-found-956x440.png (after the arrival: «Oak Wood ✓»).
 */
type Wood = { id: string; name: [string, string]; x: number; z: number; cells: number };
const wl = (page: Page) => page.evaluate(() => ({ ...(window as any).__tfMapWoodland }));

async function openMap(page: Page, cdp: any, draws: number) {
  for (let i = 0; i < 6; i++) {
    await page.evaluate(() => document.querySelectorAll('button').forEach((b) => { if (/Skip all/.test(b.textContent ?? '')) (b as HTMLButtonElement).click(); }));
    const ob = (await page.locator('#mapV2Open').boundingBox())!;
    await tap(cdp, { x: ob.x + ob.width / 2, y: ob.y + ob.height / 2 });
    if (await page.waitForFunction(() => !(document.getElementById('mapV2') as HTMLElement).hidden, null, { timeout: 8_000 }).then(() => true, () => false)) break;
  }
  await page.waitForFunction(() => document.getElementById('mapV2Canvas')!.dataset.relief === '1', null, { timeout: 180_000, polling: 250 });
  await page.waitForFunction((d) => ((window as any).__tfMapWoodland?.draws ?? 0) > d, draws, { timeout: 60_000 });
  await page.waitForTimeout(800);
}

test('W128: the family map names only the woods the family has walked into', async () => {
  test.setTimeout(600_000);
  const { browser, page, cdp } = await launch({ width: 956, height: 440 }, '?world=1&bgfast=1&jac=0&lang=en&woodframe=0'); // W129 off: the view must not reframe between the two looks
  await page.evaluate(() => {
    const tf = (window as any).__tf;
    document.getElementById('tutSkip')?.click();
    const st = tf.state;
    setInterval(() => { st.quests.scenes.length = 0; if (st.story) st.story.card = null; st.dialog = null; st.weather = 'clear'; st.timeOfDay = 0.42; }, 100);
    document.querySelectorAll('.q1-scene,.q1-foot,#storyCard,#pwaHint').forEach((e) => e.remove());
  });
  expect(await page.evaluate(() => (window as any).__tf.state.worldV ?? 1)).toBe(1);
  await page.waitForFunction(() => ((window as any).__tfV1Country?.colliders() ?? 0) > 0, null, { timeout: 90_000 });
  await page.waitForFunction(() => (window as any).__tfMiniRelief?.ready === true, null, { timeout: 120_000, polling: 250 });
  await page.waitForFunction(() => getComputedStyle(document.getElementById('mapV2Open')!).display !== 'none', null, { timeout: 30_000 });

  // before: no wood reached, so every named wood on the map is a «?»
  await openMap(page, cdp, 0);
  const before = await wl(page);
  console.log('W128 before', JSON.stringify(before));
  expect(before.found).toEqual([]);
  expect(before.labels).toBe(0);
  expect(before.unknown).toBeGreaterThan(0);
  expect(before.shownIds.length).toBe(before.unknown);
  await page.screenshot({ path: 'docs/shots/world-w128-v1-woods-found-before-956x440.png' });

  // walk into the first wood the map shows (its densest cell): the W127 arrival card
  const woods: Wood[] = await page.evaluate(() => (window as any).__tfV1Woodland.named((window as any).__tf.state));
  const w = woods.find((x) => x.id === before.shownIds[0])!;
  expect(w).toBeTruthy();
  await page.evaluate(() => document.getElementById('mapV2Close')!.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true })));
  await page.waitForFunction(() => (document.getElementById('mapV2') as HTMLElement).hidden, null, { timeout: 10_000 });
  await page.evaluate(([x, z]) => {
    const tf = (window as any).__tf;
    const p = tf.state.player.position;
    p.x = x; p.z = z; p.y = tf.heightAt(x, z) + 0.1;
    tf.camAt(null);
  }, [w.x, w.z]);
  await page.waitForFunction((id) => (window as any).__tfRegionCard?.region === id && (window as any).__tfRegionCard?.shown === 'card', w.id, { timeout: 60_000, polling: 500 });

  // after: that wood is named with a ✓ on the map, the others stay «?»
  await openMap(page, cdp, before.draws);
  const after = await wl(page);
  console.log('W128 after', JSON.stringify(after));
  expect(after.found).toEqual([w.name[1]]);
  expect(after.labels).toBe(1);
  expect(after.unknown).toBe(before.unknown - 1);
  await page.screenshot({ path: 'docs/shots/world-w128-v1-woods-found-956x440.png' });
  await browser.close();
});
