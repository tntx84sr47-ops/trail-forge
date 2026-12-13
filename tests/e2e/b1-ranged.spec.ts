/* LEAD P0-4 (COMBAT) — ranged use time in the real client (956x440, real CDP taps on the Fire orb).
   Family + blowpipe: the first tap throws a dart, a second tap at once throws nothing and the Fire orb shows the amber
   reload ring; after the reload (data/ranged.json) the next tap throws again.
   Shot: docs/shots/p0-ranged-reload-<TF_TAG>-956x440.png (TF_TAG=before|after; before = main: no ring, every tap throws). */
import { test, expect, type Page } from '@playwright/test';
import { launch, tap, centerOf } from './helpers/touch';

/* eslint-disable @typescript-eslint/no-explicit-any */
const VP = { width: 956, height: 440 };
const TAG = process.env.TF_TAG ?? 'after';
const thrown = (page: Page) => page.evaluate(() => (window as any).__p0shots as number);

test('P0-4: the blowpipe reloads — a tap during the reload throws nothing and the Fire orb shows the ring', async () => {
  test.setTimeout(120_000);
  const { browser, page, cdp } = await launch(VP);
  await page.addStyleTag({ content: '#q1-scene,#tf-horse-aa{display:none!important}' });
  await page.evaluate(() => {
    document.getElementById('tutSkip')?.click();
    const tf = (window as any).__tf;
    const st = tf.state;
    st.familyMode = true;
    st.timeOfDay = 0.5;
    if (st.quests?.scenes) st.quests.scenes.length = 0;
    if (st.story) st.story.card = null;
    const slot = st.hotbar.indexOf('dart_rifle');
    if (slot < 0) {
      st.inventory.push({ id: 'dart_rifle', qty: 1 });
      tf.command({ type: 'setHotbarItem', slot: 3, itemId: 'dart_rifle' });
      tf.command({ type: 'hotbar', slot: 3 });
    } else tf.command({ type: 'hotbar', slot });
    st.player.pitch = 0.05;
    // count every new projectile (a dart lives 2.8 s; ids are unique)
    const seen = new Set<string>();
    (window as any).__p0shots = 0;
    const f = () => {
      for (const p of st.projectiles) if (!seen.has(p.id)) { seen.add(p.id); (window as any).__p0shots++; }
      requestAnimationFrame(f);
    };
    requestAnimationFrame(f);
  });
  await page.waitForFunction(() => !(document.querySelector('[data-btn="fire"]') as HTMLElement).hidden, null, { timeout: 10_000 });
  const fire = await centerOf(page, '[data-btn="fire"]');
  await tap(cdp, fire);
  await page.waitForFunction(() => (window as any).__p0shots >= 1, null, { timeout: 5_000 });
  await page.waitForTimeout(150);
  await tap(cdp, fire); // during the reload
  const ring = await page.evaluate(() => {
    const el = document.querySelector('[data-btn="fire"] .tf-fire-ring') as HTMLElement | null;
    return { shown: !!el && getComputedStyle(el).display !== 'none', bg: el?.style.background ?? '', stats: { ...(window as any).__tfB1.fire } };
  });
  await page.waitForTimeout(100);
  await page.screenshot({ path: `docs/shots/p0-ranged-reload-${TAG}-956x440.png` });
  const n2 = await thrown(page);
  console.log('P0-4 throws after two quick taps:', n2, 'ring', JSON.stringify(ring));
  if (TAG === 'before') {
    await browser.close();
    return;
  }
  expect(n2).toBe(1);
  expect(ring.shown).toBe(true);
  expect(ring.stats.reload).toBeLessThan(1);
  // after the reload the ring goes away and a tap throws again
  await page.waitForFunction(() => (window as any).__tfB1.fire.reload >= 1, null, { timeout: 5_000 });
  // ==== LIVEOPS ==== E2E-SWEEP-REST: the reload now ends with a 0.45 s ready flash on the ring (S-1bf426b, crossbow-span FLASH_S), then it goes away
  await expect.poll(() => page.evaluate(() => getComputedStyle(document.querySelector('[data-btn="fire"] .tf-fire-ring') as HTMLElement).display), { timeout: 2_000 }).toBe('none');
  await tap(cdp, fire);
  await page.waitForFunction(() => (window as any).__p0shots >= 2, null, { timeout: 5_000 });
  await browser.close();
});
