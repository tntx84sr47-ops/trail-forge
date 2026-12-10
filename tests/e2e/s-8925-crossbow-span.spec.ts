/* S-8925503 — real client 956x440, Hardcore: the crossbow shoots (Aim + Fire), then while the string is spanned again
   (2.6 s) the ring on the Fire orb fills in steel (not the amber «wait» of other tools); when it catches the ring
   flashes warm white and goes; S-29dc472: one quiet latch click then. Shot: docs/shots/crossbow-span-956x440.png */
import { test, expect } from '@playwright/test';
import { launch, tap } from './helpers/touch';

/* eslint-disable @typescript-eslint/no-explicit-any */
test('S-8925503: the crossbow spanning reload on the Fire ring', async () => {
  test.setTimeout(180_000);
  const { browser, page, cdp } = await launch({ width: 956, height: 440 });
  await page.addStyleTag({ content: '#q1-scene,#tf-horse-aa,.toast-item,.thought-layer,#thoughtLayer{display:none!important}' });
  await page.evaluate(() => {
    const tf = (window as any).__tf;
    document.getElementById('tutSkip')?.click();
    setInterval(() => document.querySelectorAll('.q1-scene,.q1-foot').forEach((e) => e.remove()), 150);
    const st = tf.state;
    if (st.story) st.story.card = null;
    if (st.quests?.scenes) st.quests.scenes.length = 0;
    st.familyMode = false;
    st.parental.hardcoreUnlocked = true;
    st.timeOfDay = 0.45;
    st.inventory.push({ id: 'crossbow_bolt', qty: 20 });
    st.hotbar[st.hotbarIndex] = 'crossbow';
    st.inventory.push({ id: 'crossbow_bolt', qty: 10 }); // bolts once ITEMS ships crossbow_bolt (I-E9)
    tf.command({ type: 'look', yaw: 0.6, pitch: 0.05 });
  });
  await tap(cdp, { x: 478, y: 250 }); // a real touch unlocks the browser's audio (S-29dc472 is heard, not only asked for)
  await page.waitForTimeout(500);
  const ring = () => page.evaluate(() => {
    const el = document.querySelector('[data-btn="fire"] .tf-fire-ring') as HTMLElement | null;
    const s = (window as any).__tfB1.span;
    return { f: s.f as number, flashes: s.flashes as number, shown: !!el && el.style.display !== 'none', bg: el?.style.background ?? '', shots: (window as any).__tf.state.projectiles.length as number };
  });
  const cmd = (c: any) => page.evaluate((x) => (window as any).__tf.command(x), c);
  expect((await ring()).f).toBe(-1); // spanned, never shot: no ring
  await cmd({ type: 'aim', on: true });
  await page.waitForTimeout(300);
  const n = (await ring()).shots;
  await cmd({ type: 'fire' });
  expect((await ring()).shots).toBeGreaterThan(n);
  await expect.poll(async () => (await ring()).f, { timeout: 10_000, intervals: [30] }).toBeGreaterThan(0.3);
  const mid = await ring();
  console.log('spanning', JSON.stringify(mid));
  expect(mid.shown).toBe(true);
  expect(await page.evaluate(() => (window as any).__tfB1.span.clicks)).toBe(0);
  expect(mid.bg).toContain('rgb(159, 198, 224)'); // steel, not the amber rgb(255, 179, 71)
  await page.screenshot({ path: 'docs/shots/crossbow-span-956x440.png' });
  await expect.poll(async () => (await ring()).flashes, { timeout: 60_000, intervals: [30] }).toBe(1);
  // S-29dc472: one quiet latch click when the string caught (none during the spanning)
  const sp = await page.evaluate(() => ({ ...(window as any).__tfB1.span }));
  console.log('latch', JSON.stringify(sp));
  expect(sp.clicks).toBe(1);
  expect(sp.heard, 'the audio engine played the click').toBe(1);
  await expect.poll(async () => (await ring()).f, { timeout: 10_000, intervals: [30] }).toBe(-1);
  await browser.close();
});
