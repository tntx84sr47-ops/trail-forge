/* eslint-disable @typescript-eslint/no-explicit-any */
import { test, expect } from '@playwright/test';
import { launch } from './helpers/touch';

/**
 * WORLD WQ3 H8 in the real game: on foot next to the family cart with your tamed horse beside it, a chip
 * "🛒 Hitch <name>" appears; the tap hitches it; riding off, the cart (the placed build that is drawn) trails behind the
 * horse at shaft length and follows it into a turn; back on foot by the cart, "Unhitch the cart" frees the horse and the
 * cart stays. Time is driven by ticks. 956x440 emulated touch (not an iPhone). Shot: docs/shots/world-wq3-h8-cart-tow-956x440.png.
 */
test('cart towing: hitch at the cart, ride off with it in tow, unhitch', async () => {
  test.setTimeout(240_000);
  const { browser, page } = await launch({ width: 956, height: 440 });
  const r = await page.evaluate(async () => {
    const tf = (window as any).__tf;
    document.getElementById('tutSkip')?.click();
    for (let k = 0; k < 10; k++) tf.tick(0.1);
    const st = tf.state;
    st.player.mounted = false;
    for (const h of st.horses) { h.mounted = false; if (h.tamed) { h.x += 400; h.follow = 'stay'; } }
    // a flat open spot near the camp: the most level of a few candidates with no tree or rock within 8 m
    const p = st.player.position;
    let best = { x: p.x, z: p.z, s: -1e9 };
    for (let k = 0; k < 24; k++) {
      const a = (k / 24) * Math.PI * 2, rr = 15 + (k % 3) * 10;
      const x = p.x + Math.sin(a) * rr, z = p.z + Math.cos(a) * rr;
      let clear = 99;
      for (const n of st.resources) clear = Math.min(clear, Math.hypot(n.x - x, n.z - z));
      for (const b of st.builds) clear = Math.min(clear, Math.hypot(b.x - x, b.z - z));
      const slope = Math.abs(tf.heightAt(x + 10, z) - tf.heightAt(x, z)) + Math.abs(tf.heightAt(x, z - 10) - tf.heightAt(x, z));
      const s = Math.min(clear, 12) - slope * 2;
      if (s > best.s) best = { x, z, s };
    }
    const cx = best.x, cz = best.z;
    st.builds.push({ uid: 'e2e-cart', id: 'cart', mat: 'wood', x: cx, y: tf.heightAt(cx, cz), z: cz, rot: 0, hp: 200, maxHp: 200 });
    st.cart = { id: 'e2e-cart', x: cx, y: tf.heightAt(cx, cz), z: cz, yaw: 0, hitchedHorseId: null };
    const h = st.horses.find((q: any) => !q.tamed) ?? st.horses[0];
    h.tamed = true;
    h.follow = 'stay';
    h.summoned = true;
    if (st.horseLife?.ids?.[h.id]) Object.assign(st.horseLife.ids[h.id], { owner: st.activeId, herd: null, born: -60, stable: null });
    h.x = cx + 3; h.z = cz; h.y = tf.heightAt(h.x, h.z); h.yaw = Math.PI / 2;
    p.x = cx + 1.5; p.z = cz + 2.5; p.y = tf.heightAt(p.x, p.z) + 1;
    for (let k = 0; k < 3; k++) tf.tick(0.1);
    return { id: h.id, cx, cz };
  });
  const chips = page.locator('#tf-lead-chips');
  await expect(chips.locator('[data-lead="cart-on"]')).toContainText(/Hitch|Запрячь/);
  await chips.locator('[data-lead="cart-on"]').tap();
  await expect.poll(() => page.evaluate(() => (window as any).__tf.state.cart.hitchedHorseId)).toBe(r.id);
  // ride: east 12 m, then a gentle turn north
  const ride = await page.evaluate(async (id: string) => {
    const tf = (window as any).__tf;
    const st = tf.state;
    const h = st.horses.find((q: any) => q.id === id);
    const p = st.player.position;
    p.x = h.x; p.z = h.z;
    h.mounted = true; st.player.mounted = true;
    let x = h.x, z = h.z;
    const step = (yaw: number) => { p.x = x; p.z = z; p.y = tf.heightAt(x, z) + 1; st.player.yaw = yaw; h.yaw = yaw; tf.tick(1 / 30); };
    let maxJump = 0, prev = { x: st.cart.x, z: st.cart.z };
    const look = () => { maxJump = Math.max(maxJump, Math.hypot(st.cart.x - prev.x, st.cart.z - prev.z)); prev = { x: st.cart.x, z: st.cart.z }; };
    for (let i = 0; i < 80; i++) { x += 0.15; step(Math.PI / 2); look(); }
    for (let i = 1; i <= 30; i++) { const a = (i / 30) * (Math.PI / 2); step(Math.PI / 2 + a); x = x; look(); const nx = x + Math.cos(a) * 0.157, nz = z - Math.sin(a) * 0.157; x = nx; z = nz; }
    for (let i = 0; i < 25; i++) { z -= 0.15; step(Math.PI); look(); }
    const b = st.builds.find((q: any) => q.uid === st.cart.id);
    await new Promise((res) => setTimeout(res, 300));
    return { maxJump, gap: Math.hypot(st.cart.x - h.x, st.cart.z - h.z), behind: st.cart.z - h.z, synced: b.x === st.cart.x && b.z === st.cart.z };
  }, r.id);
  expect(ride.synced).toBe(true);
  expect(ride.gap).toBeGreaterThan(2.5);
  expect(ride.gap).toBeLessThan(3.2);
  expect(ride.behind).toBeGreaterThan(1); // the horse went north (-z): the cart trails south of it
  expect(ride.maxJump).toBeLessThan(0.4);
  // shot: on foot, beside the team, looking at the cart and horse from the side
  await page.evaluate(async (id: string) => {
    const tf = (window as any).__tf;
    const st = tf.state;
    const h = st.horses.find((q: any) => q.id === id);
    st.player.mounted = false; h.mounted = false;
    const p = st.player.position;
    const mx = (h.x + st.cart.x) / 2, mz = (h.z + st.cart.z) / 2;
    // from the side of the team (perpendicular to it), on whichever side has no tree or rock in the line of sight
    const ux = h.x - st.cart.x, uz = h.z - st.cart.z, ul = Math.hypot(ux, uz) || 1;
    let best = { x: mx + 9, z: mz, score: -1 };
    // a three-quarter view from ahead of the horse, so the horse, the shaft and the cart all show
    for (const sgn of [1, -1]) for (const d of [5, 6]) {
      const vx = mx + ((-uz / ul) * sgn * 0.7 + (ux / ul) * 0.7) * d, vz = mz + ((ux / ul) * sgn * 0.7 + (uz / ul) * 0.7) * d;
      let score = 99;
      for (const n of st.resources) for (let t = 0; t <= 1.3; t += 0.1) score = Math.min(score, Math.hypot(n.x - (mx + (vx - mx) * t), n.z - (mz + (vz - mz) * t)));
      if (score > best.score) best = { x: vx, z: vz, score };
    }
    p.x = best.x; p.z = best.z; p.y = tf.heightAt(p.x, p.z) + 1;
    st.player.yaw = Math.atan2(mx - p.x, mz - p.z);
    st.player.pitch = -0.3; // look down a little: the team sits below the craft card
    if (st.companion) { st.companion.x = p.x + 30; st.companion.z = p.z + 30; }
    for (let k = 0; k < 10; k++) tf.tick(0.05);
    if (st.quests?.scenes) st.quests.scenes.length = 0;
    if (st.story) st.story.card = null;
    st.dialog = null;
    if (st.companions?.jacqueline) st.companions.jacqueline.present = false;
  }, r.id);
  const skip = page.getByRole('button', { name: /^(Skip|Пропустить)$/ });
  for (let k = 0; k < 4 && (await skip.isVisible().catch(() => false)); k++) {
    await skip.tap();
    await page.waitForTimeout(300);
  }
  await page.waitForTimeout(800);
  await page.screenshot({ path: 'docs/shots/world-wq3-h8-cart-tow-956x440.png' });
  // on foot by the cart: unhitch; the cart then stays where it is
  const back = await page.evaluate(() => {
    const tf = (window as any).__tf;
    const st = tf.state;
    const p = st.player.position;
    p.x = st.cart.x + 2; p.z = st.cart.z + 1;
    for (let k = 0; k < 3; k++) tf.tick(0.1);
    return { hitched: st.cart.hitchedHorseId, mounted: st.player.mounted, d: Math.hypot(st.cart.x - p.x, st.cart.z - p.z) };
  });
  expect(back).toMatchObject({ hitched: r.id, mounted: false });
  await expect(chips.locator('[data-lead="cart-off"]')).toBeVisible({ timeout: 10_000 });
  await chips.locator('[data-lead="cart-off"]').tap();
  const after = await page.evaluate(async (id: string) => {
    const tf = (window as any).__tf;
    const st = tf.state;
    const at = { x: st.cart.x, z: st.cart.z };
    const h = st.horses.find((q: any) => q.id === id);
    h.x += 20;
    for (let k = 0; k < 20; k++) tf.tick(0.1);
    return { hitched: st.cart.hitchedHorseId, still: Math.hypot(st.cart.x - at.x, st.cart.z - at.z) };
  }, r.id);
  expect(after.hitched).toBeNull();
  expect(after.still).toBeLessThan(0.01);
  await browser.close();
});
