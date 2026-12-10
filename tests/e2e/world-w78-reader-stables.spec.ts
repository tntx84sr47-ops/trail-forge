/* eslint-disable @typescript-eslint/no-explicit-any */
import { test, expect } from '@playwright/test';
import { launch, tap } from './helpers/touch';

/**
 * WORLD W78 in the real client, world v2 maps:
 *  1) S-d6cf770 + S-497d288: the kid (reader) map shows a 🐴 at each stable with its free stalls in a green pill; a tap
 *     shows «Meadow village stable · n of N stalls free» for 2 s and starts no walk;
 *  2) S-20d2757: on the toddler map the 🐴 of the stable where the family horse stands pulses (a gold ring).
 * QA: ?kid=toddler under webdriver = the toddler profile. 956x440 emulated touch (not an iPhone).
 * Shots: docs/shots/world-w78-reader-stable-card-956x440.png, docs/shots/world-w78-toddler-stable-pulse-956x440.png.
 */
async function openMap(q: string, stableHorse: boolean) {
  const { browser, page, cdp } = await launch({ width: 956, height: 440 }, q);
  await page.waitForTimeout(2500);
  await page.evaluate((sh) => {
    const tf = (window as any).__tf;
    document.getElementById('tutSkip')?.click();
    if (tf.state.story) tf.state.story.card = null;
    for (let i = 0; i < 5; i++) tf.tick(0.1); // the village stables are placed on the first ticks
    if (sh) {
      // the family horse in the first stable (horse-life ids[].stable, as the stable panel does it)
      const st = tf.state;
      const s = st.horseLife.stables[0];
      let h = st.horses.find((x: any) => !x.tamed) ?? st.horses[0];
      h.tamed = true;
      h.mounted = false;
      h.x = s.x;
      h.z = s.z;
      st.horseLife.ids[h.id] = { ...(st.horseLife.ids[h.id] ?? {}), stable: s.id };
    }
  }, stableHorse);
  await page.waitForFunction(() => { const tf = (window as any).__tf; if (!tf.state.childMode) tf.command({ type: 'setChildMode', on: true }); return tf.state.childMode; }, null, { timeout: 20_000, polling: 500 });
  await page.waitForFunction(() => getComputedStyle(document.getElementById('mapV2Open')!).display !== 'none', null, { timeout: 20_000 });
  const ob = (await page.locator('#mapV2Open').boundingBox())!;
  await tap(cdp, { x: ob.x + ob.width / 2, y: ob.y + ob.height / 2 });
  await page.waitForFunction(() => !(document.getElementById('mapV2') as HTMLElement).hidden, null, { timeout: 10_000 });
  await page.waitForTimeout(1200);
  const d = await page.evaluate(() => {
    const c = document.getElementById('mapV2Canvas')!;
    const r = c.getBoundingClientRect();
    const tf = (window as any).__tf;
    return { horses: c.dataset.stableHorses ?? '', stables: (tf.state.horseLife?.stables ?? []).map((s: any) => ({ id: s.villageId, cap: s.cap })), r: [r.left, r.top, r.width], tap: c.dataset.tap ?? '' };
  });
  return { browser, page, cdp, d };
}
const side = Math.max(200, Math.min(440 - 28, 956 - 28));

test('reader map: stable 🐴 with free stalls; tap = name card, no walk', async () => {
  test.setTimeout(240_000);
  const { browser, page, cdp, d } = await openMap('?world=2&lang=en', false);
  console.log('W78 reader', JSON.stringify(d));
  const at = d.horses.split(';').filter(Boolean);
  expect(at.map((e) => e.split(':')[0]).sort()).toEqual(d.stables.map((s: any) => s.id).sort());
  for (const e of at) {
    const [id, , cov, free] = e.split(':');
    expect(Number(cov)).toBe(0);
    expect(Number(free)).toBe(d.stables.find((s: any) => s.id === id).cap); // empty stables: every stall free
  }
  const [id, xy] = at[0]!.split(':');
  const [hx, hy] = xy!.split(',').map(Number);
  const k = d.r[2] / side;
  await tap(cdp, { x: d.r[0] + hx! * k, y: d.r[1] + hy! * k });
  await page.waitForFunction((v) => (document.getElementById('mapV2Canvas')!.dataset.stableCard ?? '').split(',').includes(v), id, { timeout: 8000 });
  const after = await page.evaluate(() => ({ tap: document.getElementById('mapV2Canvas')!.dataset.tap ?? '', open: !(document.getElementById('mapV2') as HTMLElement).hidden }));
  expect(after.tap).toBe(d.tap); // no walk
  expect(after.open).toBe(true);
  await page.waitForFunction(() => (document.getElementById('mapV2Canvas')!.dataset.stableCard ?? '') === '', null, { timeout: 6000 }); // gone after ~2 s
  // the shot: a dispatched pointerdown on the same spot (the CDP tap is slow), then the picture inside the 2 s
  await page.evaluate((p) => {
    const c = document.getElementById('mapV2Canvas')!;
    c.dispatchEvent(new PointerEvent('pointerdown', { clientX: p.x, clientY: p.y, bubbles: true, cancelable: true }));
  }, { x: d.r[0] + hx! * k, y: d.r[1] + hy! * k });
  await page.screenshot({ path: 'docs/shots/world-w78-reader-stable-card-956x440.png' });
  await browser.close();
});

test('toddler map: the stable with the family horse pulses', async () => {
  test.setTimeout(240_000);
  const { browser, page, d } = await openMap('?world=2&kid=toddler', true);
  console.log('W78 toddler', JSON.stringify(d));
  const at = d.horses.split(';').filter(Boolean);
  const ours = at.filter((e) => e.split(':')[4] === '1');
  expect(ours.length).toBe(1);
  expect(ours[0]!.split(':')[0]).toBe(d.stables[0].id);
  expect(Number(ours[0]!.split(':')[3])).toBe(d.stables[0].cap - 1);
  await page.screenshot({ path: 'docs/shots/world-w78-toddler-stable-pulse-956x440.png' });
  await browser.close();
});
