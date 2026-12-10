/* ==== LIVEOPS ==== S-278aeb0 at 956x440 touch, Classic: a broken crafted sling in hand, a real finger on Fire — the throw is
   refused, COMBAT's line «…нажми на неё внизу ещё раз» appears, and at the same moment the sling's hotbar slot flashes red
   (3 pulses, ~1.1 s) so the child sees WHICH slot "below" means; the flash then goes. Family (the throw goes) has no flash.
   The shot pauses the pulse at its peak. RU + EN. Shots: docs/shots/liveops-hotbar-flash-{ru,en}-956x440.png. */
import { test, expect, type Page } from '@playwright/test';
import { launch, tap } from './helpers/touch';

/* eslint-disable @typescript-eslint/no-explicit-any */
const SLOT = 5;
const centre = (page: Page, sel: string) => page.evaluate((sel) => {
  const b = [...document.querySelectorAll<HTMLElement>(sel)].find((e) => getComputedStyle(e).display !== 'none' && e.getBoundingClientRect().width > 0);
  if (!b) return null;
  const r = b.getBoundingClientRect();
  return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
}, sel);
const flashing = (page: Page) => page.evaluate((slot) => {
  const b = document.querySelector(`#hotbar .hb[data-h="${slot}"]`) as HTMLElement | null;
  return b ? { on: b.hasAttribute('data-flash'), anim: getComputedStyle(b).animationName } : null;
}, SLOT);

for (const lang of ['ru', 'en'] as const) {
  test(`S-278aeb0: Fire with a broken sling flashes its hotbar slot (${lang}) @956x440`, async () => {
    test.setTimeout(240_000);
    const { browser, page, cdp } = await launch({ width: 956, height: 440 });
    await page.evaluate((l) => localStorage.setItem('tf.locale', l), lang);
    await page.reload({ waitUntil: 'domcontentloaded' });
    await page.waitForSelector('#tutSkip', { state: 'attached', timeout: 120_000 });
    await page.addStyleTag({ content: '#q1-scene,#tf-horse-aa,.thought-layer,#thoughtLayer{display:none!important}' });
    await page.evaluate((slot) => {
      const tf = (window as any).__tf;
      document.getElementById('tutSkip')?.click();
      setInterval(() => document.querySelectorAll('.q1-scene,.q1-foot').forEach((e) => e.remove()), 150);
      const st = tf.state;
      if (st.story) st.story.card = null;
      if (st.quests?.scenes) st.quests.scenes.length = 0;
      tf.command({ type: 'setFamily', on: false });
      st.inventory.push({ id: 'sling', qty: 1, dur: 0, uid: 'e2e-sling', eq: 1, g: 0 });
      if (!st.inventory.some((r: any) => r.id === 'stone' && r.qty > 5)) st.inventory.push({ id: 'stone', qty: 20 });
      tf.command({ type: 'setHotbarItem', slot, itemId: 'sling' });
      tf.command({ type: 'hotbar', slot });
      tf.command({ type: 'look', yaw: 0.4, pitch: 0.05 });
    }, SLOT);
    const aimOn = () => page.evaluate(() => (window as any).__tf.command({ type: 'aim', on: true }));
    await aimOn();
    await expect.poll(() => page.evaluate(() => (window as any).__tf.state.player.aiming)).toBe(true);
    await page.waitForTimeout(1500);
    expect((await flashing(page))?.on).toBe(false); // no flash before the tap
    // record the flash as it happens (it lasts ~1.1 s; the software-GPU test browser polls slowly)
    await page.evaluate((slot) => {
      const w = window as any;
      w.__flashSeen = null;
      new MutationObserver(() => {
        const b = document.querySelector(`#hotbar .hb[data-h="${slot}"]`) as HTMLElement | null;
        if (b?.hasAttribute('data-flash') && !w.__flashSeen) w.__flashSeen = { at: performance.now() - w.__tapAt, anim: getComputedStyle(b).animationName, dur: getComputedStyle(b).animationDuration, n: getComputedStyle(b).animationIterationCount };
      }).observe(document.getElementById('hotbar')!, { subtree: true, attributes: true, attributeFilter: ['data-flash'], childList: true });
      window.addEventListener('pointerdown', () => { w.__tapAt ??= performance.now(); }, true); // window capture: before the game's document listener
    }, SLOT);
    const fireAt = await centre(page, '[data-btn="fire"]');
    expect(fireAt).not.toBeNull();
    await tap(cdp, fireAt!, 80);
    await expect.poll(() => page.evaluate(() => (window as any).__flashSeen), { timeout: 5_000 }).not.toBeNull();
    const seen = await page.evaluate(() => (window as any).__flashSeen);
    expect(seen.anim).toBe('tf-hb-flash');
    expect(seen.n).toBe('3');
    expect(seen.at).toBeLessThan(500); // at the tap, not later
    await expect.poll(async () => (await flashing(page))?.on, { timeout: 5_000 }).toBe(false); // brief: it goes by itself
    // the shot: hold the flash (e2e only) and pause the pulse at its peak, then fire again
    await page.evaluate(() => localStorage.setItem('tf_e2e_hold_flash', '1'));
    await aimOn();
    await page.waitForTimeout(1500);
    await tap(cdp, fireAt!, 80);
    await expect.poll(async () => (await flashing(page))?.on, { timeout: 5_000 }).toBe(true);
    const bg = await page.evaluate((slot) => {
      const b = document.querySelector(`#hotbar .hb[data-h="${slot}"]`) as HTMLElement;
      b.removeAttribute('data-flash'); void b.offsetWidth; b.setAttribute('data-flash', ''); // restart: the 3 pulses ended while held
      const a = document.getAnimations().find((x) => (x as CSSAnimation).animationName === 'tf-hb-flash');
      if (!a) return null;
      a.pause();
      a.currentTime = 1100 / 6; // the middle of the first pulse
      const cs = getComputedStyle(b);
      return cs.backgroundColor + ' | ' + cs.outlineColor + ' ' + cs.outlineWidth;
    }, SLOT);
    expect(bg).toMatch(/^rgba?\(224, 69, 58.* \| rgb\(255, 85, 68\) 3px$/);
    // together with COMBAT's line
    const line = lang === 'ru' ? 'Праща сломана — нажми на неё внизу ещё раз, чтобы починить' : 'The sling is broken — tap it again on the bar below to repair';
    await expect.poll(() => page.evaluate((line) => document.body.innerText.includes(line), line), { timeout: 5_000 }).toBe(true);
    expect(await page.evaluate(() => (window as any).__tf.state.projectiles.length)).toBe(0);
    await page.screenshot({ path: `docs/shots/liveops-hotbar-flash-${lang}-956x440.png` });
    await page.evaluate(() => localStorage.removeItem('tf_e2e_hold_flash'));
    await expect.poll(async () => (await flashing(page))?.on, { timeout: 5_000 }).toBe(false);
    if (lang === 'ru') { // Family: the throw goes, nothing to point at
      await page.evaluate(() => (window as any).__tf.command({ type: 'setFamily', on: true }));
      await expect.poll(() => page.evaluate(() => (window as any).__tf.state.familyMode)).toBe(true);
      await aimOn();
      await page.waitForTimeout(1500);
      const f2 = await centre(page, '[data-btn="fire"]');
      await tap(cdp, f2!, 80);
      await page.waitForTimeout(400);
      expect((await flashing(page))?.on).toBe(false);
    }
    await browser.close();
  });
}
