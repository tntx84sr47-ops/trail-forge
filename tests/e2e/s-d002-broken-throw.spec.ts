/* S-d002f2c + S-6b586dc — real client 956x440 touch, Classic: a broken sling in hand, a real finger on Aim and then
   Fire (Aim is hold-to-aim, so the aim itself is the game command; the Fire press is a real finger): no stone flies, a soft clack plays (audio log) and the COMBAT line says to tap the sling again to repair; a
   second Fire clacks again but the line is not repeated. RU + EN. Shots: docs/shots/broken-throw-{ru,en}-956x440.png. */
import { test, expect, type Page } from '@playwright/test';
import { launch, tap } from './helpers/touch';

/* eslint-disable @typescript-eslint/no-explicit-any */
const centre = (page: Page, sel: string) => page.evaluate((sel) => {
  const b = [...document.querySelectorAll<HTMLElement>(sel)].find((e) => getComputedStyle(e).display !== 'none' && e.getBoundingClientRect().width > 0);
  if (!b) return null;
  const r = b.getBoundingClientRect();
  return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
}, sel);

for (const lang of ['ru', 'en'] as const) {
  test(`S-d002f2c: firing a broken sling clacks and says how to repair (${lang}) @956x440`, async () => {
    test.setTimeout(240_000);
    const { browser, page, cdp } = await launch({ width: 956, height: 440 });
    await page.evaluate((l) => localStorage.setItem('tf.locale', l), lang);
    await page.reload({ waitUntil: 'domcontentloaded' });
    await page.waitForSelector('#tutSkip', { state: 'attached', timeout: 120_000 });
    await page.addStyleTag({ content: '#q1-scene,#tf-horse-aa,.thought-layer,#thoughtLayer{display:none!important}' });
    await page.evaluate(() => {
      const tf = (window as any).__tf;
      document.getElementById('tutSkip')?.click();
      setInterval(() => document.querySelectorAll('.q1-scene,.q1-foot').forEach((e) => e.remove()), 150);
      const st = tf.state;
      if (st.story) st.story.card = null;
      if (st.quests?.scenes) st.quests.scenes.length = 0;
      tf.command({ type: 'setFamily', on: false });
      st.inventory.push({ id: 'sling', qty: 1, dur: 0, uid: 'e2e-sling', eq: 1, g: 0 }); // an equipped crafted sling (repair.ts toolInstance)
      if (!st.inventory.some((r: any) => r.id === 'stone' && r.qty > 5)) st.inventory.push({ id: 'stone', qty: 20 });
      tf.command({ type: 'setHotbarItem', slot: 5, itemId: 'sling' });
      tf.command({ type: 'hotbar', slot: 5 });
      tf.command({ type: 'look', yaw: 0.4, pitch: 0.05 });
    });
    expect(await page.evaluate(() => (window as any).__tf.state.familyMode)).toBe(false);
    const aimOn = () => page.evaluate(() => (window as any).__tf.command({ type: 'aim', on: true }));
    expect(await centre(page, '[data-btn="aim"]')).not.toBeNull();
    await aimOn();
    await expect.poll(() => page.evaluate(() => (window as any).__tf.state.player.aiming)).toBe(true);
    await page.waitForTimeout(1500); // the sling is drawn (0.35 s game time; headless game clock is slower)
    const fireAt = await centre(page, '[data-btn="fire"]');
    expect(fireAt).not.toBeNull();
    await tap(cdp, fireAt!, 80);
    const stats = () => page.evaluate(() => ({ ...(window as any).__tfB1.brokenThrow }));
    await expect.poll(async () => (await stats()).clacks, { timeout: 10_000 }).toBeGreaterThanOrEqual(1);
    const line = lang === 'ru' ? 'Праща сломана — нажми на неё внизу ещё раз, чтобы починить' : 'The sling is broken — tap it again on the bar below to repair';
    expect((await stats()).last).toBe(line);
    expect(await page.evaluate(() => (window as any).__tf.state.projectiles.length)).toBe(0);
    await expect.poll(() => page.evaluate((line) => document.body.innerText.includes(line), line), { timeout: 5_000 }).toBe(true);
    await page.waitForTimeout(300);
    await page.screenshot({ path: `docs/shots/broken-throw-${lang}-956x440.png` });
    // a second Fire: another clack, the line is not repeated
    await aimOn();
    await page.waitForTimeout(1500); // a fresh draw (0.35 s game time; the headless game clock runs slower than the wall)
    await tap(cdp, fireAt!, 80);
    await expect.poll(async () => (await stats()).clacks, { timeout: 10_000 }).toBeGreaterThanOrEqual(2);
    expect((await stats()).lines).toBe(1);
    await browser.close();
  });
}
