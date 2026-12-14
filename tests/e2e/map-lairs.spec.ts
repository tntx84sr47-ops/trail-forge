/* eslint-disable @typescript-eslint/no-explicit-any */
import { test, expect } from '@playwright/test';
import { launch, tap } from './helpers/touch';

/**
 * MAP-LAIRS (COMBAT): the 5 open-world boss lairs on the world map (v2, adult and child) once the family reached their region, with their
 * state (wild / awake / calmed ×N / resting). 956x440 emulated touch. Shots: docs/shots/map-lairs-{v2,kid}-956x440.png.
 */
type Box = [number, number, number, number];
async function open(q: string, kid: boolean) {
  const { browser, page, cdp } = await launch({ width: 956, height: 440 }, q);
  await page.evaluate((k) => {
    const tf = (window as any).__tf;
    document.getElementById('tutSkip')?.click();
    if (tf.state.story) tf.state.story.card = null;
    if (k) tf.command({ type: 'setChildMode', on: true });
    const st = tf.state;
    st.discovered = [...(st.discovered ?? []), 'region:forest', 'region:ridge', 'region:lighthouse'];
    st.combat ??= {};
    st.combat.clock = 1000;
    st.combat.arenas = { ...(st.combat.arenas ?? {}), boss_white_elk: { wins: 2 }, boss_squall: { wins: 1, doneAt: 1000 - 100 } };
  }, kid);
  await page.waitForFunction(() => getComputedStyle(document.getElementById('mapV2Open')!).display !== 'none', null, { timeout: 20_000 });
  const ob = (await page.locator('#mapV2Open').boundingBox())!;
  await tap(cdp, { x: ob.x + ob.width / 2, y: ob.y + ob.height / 2 });
  await page.waitForFunction(() => !(document.getElementById('mapV2') as HTMLElement).hidden, null, { timeout: 10_000 });
  await page.waitForTimeout(1000);
  const d = await page.evaluate(() => {
    const c = document.getElementById('mapV2Canvas')!;
    return { lairs: c.dataset.lairs ?? '', labels: c.dataset.labelBoxes ?? '[]' };
  });
  return { browser, page, d };
}

test('MAP-LAIRS: open-world boss lairs on the v2 map and the kid map', async () => {
  test.setTimeout(240_000);
  let { browser, page, d } = await open('?world=2', false);
  console.log('MAP-LAIRS v2', JSON.stringify(d.lairs));
  const shown = new Map(d.lairs.split(';').filter(Boolean).map((s) => s.split(':') as [string, string]));
  expect(shown.size, 'all 5 lairs of the reached regions').toBe(5);
  expect(shown.get('boss_white_elk')).toBe('calmed');
  expect(shown.get('boss_squall')).toBe('resting');
  expect(shown.get('boss_breakwood')).toBe('wild');
  const labels = JSON.parse(d.labels) as Box[];
  const stats = await page.evaluate(() => (window as any).__tfB1?.mapLairs ?? null);
  console.log('MAP-LAIRS stats', JSON.stringify(stats), 'names', labels.length);
  await page.screenshot({ path: 'docs/shots/map-lairs-v2-956x440.png' });
  await browser.close();

  ({ browser, page, d } = await open('?world=2', true)); // a child on the v2 map (the v1 kid map frames camp, lake and villages only: no lair inside it)
  console.log('MAP-LAIRS kid', JSON.stringify(d.lairs));
  expect(d.lairs.split(';').filter(Boolean).length).toBe(5);
  await page.screenshot({ path: 'docs/shots/map-lairs-kid-956x440.png' });
  await browser.close();
});
