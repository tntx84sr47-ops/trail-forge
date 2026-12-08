import { test, expect } from '@playwright/test';
import { launch } from './helpers/touch';

/* LEAD S-98c591f: at a tree with a broken axe the gather card says «Axe is broken — …» instead of «Tree · axe · Action». 956x440, EN. Emulated. */
/* eslint-disable @typescript-eslint/no-explicit-any */
test('LEAD gather card tells about a broken axe @956x440', async () => {
  test.setTimeout(150_000);
  const { browser, page } = await launch({ width: 956, height: 440 });
  await page.evaluate(() => {
    document.getElementById('tutSkip')?.click();
    setInterval(() => document.querySelectorAll('.q1-scene').forEach((e) => e.remove()), 150);
    const tf = (window as any).__tf; const s = tf.state;
    const t = s.resources.filter((r: any) => r.kind === 'tree').sort((a: any, b: any) => Math.hypot(a.x - s.player.x, a.z - s.player.z) - Math.hypot(b.x - s.player.x, b.z - s.player.z))[0];
    s.player.x = t.x + 1.4; s.player.z = t.z;
  });
  const card = page.locator('#gatherBar .gather-card b');
  await expect(card).toContainText('Tree', { timeout: 20_000 });
  await page.evaluate(() => {
    const s = (window as any).__tf.state;
    s.hotbarIndex = Math.max(0, s.hotbar.indexOf('axe'));
    for (const r of s.inventory) if (r.id === 'axe' && r.uid) r.dur = 0;
    s.toolDurability.axe = 0;
  });
  await expect(card).toContainText('broken', { timeout: 10_000 });
  await page.screenshot({ path: 'docs/shots/lead-gather-broken-956x440.png' });
  // S-aedfecc: a real tap on the card opens the repair window
  const { centerOf, tap } = await import('./helpers/touch');
  const cdp = await page.context().newCDPSession(page);
  await page.waitForTimeout(500);
  await tap(cdp, await centerOf(page, '#gatherBar .gather-fix'), 80);
  await expect(page.locator('#itemsOv:not([hidden])').first()).toBeVisible({ timeout: 10_000 });
  await expect(page.locator('#itemsOv .rp-row.on')).toContainText('Axe'); // the broken tool is the one selected
  await page.screenshot({ path: 'docs/shots/lead-gather-repair-open-956x440.png' });
  await browser.close();
});
