/* eslint-disable @typescript-eslint/no-explicit-any */
import { test, expect } from '@playwright/test';
import { launch } from './helpers/touch';

/**
 * WORLD W97 (S-6bdb736) in the real game: on foot on the pier, leading the horse that tows the family cart on the rope,
 * the ferry chip reads «⛴ Ferry + horse + cart · 4 coins»; the tap buys the ticket, the led horse and the cart stand on the
 * ferry deck all the way and come ashore at the other pier, the cart still hitched. Time is driven by ticks.
 * 956x440 emulated touch (not an iPhone). Shot (mid-crossing, free camera): docs/shots/world-w97-ferry-led-cart-956x440.png.
 */
test('a led horse brings the family cart aboard the ferry', async () => {
  test.setTimeout(240_000);
  const { browser, page } = await launch({ width: 956, height: 440 });
  const r = await page.evaluate(async () => {
    const tf = (window as any).__tf;
    document.getElementById('tutSkip')?.click();
    for (let k = 0; k < 10; k++) tf.tick(0.1);
    const st = tf.state;
    const f = st.boats?.find((b: any) => b.id === 'ferry-lakeside');
    if (!f?.piers) return null;
    const A = f.piers[0];
    for (let k = 0; k < 4000 && Math.hypot(f.x - (A.berth ?? A.moor).x, f.z - (A.berth ?? A.moor).z) > 0.5; k++) tf.tick(0.1);
    tf.tick(0.1);
    const ux = A.moor.x - A.shore.x, uz = A.moor.z - A.shore.z, ul = Math.hypot(ux, uz);
    const p = st.player.position;
    p.x = A.shore.x + ux * 0.6;
    p.z = A.shore.z + uz * 0.6;
    p.y = tf.heightAt(p.x, p.z) + 1;
    st.player.yaw = A.yaw;
    st.player.mounted = false;
    // the cart horse on your rope, 3 m behind you toward the shore; the cart behind it on the shore
    const h = st.horses.find((q: any) => q.tamed);
    h.summoned = true; h.mounted = false;
    h.x = p.x - (ux / ul) * 3; h.z = p.z - (uz / ul) * 3;
    st.horseLife = { ...(st.horseLife ?? {}), lead: { ...(st.horseLife?.lead ?? {}), [st.activeId]: [h.id] } };
    const cx = A.shore.x, cz = A.shore.z;
    st.builds.push({ uid: 'e2e-cart-w97', id: 'cart', mat: 'wood', x: cx, y: tf.heightAt(cx, cz), z: cz, rot: 0, hp: 200, maxHp: 200 });
    st.cart = { id: 'e2e-cart-w97', x: cx, y: tf.heightAt(cx, cz), z: cz, yaw: 0, hitchedHorseId: h.id, cargo: { wood: 6 } };
    st.coins = Math.max(9, st.coins ?? 0);
    for (let k = 0; k < 3; k++) tf.tick(0.1);
    return { id: h.id, cartFromHorse: Math.hypot(st.cart.x - h.x, st.cart.z - h.z) };
  });
  expect(r).not.toBeNull();
  const chip = page.locator('#tf-boat-chips [data-boat="ferry"]');
  await expect(chip).toContainText(/Ferry \+ horse \+ cart · 4|Паром с лошадью и телегой · 4/);
  const bb = (await chip.boundingBox())!;
  await page.touchscreen.tap(bb.x + bb.width / 2, bb.y + bb.height / 2); // the chip may pulse (W86): tap its box
  await expect.poll(() => page.evaluate(() => (window as any).__tf.state.boats.find((b: any) => b.id === 'ferry-lakeside').cart ?? '')).not.toBe('');
  const mid = await page.evaluate(async (hid) => {
    const tf = (window as any).__tf;
    const st = tf.state;
    const f = st.boats.find((b: any) => b.id === 'ferry-lakeside');
    for (let k = 0; k < 4000 && !(f.riders.includes(st.activeId) && Math.hypot(f.x - f.piers[0].moor.x, f.z - f.piers[0].moor.z) > 25); k++) tf.tick(0.1);
    if (st.quests?.scenes) st.quests.scenes.length = 0;
    if (st.story) st.story.card = null;
    st.dialog = null;
    if (st.companions?.jacqueline) st.companions.jacqueline.present = false;
    const h = st.horses.find((q: any) => q.id === hid);
    const b = st.builds.find((q: any) => q.uid === 'e2e-cart-w97');
    const wl = tf.waterLevel ?? tf.game.waterLevel;
    document.body.classList.add('tf-cutscene');
    const s = document.createElement('style'); s.textContent = '#hud,#ui-root,.toast,[class*="story"]{visibility:hidden!important}'; document.head.append(s);
    // a side view of the deck from the water
    const fx = Math.sin(f.yaw), fz = Math.cos(f.yaw);
    tf.camAt([f.x + fz * 7 + fx * 2, wl + 4.5, f.z - fx * 7 + fz * 2], [f.x + fx * 0.6, wl + 0.8, f.z + fz * 0.6]);
    return { cartOnDeck: Math.hypot(st.cart.x - f.x, st.cart.z - f.z) < 3, horseOnDeck: Math.hypot(h.x - f.x, h.z - f.z) < 3, drawnOnCart: b.x === st.cart.x && b.z === st.cart.z, led: f.led?.[st.activeId] ?? [] };
  }, r!.id);
  expect(mid.cartOnDeck).toBe(true);
  expect(mid.horseOnDeck).toBe(true);
  expect(mid.drawnOnCart).toBe(true);
  expect(mid.led).toEqual([r!.id]);
  await page.waitForTimeout(2500);
  await page.screenshot({ path: 'docs/shots/world-w97-ferry-led-cart-956x440.png' });
  const end = await page.evaluate(async (hid) => {
    const tf = (window as any).__tf;
    const st = tf.state;
    const f = st.boats.find((b: any) => b.id === 'ferry-lakeside');
    const wl = tf.waterLevel ?? tf.game.waterLevel;
    let dry = true;
    for (let k = 0; k < 6000 && f.riders.includes(st.activeId); k++) {
      tf.tick(0.1);
      if (f.cart && st.cart.y < wl) dry = false;
    }
    for (let k = 0; k < 3; k++) tf.tick(0.1);
    const h = st.horses.find((q: any) => q.id === hid);
    return { dry, cartAshore: tf.heightAt(st.cart.x, st.cart.z) > wl, horseAshore: tf.heightAt(h.x, h.z) > wl - 0.5, hitched: st.cart.hitchedHorseId === hid, cargo: st.cart.cargo?.wood, aboard: f.cart ?? null };
  }, r!.id);
  console.log('W97', JSON.stringify({ r, mid, end }));
  expect(end).toEqual({ dry: true, cartAshore: true, horseAshore: true, hitched: true, cargo: 6, aboard: null });
  await browser.close();
});
