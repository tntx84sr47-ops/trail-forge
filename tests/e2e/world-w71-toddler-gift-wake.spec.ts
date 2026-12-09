/* eslint-disable @typescript-eslint/no-explicit-any */
import { test, expect } from '@playwright/test';
import { launch, tap } from './helpers/touch';

/**
 * WORLD W71 (S-c881f59, S-b59c3af) in the real client, world v2:
 * 1) the toddler map shows «🎁 n / N» instead of the word «Finds» (QA: ?kid=toddler under webdriver = the toddler profile);
 * 2) wading a river, a wake oval round the hero's legs points downstream and small rings drift off with the current.
 * 956x440 emulated touch (not an iPhone). Shot: docs/shots/world-w71-wade-wake-956x440.png.
 */
const FORD = { x: 248.34, z: -43.78, ux: 0.28, uz: 0.96 }; // lake_outflow, 0.9 m deep, mid-river (same on every seed)

test('toddler map: 🎁 instead of the word', async () => {
  test.setTimeout(240_000);
  for (const kid of ['toddler', '']) {
    const { browser, page, cdp } = await launch({ width: 956, height: 440 }, `?world=2${kid ? `&kid=${kid}` : ''}`);
    await page.evaluate(() => {
      const tf = (window as any).__tf;
      document.getElementById('tutSkip')?.click();
      if (tf.state.story) tf.state.story.card = null;
      tf.command({ type: 'setChildMode', on: true });
    });
    await page.waitForFunction(() => getComputedStyle(document.getElementById('mapV2Open')!).display !== 'none', null, { timeout: 20_000 });
    const ob = (await page.locator('#mapV2Open').boundingBox())!;
    await tap(cdp, { x: ob.x + ob.width / 2, y: ob.y + ob.height / 2 });
    await page.waitForFunction(() => !(document.getElementById('mapV2') as HTMLElement).hidden, null, { timeout: 10_000 });
    await page.waitForTimeout(800);
    const texts = await page.evaluate(() => document.getElementById('mapV2Canvas')!.dataset.findTexts ?? '');
    console.log('W71', kid || 'child', texts);
    const list = texts.split(';');
    expect(list.length).toBeGreaterThan(3);
    if (kid) {
      for (const t of list) expect(t).toMatch(/^🎁 \d+ \/ \d+$/);
      await page.screenshot({ path: 'docs/shots/world-w71-toddler-map-956x440.png' });
    } else for (const t of list) expect(t).toMatch(/^(Finds|Находки) \d+ \/ \d+$/);
    await browser.close();
  }
});

test('a wake round the legs while wading a river, trailing downstream', async () => {
  test.setTimeout(240_000);
  const { browser, page } = await launch({ width: 956, height: 440 }, '?world=2');
  await page.waitForTimeout(3000);
  await page.evaluate((s) => {
    const tf = (window as any).__tf;
    document.getElementById('tutSkip')?.click();
    if (tf.state.story) tf.state.story.card = null;
    tf.state.timeOfDay = 0.45;
    tf.state.weather = 'clear';
    Object.assign(tf.state.player.position, { x: s.x, y: tf.game.heightAt(s.x, s.z) + 0.2, z: s.z });
    for (let i = 0; i < 10; i++) tf.tick(0.05);
  }, FORD);
  await page.addStyleTag({ content: '#storyCard, #storyPrompt, .story-card, .tf-region-card, [class*=q1-] { display: none !important }' });
  // look across the river so the wake shows side-on (W63 way: yaw → camera forward checked)
  await page.evaluate((s) => {
    const tf = (window as any).__tf;
    const cx = -s.uz;
    const cz = s.ux;
    let yaw = Math.atan2(cx, cz);
    tf.command({ type: 'look', yaw, pitch: -0.5 });
    const f = tf.cameraBasis().forward;
    if (f[0] * cx + f[2] * cz < 0) yaw += Math.PI;
    tf.command({ type: 'look', yaw, pitch: -0.5 });
  }, FORD);
  await page.waitForTimeout(1500);
  // small rings leave the legs every 0.6 s of frame time (headless frames are slow: poll)
  await page.waitForFunction(() => (window as any).__tfCrocRipples.shed >= 3, null, { timeout: 30_000 });
  const st = await page.evaluate(() => ({ ...(window as any).__tfCrocRipples, p: { ...(window as any).__tf.state.player.position }, swimming: !!(window as any).__tf.state.player.swimming }));
  console.log('W71 wake', JSON.stringify(st));
  await page.screenshot({ path: 'docs/shots/world-w71-wade-wake-956x440.png' });
  expect(st.swimming).toBe(false);
  expect(st.wake).toBe(true);
  expect(st.wakeUx * FORD.ux + st.wakeUz * FORD.uz).toBeGreaterThan(0.95); // downstream
  // out on the bank: the wake is gone
  await page.evaluate(() => {
    const tf = (window as any).__tf;
    Object.assign(tf.state.player.position, { x: tf.state.player.position.x + 30, y: 60 });
    for (let i = 0; i < 40; i++) tf.tick(0.05);
  });
  await page.waitForTimeout(500);
  const off = await page.evaluate(() => ({ wake: (window as any).__tfCrocRipples.wake, y: (window as any).__tf.state.player.position.y }));
  console.log('W71 off', JSON.stringify(off));
  expect(off.wake).toBe(false);
  await browser.close();
});
