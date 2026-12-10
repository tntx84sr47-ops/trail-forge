/* eslint-disable @typescript-eslint/no-explicit-any */
import { test, expect } from '@playwright/test';
import { launch, tap } from './helpers/touch';

/**
 * WORLD W74 in the real client, world v2 maps:
 *  1) S-278c062: the toddler map shows a 🐴 at each village stable (the map drew no stables before);
 *  2) S-32ae847: on the kid map every short name that can be tapped for the full one (W73 doors, S-abd6077 villages)
 *     has a soft dotted underline; grown-ups' maps have neither.
 * QA: ?kid=toddler under webdriver = the toddler profile. 956x440 emulated touch (not an iPhone).
 * Shots: docs/shots/world-w74-toddler-stables-956x440.png, docs/shots/world-w74-kid-underlines-956x440.png.
 */
async function openMap(q: string, kid: boolean) {
  const { browser, page, cdp } = await launch({ width: 956, height: 440 }, q);
  await page.waitForTimeout(2500);
  await page.evaluate(() => {
    const tf = (window as any).__tf;
    document.getElementById('tutSkip')?.click();
    if (tf.state.story) tf.state.story.card = null;
    for (let i = 0; i < 5; i++) tf.tick(0.1); // the village stables are placed on the first ticks
  });
  if (kid) await page.waitForFunction(() => { const tf = (window as any).__tf; if (!tf.state.childMode) tf.command({ type: 'setChildMode', on: true }); return tf.state.childMode; }, null, { timeout: 20_000, polling: 500 });
  await page.waitForFunction(() => getComputedStyle(document.getElementById('mapV2Open')!).display !== 'none', null, { timeout: 20_000 });
  const ob = (await page.locator('#mapV2Open').boundingBox())!;
  await tap(cdp, { x: ob.x + ob.width / 2, y: ob.y + ob.height / 2 });
  await page.waitForFunction(() => !(document.getElementById('mapV2') as HTMLElement).hidden, null, { timeout: 10_000 });
  await page.waitForTimeout(1200);
  const d = await page.evaluate(() => {
    const c = document.getElementById('mapV2Canvas')!;
    const tf = (window as any).__tf;
    return {
      horses: c.dataset.stableHorses ?? '',
      stables: (tf.state.horseLife?.stables ?? []).map((s: any) => s.villageId),
      under: Number(c.dataset.tapUnderlines ?? 0),
      shortDoors: (c.dataset.doorShort ?? '').split(',').filter(Boolean).length,
      shortVillages: (c.dataset.villageShort ?? '').split(',').filter(Boolean).length,
    };
  });
  return { browser, page, d };
}

test('toddler map: a 🐴 at each village stable', async () => {
  test.setTimeout(240_000);
  const { browser, page, d } = await openMap('?world=2&kid=toddler', true);
  console.log('W74 toddler', JSON.stringify(d));
  expect(d.stables.length).toBeGreaterThan(0);
  const at = d.horses.split(';').filter(Boolean);
  expect(at.map((e) => e.split(':')[0]).sort()).toEqual([...d.stables].sort());
  for (const e of at) {
    const [x, y] = e.split(':')[1]!.split(',').map(Number);
    expect(x).toBeGreaterThan(0);
    expect(y).toBeGreaterThan(0);
    expect(Number(e.split(':')[2])).toBe(0); // the 🐴 covers no name, counter, arch or village
  }
  await page.screenshot({ path: 'docs/shots/world-w74-toddler-stables-956x440.png' });
  await browser.close();
});

test('kid map: dotted underline under every tappable short name; grown-ups: none, no 🐴', async () => {
  test.setTimeout(240_000);
  let { browser, page, d } = await openMap('?world=2', true);
  console.log('W74 kid', JSON.stringify(d));
  expect(d.under).toBeGreaterThan(0);
  expect(d.under).toBe(d.shortDoors + d.shortVillages);
  expect(d.horses.split(';').filter(Boolean).length).toBe(d.stables.length); // W78: a reader sees the stable 🐴 too (with free stalls)
  await page.screenshot({ path: 'docs/shots/world-w74-kid-underlines-956x440.png' });
  await browser.close();
  ({ browser, page, d } = await openMap('?world=2', false));
  console.log('W74 adult', JSON.stringify(d));
  expect(d.under).toBe(0);
  expect(d.horses).toBe('');
  await browser.close();
});
