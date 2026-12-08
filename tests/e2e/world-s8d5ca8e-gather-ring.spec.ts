import { test, expect } from '@playwright/test';
import { launch } from './helpers/touch';

/* WORLD S-8d5ca8e: at a tree with a broken axe the gold ring over the tree turns grey with a 🔧 (Family keeps «hold»:
 * hands still gather; Classic says «Broken»); repaired → gold again. 956x440, EN. Chromium emulation, not a physical iPhone. */
/* eslint-disable @typescript-eslint/no-explicit-any */
test('gather ring: grey with 🔧 while the axe is broken @956x440', async () => {
  test.setTimeout(150_000);
  const { browser, page } = await launch({ width: 956, height: 440 });
  await page.evaluate(() => {
    document.getElementById('tutSkip')?.click();
    setInterval(() => document.querySelectorAll('.q1-scene').forEach((e) => e.remove()), 150);
    const tf = (window as any).__tf; const s = tf.state;
    const t = s.resources.filter((r: any) => r.kind === 'tree').sort((a: any, b: any) => Math.hypot(a.x - s.player.x, a.z - s.player.z) - Math.hypot(b.x - s.player.x, b.z - s.player.z))[0];
    s.player.x = t.x + 1.4; s.player.z = t.z;
    s.hotbarIndex = Math.max(0, s.hotbar.indexOf('axe'));
  });
  const ring = page.locator('#worldPrompt .wp-ring');
  await expect(ring).toHaveCount(1, { timeout: 20_000 });
  await expect(page.locator('#worldPrompt .wp-broken')).toHaveCount(0);
  const stroke = () => page.evaluate(() => getComputedStyle(document.querySelector('#worldPrompt .wp-ring circle')!).stroke);
  const gold = await stroke();
  // the axe breaks — Classic world
  await page.evaluate(() => {
    const s = (window as any).__tf.state;
    s.familyMode = false;
    for (const r of s.inventory) if (r.id === 'axe' && r.uid) r.dur = 0;
    s.toolDurability.axe = 0;
  });
  await expect(page.locator('#worldPrompt .wp-ring.wp-broken')).toHaveCount(1, { timeout: 10_000 });
  await expect(page.locator('#worldPrompt .wp-ico')).toHaveText('🔧');
  await expect(page.locator('#worldPrompt .wp-hold')).toHaveText('Broken');
  expect(await stroke()).toBe('rgba(150, 150, 150, 0.85)');
  expect(await stroke()).not.toBe(gold);
  await page.screenshot({ path: 'docs/shots/world-s8d5ca8e-ring-broken-956x440.png' });
  // Family: hands still gather, so «hold» stays — the ring is still grey with 🔧
  await page.evaluate(() => { (window as any).__tf.state.familyMode = true; });
  await expect(page.locator('#worldPrompt .wp-hold')).toHaveText('hold', { timeout: 5000 });
  await expect(page.locator('#worldPrompt .wp-ring.wp-broken')).toHaveCount(1);
  // repaired → gold ring and the tool icon again
  await page.evaluate(() => {
    const s = (window as any).__tf.state;
    for (const r of s.inventory) if (r.id === 'axe' && r.uid) r.dur = 100;
    s.toolDurability.axe = 100;
  });
  await expect(page.locator('#worldPrompt .wp-broken')).toHaveCount(0, { timeout: 5000 });
  expect(await stroke()).toBe(gold);
  await browser.close();
});

/* S-b68972b: the same grey ring + 🔧 for a broken pick on stone and a broken sickle on fibre (not only the axe on a tree). */
test('gather ring: broken pick on stone, broken sickle on fibre @956x440', async () => {
  test.setTimeout(150_000);
  const { browser, page } = await launch({ width: 956, height: 440 });
  await page.evaluate(() => {
    document.getElementById('tutSkip')?.click();
    setInterval(() => document.querySelectorAll('.q1-scene').forEach((e) => e.remove()), 150);
    (window as any).__tf.state.familyMode = false;
  });
  for (const [kind, tool] of [['stone', 'pick'], ['fiber', 'sickle']] as const) {
    const ok = await page.evaluate(([kind, tool]) => {
      const s = (window as any).__tf.state;
      const p = s.player.position;
      const n = s.resources.filter((r: any) => r.kind === kind && r.hp > 0).sort((a: any, b: any) => Math.hypot(a.x - p.x, a.z - p.z) - Math.hypot(b.x - p.x, b.z - p.z))[0];
      if (!n || !s.hotbar.includes(tool)) return false;
      p.x = n.x + 1.2; p.z = n.z; p.y = (window as any).__tf.game.heightAt(p.x, p.z) + 0.1;
      s.hotbarIndex = s.hotbar.indexOf(tool);
      for (const r of s.inventory) if (r.id === tool && r.uid) r.dur = 0;
      s.toolDurability[tool] = 0;
      return true;
    }, [kind, tool]);
    expect(ok, `${kind} node and ${tool} on the hotbar`).toBe(true);
    await expect(page.locator('#worldPrompt .wp-ring.wp-broken')).toHaveCount(1, { timeout: 10_000 });
    await expect(page.locator('#worldPrompt .wp-ico')).toHaveText('🔧');
    await expect(page.locator('#gatherBar .gather-card b')).toContainText('broken');
    await page.screenshot({ path: `docs/shots/world-s68972b-ring-${tool}-956x440.png` });
  }
  await browser.close();
});
