/* eslint-disable @typescript-eslint/no-explicit-any */
import { test, expect } from '@playwright/test';
import { launch, swipe } from './helpers/touch';

/**
 * WORLD W59 (S-94ec81a) in the real game: riding the horse that tows the family cart onto the pier while the ferry
 * waits, the chip reads «⛴ Ferry + horse + cart · 4 coins»; the tap buys the ticket, the cart (the placed build that is
 * drawn) stands on the ferry deck all the way, and rolls ashore at the other pier still hitched. Time is driven by ticks.
 * 956x440 emulated touch (not an iPhone). Shot (mid-crossing): docs/shots/world-w59-ferry-cart-956x440.png.
 */
test('the hitched cart crosses on the ferry', async () => {
  test.setTimeout(240_000);
  const { browser, page, cdp } = await launch({ width: 956, height: 440 });
  const r = await page.evaluate(async () => {
    const tf = (window as any).__tf;
    document.getElementById('tutSkip')?.click();
    for (let k = 0; k < 10; k++) tf.tick(0.1);
    const st = tf.state;
    const f = st.boats?.find((b: any) => b.id === 'ferry-lakeside');
    if (!f?.piers) return null;
    const A = f.piers[0];
    for (let k = 0; k < 4000 && Math.hypot(f.x - (A.berth ?? A.moor).x, f.z - (A.berth ?? A.moor).z) > 0.5; k++) tf.tick(0.1); // W82: waits at its berth
    tf.tick(0.1);
    const p = st.player.position;
    p.x = A.shore.x + (A.moor.x - A.shore.x) * 0.6;
    p.z = A.shore.z + (A.moor.z - A.shore.z) * 0.6;
    p.y = tf.heightAt(p.x, p.z) + 1;
    st.player.yaw = A.yaw;
    const h = st.horses.find((q: any) => q.tamed);
    h.summoned = true;
    h.x = p.x; h.z = p.z; h.mounted = true;
    st.player.mounted = true;
    // the family cart, hitched, just behind on the shore
    const cx = A.shore.x, cz = A.shore.z;
    st.builds.push({ uid: 'e2e-cart-w59', id: 'cart', mat: 'wood', x: cx, y: tf.heightAt(cx, cz), z: cz, rot: 0, hp: 200, maxHp: 200 });
    st.cart = { id: 'e2e-cart-w59', x: cx, y: tf.heightAt(cx, cz), z: cz, yaw: 0, hitchedHorseId: h.id, cargo: { wood: 6 } };
    st.coins = Math.max(9, st.coins ?? 0);
    for (let k = 0; k < 3; k++) tf.tick(0.1);
    return { coins: st.coins, id: h.id };
  });
  expect(r).not.toBeNull();
  const chip = page.locator('#tf-boat-chips [data-boat="ferry"]');
  await expect(chip).toContainText(/Ferry \+ horse \+ cart · 4|Паром с лошадью и телегой · 4/);
  await chip.tap();
  await expect.poll(() => page.evaluate(() => (window as any).__tf.state.boats.find((b: any) => b.id === 'ferry-lakeside').cart ?? '')).not.toBe('');
  const mid = await page.evaluate(async () => {
    const tf = (window as any).__tf;
    const st = tf.state;
    const f = st.boats.find((b: any) => b.id === 'ferry-lakeside');
    for (let k = 0; k < 4000 && !(f.riders.includes(st.activeId) && Math.hypot(f.x - f.piers[0].moor.x, f.z - f.piers[0].moor.z) > 25); k++) tf.tick(0.1);
    if (st.quests?.scenes) st.quests.scenes.length = 0;
    if (st.story) st.story.card = null;
    st.dialog = null;
    if (st.companions?.jacqueline) st.companions.jacqueline.present = false;
    const b = st.builds.find((q: any) => q.uid === 'e2e-cart-w59');
    return { onDeck: Math.hypot(st.cart.x - f.x, st.cart.z - f.z) < 3, drawnOnCart: b.x === st.cart.x && b.z === st.cart.z, y: st.cart.y - (tf.waterLevel ?? tf.game.waterLevel) };
  });
  expect(mid.onDeck).toBe(true);
  expect(mid.drawnOnCart).toBe(true);
  expect(mid.y).toBeGreaterThan(0);
  const skip = page.getByRole('button', { name: /^(Skip|Пропустить)$/ });
  for (let k = 0; k < 4 && (await skip.isVisible().catch(() => false)); k++) {
    await skip.tap();
    await page.waitForTimeout(300);
  }
  await page.waitForTimeout(4000); // let the ticket toast fade
  // a side view of the deck: hide the open horse panel (it covers the middle), swipe the look pad to turn the camera
  await page.evaluate(() => {
    const btn = [...document.querySelectorAll('button')].find((x) => /^(Dismount|Спешиться)$/.test(x.textContent?.trim() ?? ''));
    let el: HTMLElement | null = btn ?? null;
    while (el && el.parentElement && el.parentElement !== document.body && getComputedStyle(el).position !== 'fixed' && getComputedStyle(el).position !== 'absolute') el = el.parentElement;
    if (el) el.style.visibility = 'hidden';
  });
  await swipe(cdp, { x: 760, y: 170 }, { x: 610, y: 170 }, 14, 7);
  await page.waitForTimeout(1500);
  await page.screenshot({ path: 'docs/shots/world-w59-ferry-cart-956x440.png' });
  const end = await page.evaluate(async () => {
    const tf = (window as any).__tf;
    const st = tf.state;
    const f = st.boats.find((b: any) => b.id === 'ferry-lakeside');
    let dry = true;
    for (let k = 0; k < 6000 && f.riders.includes(st.activeId); k++) {
      tf.tick(0.1);
      if (f.cart && st.cart.y < (tf.waterLevel ?? tf.game.waterLevel)) dry = false;
    }
    for (let k = 0; k < 3; k++) tf.tick(0.1);
    return { dry, ashore: tf.heightAt(st.cart.x, st.cart.z) > (tf.waterLevel ?? tf.game.waterLevel), hitched: !!st.cart.hitchedHorseId, cargo: st.cart.cargo?.wood, aboard: f.cart ?? null };
  });
  expect(end).toEqual({ dry: true, ashore: true, hitched: true, cargo: 6, aboard: null });
  await browser.close();
});
