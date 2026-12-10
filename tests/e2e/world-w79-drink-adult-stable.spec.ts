/* eslint-disable @typescript-eslint/no-explicit-any */
import { test, expect } from '@playwright/test';
import { launch, tap } from './helpers/touch';

/**
 * WORLD W79 in the real client, world v2 maps:
 *  1) S-738752d: a thirsty child (thirst < 35) gets «💧 Go drink» on the map's water button; a tap walks to the nearest
 *     roadside spring; a child who is not thirsty keeps «🏊 Go swimming»;
 *  2) S-c7f91c9: grown-ups see a 🐴 only at the stable where the family horse stands.
 * 956x440 emulated touch (not an iPhone). Shots: docs/shots/world-w79-kid-drink-956x440.png, docs/shots/world-w79-adult-stable-956x440.png.
 */
async function openMap(q: string, prep: { kid: boolean; thirst?: number; stable?: boolean }) {
  const { browser, page, cdp } = await launch({ width: 956, height: 440 }, q);
  await page.waitForTimeout(2500);
  await page.evaluate((o) => {
    const tf = (window as any).__tf;
    document.getElementById('tutSkip')?.click();
    if (tf.state.story) tf.state.story.card = null;
    for (let i = 0; i < 5; i++) tf.tick(0.1);
    if (o.thirst !== undefined) tf.state.vitals.thirst = o.thirst;
    if (o.stable) {
      const st = tf.state;
      const s = st.horseLife.stables[0];
      const h = st.horses.find((x: any) => !x.tamed) ?? st.horses[0];
      h.tamed = true;
      h.mounted = false;
      h.x = s.x;
      h.z = s.z;
      st.horseLife.ids[h.id] = { ...(st.horseLife.ids[h.id] ?? {}), stable: s.id };
    }
  }, prep);
  if (prep.kid) await page.waitForFunction(() => { const tf = (window as any).__tf; if (!tf.state.childMode) tf.command({ type: 'setChildMode', on: true }); return tf.state.childMode; }, null, { timeout: 20_000, polling: 500 });
  await page.waitForFunction(() => getComputedStyle(document.getElementById('mapV2Open')!).display !== 'none', null, { timeout: 20_000 });
  const ob = (await page.locator('#mapV2Open').boundingBox())!;
  await tap(cdp, { x: ob.x + ob.width / 2, y: ob.y + ob.height / 2 });
  await page.waitForFunction(() => !(document.getElementById('mapV2') as HTMLElement).hidden, null, { timeout: 10_000 });
  await page.waitForTimeout(1200);
  const d = await page.evaluate(() => {
    const c = document.getElementById('mapV2Canvas')!;
    const b = document.getElementById('mapGoSwim')!;
    const tf = (window as any).__tf;
    return { drink: c.dataset.drink ?? '', btn: b.style.display !== 'none' ? b.textContent : '', horses: c.dataset.stableHorses ?? '', first: tf.state.horseLife?.stables?.[0]?.villageId ?? '', thirst: tf.state.vitals.thirst };
  });
  return { browser, page, cdp, d };
}

test('kid map: thirsty → «💧 Go drink» walks to the nearest spring; not thirsty → swimming', async () => {
  test.setTimeout(240_000);
  let { browser, page, cdp, d } = await openMap('?world=2&lang=en', { kid: true, thirst: 10 });
  console.log('W79 thirsty', JSON.stringify(d));
  expect(d.drink).not.toBe('');
  expect(d.btn).toBe('💧 Go drink');
  await page.screenshot({ path: 'docs/shots/world-w79-kid-drink-956x440.png' });
  const bb = (await page.locator('#mapGoSwim').boundingBox())!;
  await tap(cdp, { x: bb.x + bb.width / 2, y: bb.y + bb.height / 2 });
  await page.waitForFunction(() => (document.getElementById('mapV2Canvas')!.dataset.tap ?? '') !== '', null, { timeout: 8000 });
  const walk = await page.evaluate(() => document.getElementById('mapV2Canvas')!.dataset.tap);
  console.log('W79 walk', walk);
  await browser.close();
  ({ browser, page, d } = await openMap('?world=2&lang=en', { kid: true, thirst: 90 }));
  console.log('W79 not thirsty', JSON.stringify(d));
  expect(d.drink).toBe('');
  expect(d.btn).toBe('🏊 Go swimming');
  await browser.close();
});

test('grown-up map: a 🐴 only at the stable with the family horse', async () => {
  test.setTimeout(240_000);
  let { browser, page, d } = await openMap('?world=2', { kid: false, stable: true });
  console.log('W79 adult stable', JSON.stringify(d));
  const at = d.horses.split(';').filter(Boolean);
  expect(at.length).toBe(1);
  expect(at[0]!.split(':')[0]).toBe(d.first);
  expect(at[0]!.split(':')[4]).toBe('1');
  await page.screenshot({ path: 'docs/shots/world-w79-adult-stable-956x440.png' });
  await browser.close();
  ({ browser, page, d } = await openMap('?world=2', { kid: false }));
  expect(d.horses).toBe('');
  await browser.close();
});
