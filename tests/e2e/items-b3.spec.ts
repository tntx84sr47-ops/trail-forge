import { test, expect, type Page } from '@playwright/test';
import { launch, touch, centerOf } from './helpers/touch';

/**
 * ITEMS B3 (T-28 rest) at 956x440 with real CDP touches: stand at a tree's weak spot (chip under the aim dot says so),
 * hold Action → the cycle is marked as a weak-spot hit; load bar is visible top-left and never covers the aim dot;
 * overloading shows the text label + toast. SwiftShader: browser correctness only, no GPU / phone claim.
 */
const VP = { width: 956, height: 440 };
type TF = { state: any; game: { heightAt: (x: number, z: number) => number }; command: (c: unknown) => void }; // eslint-disable-line @typescript-eslint/no-explicit-any

async function dismiss(page: Page) {
  await page.evaluate(() => {
    document.getElementById('tutSkip')?.click();
    const g = document.getElementById('rotateGate');
    if (g) (g as HTMLElement).hidden = true;
  });
}

function weakAngle(id: string) {
  let h = 2166136261;
  for (let i = 0; i < id.length; i++) h = Math.imul(h ^ id.charCodeAt(i), 16777619);
  h = Math.imul(h ^ (h >>> 16), 0x85ebca6b);
  h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35);
  h ^= h >>> 16;
  return ((h >>> 0) / 4294967296) * Math.PI * 2;
}

const box = (page: Page, sel: string) => page.locator(sel).boundingBox();

test('ITEMS-B3: weak-spot chop with real touch, load bar visible and clear of the aim dot, overload label', async () => {
  test.setTimeout(150_000);
  const { browser, page, cdp } = await launch(VP);
  await dismiss(page);
  // Start kit is "light" (B3 fix): bar shows, no label.
  expect(await page.locator('#wtBar b').textContent()).toBe('');
  await expect(page.locator('#wtBar')).not.toHaveClass(/over|heavy/);

  const node = await page.evaluate((src) => {
    const weak = new Function('return ' + src)() as (id: string) => number;
    const t = (window as unknown as { __tf: TF }).__tf;
    const st = t.state;
    const n = st.resources.find((r: { kind: string; hp: number }) => r.kind === 'tree' && r.hp > 0);
    n.hp = n.maxHp = 500;
    for (const r of st.resources) if (r !== n) r.x += 600;
    const a = weak(n.id);
    st.player.position.x = n.x + Math.cos(a) * 1.6;
    st.player.position.z = n.z + Math.sin(a) * 1.6;
    st.player.position.y = t.game.heightAt(st.player.position.x, st.player.position.z) + 0.1;
    st.player.yaw = Math.atan2(n.x - st.player.position.x, n.z - st.player.position.z);
    st.hotbar[0] = 'axe';
    t.command({ type: 'hotbar', index: 0 });
    st.hotbarIndex = 0;
    return { id: n.id, hp: n.hp };
  }, weakAngle.toString());
  for (let i = 0; i < 3; i++)
    await page.evaluate(() => [...document.querySelectorAll('button')].find((b) => /^(Skip|Пропустить)$/.test(b.textContent?.trim() ?? '') && b.offsetParent)?.click()); // story card, not part of this test
  await page.waitForTimeout(400);
  // Owner 2026-12-06 (lead 32c95fb): the weak-spot HUD chip is parked behind WEAK_SPOT_HINT_ON = false; the mechanic stays.
  // While parked the chip must stay hidden; the chop below still hits the weak spot (state.player.work.weak).
  await expect(page.locator('#weakChip')).toBeHidden();

  const action = await centerOf(page, '[data-btn="action"]');
  await touch(cdp, 'touchStart', [{ ...action, id: 1 }]);
  await page.waitForFunction(() => (window as unknown as { __tf: TF }).__tf.state.player.work?.weak === true, null, { timeout: 20_000, polling: 50 });
  await page.waitForTimeout(1500);
  await page.screenshot({ path: 'docs/shots/items-b3-weakspot-956x440.png' });
  await touch(cdp, 'touchEnd', []);
  const hp = await page.evaluate((id) => (window as unknown as { __tf: TF }).__tf.state.resources.find((r: { id: string }) => r.id === id).hp, node.id);
  expect(hp).toBeLessThan(node.hp);

  // Half load: the bar is shown (real height and opacity), and never over the aim dot.
  await page.evaluate(() => {
    const st = (window as unknown as { __tf: TF }).__tf.state;
    st.inventory.push({ id: 'brick', qty: 25 }); // E1 capacity 150 kg at L1
  });
  await expect(page.locator('#wtBar')).toHaveClass(/warn/, { timeout: 5000 });
  await page.waitForTimeout(400);
  const shown = await page.evaluate(() => {
    const el = document.getElementById('wtBar')!;
    return [el.getBoundingClientRect().height, Number(getComputedStyle(el).opacity)];
  });
  expect(shown[0]).toBeGreaterThan(8);
  expect(shown[1]).toBeGreaterThan(0.5);
  await page.evaluate(() => {
    const d = document.getElementById('centerDot');
    if (d) d.hidden = false;
  });
  const dot = (await box(page, '#centerDot'))!;
  const bar = (await box(page, '#wtBar'))!;
  const overlap = !(bar.x + bar.width < dot.x || dot.x + dot.width < bar.x || bar.y + bar.height < dot.y || dot.y + dot.height < bar.y);
  expect(overlap).toBe(false);

  // Overload → text label (not only colour) + toast.
  await page.evaluate(() => {
    const st = (window as unknown as { __tf: TF }).__tf.state;
    st.inventory.push({ id: 'brick', qty: 70 });
  });
  await expect(page.locator('#wtBar')).toHaveClass(/over/, { timeout: 5000 });
  await expect(page.locator('#wtBar b')).not.toHaveText('');
  await page.waitForTimeout(1300);
  await page.screenshot({ path: 'docs/shots/items-b3-overload-956x440.png' });
  await browser.close();
});
