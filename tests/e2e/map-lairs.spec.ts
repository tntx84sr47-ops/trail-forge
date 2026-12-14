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
  return { browser, page, d, cdp };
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

test('MAP-LAIRS-2: a child taps a lair → walks to just outside it; the lair shows on the minimap nearby', async () => {
  test.setTimeout(240_000);
  const { browser, page, cdp } = await open('?world=2', true);
  const pt = await page.evaluate(() => {
    const at = (window as any).__tfB1.mapLairs.at as Record<string, [number, number]>;
    const c = document.getElementById('mapV2Canvas')!;
    const r = c.getBoundingClientRect();
    const side = Math.max(200, Math.min(window.innerHeight - 28, window.innerWidth - 28));
    const [px, py] = at.boss_white_elk!;
    return { x: r.left + (px * r.width) / side, y: r.top + (py * r.height) / side };
  });
  await tap(cdp, pt);
  await page.waitForTimeout(400);
  const t = await page.evaluate(() => {
    const c = document.getElementById('mapV2Canvas')!;
    return { tap: c.dataset.tap ?? '', lair: (window as any).__tfB1.mapLairs.tap };
  });
  console.log('MAP-LAIRS-2 tap', JSON.stringify(t));
  expect(t.lair).toBe('boss_white_elk');
  const [tx, tz] = t.tap.split(',').map(Number);
  const d = Math.hypot(tx! - -815, tz! - -345);
  expect(d, 'stops outside the wake ring (radius + 14 m), about +6 m').toBeGreaterThan(46);
  expect(d).toBeLessThan(60);
  // minimap: stand 80 m from the elk lair
  await page.waitForTimeout(900); // the map closes after a walk tap
  const n = await page.evaluate(async () => {
    const tf = (window as any).__tf;
    tf.command({ type: 'setChildMode', on: false });
    const p = tf.state.player.position;
    p.x = -815 + 80; p.z = -345; p.y = tf.game.heightAt(p.x, p.z) + 0.1;
    await new Promise((r) => setTimeout(r, 1500));
    return { n: Number(document.getElementById('minimap')!.dataset.lairs ?? '0'), stat: (window as any).__tfB1.mapLairs.minimap };
  });
  console.log('MAP-LAIRS-2 minimap', JSON.stringify(n));
  expect(n.n).toBeGreaterThan(0);
  await page.screenshot({ path: 'docs/shots/map-lairs-minimap-956x440.png' });
  await browser.close();
});

test('MAP-LAIRS-3: an adult taps a lair → its card (name, state, best time) for 3 s', async () => {
  test.setTimeout(240_000);
  const { browser, page, cdp } = await open('?world=2', false);
  const pt = await page.evaluate(() => {
    (window as any).__tf.state.combat.arenas.boss_white_elk.best = 95;
    const at = (window as any).__tfB1.mapLairs.at as Record<string, [number, number]>;
    const c = document.getElementById('mapV2Canvas')!;
    const r = c.getBoundingClientRect();
    const side = Math.max(200, Math.min(window.innerHeight - 28, window.innerWidth - 28));
    const [px, py] = at.boss_white_elk!;
    return { x: r.left + (px * r.width) / side, y: r.top + (py * r.height) / side };
  });
  await tap(cdp, pt);
  await page.waitForTimeout(500);
  const c1 = await page.evaluate(() => ({ card: (window as any).__tfB1.mapLairs.card, lines: (window as any).__tfB1.mapLairs.cardLines, open: !(document.getElementById('mapV2') as HTMLElement).hidden }));
  console.log('MAP-LAIRS-3 card', JSON.stringify(c1));
  expect(c1.card).toBe('boss_white_elk');
  expect(c1.open, 'an adult tap does not close the map').toBe(true);
  expect(c1.lines.length).toBe(3);
  expect(c1.lines[2]).toMatch(/1:35/);
  await page.screenshot({ path: 'docs/shots/map-lairs-card-956x440.png' });
  await page.waitForTimeout(3600);
  const gone = await page.evaluate(() => (window as any).__tfB1.mapLairs.cardLines.length);
  expect(gone, 'the card closes by itself').toBe(0);
  await browser.close();
});
