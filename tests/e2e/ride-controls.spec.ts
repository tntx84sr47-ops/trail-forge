/**
 * Touch, 956×440: Mount beside the horse, Dismount while riding, a pace tap changes speed.
 */
import { test, expect } from '@playwright/test';
import { mkdirSync } from 'node:fs';
import { APP, SWIFT } from './helpers/touch';

test('ride controls: mount, dismount, pace on touch', async () => {
  test.setTimeout(150_000);
  mkdirSync('docs/shots', { recursive: true });
  const { chromium } = await import('@playwright/test');
  const browser = await chromium.launch({ headless: true, args: SWIFT });
  const context = await browser.newContext({ viewport: { width: 956, height: 440 }, hasTouch: true, isMobile: true });
  await context.addInitScript(() => {
    try {
      localStorage.setItem('tf.locale', 'en');
      localStorage.removeItem('tf.ride.hint');
    } catch {
      /* ignore */
    }
  });
  const page = await context.newPage();
  await page.goto(APP + '?gpu=1', { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => !!(window as unknown as { __tf?: { goCamp?: unknown } }).__tf?.goCamp, null, { timeout: 90_000 });
  // The opening story card sits on top of the world and swallows taps. Hide it; the test is the horse, not the prologue.
  await page.addStyleTag({ content: '#q1-scene,#tutorial,#storyCard,#storyPrompt{display:none!important}' });

  await page.evaluate(() => {
    const gate = document.getElementById('rotateGate');
    if (gate) (gate as HTMLElement).hidden = true;
    document.getElementById('hud')?.classList.remove('portrait-blocked');
    const tf = (window as unknown as { __tf: { command: (c: unknown) => void; goCamp: () => void; state: { quests?: { scenes?: unknown[] }; story?: { card?: unknown }; player: { position: { x: number; z: number; y: number }; mounted: boolean }; horses: { tamed?: boolean; summoned?: boolean; mounted?: boolean; x: number; y: number; z: number }[] }; game: { heightAt: (x: number, z: number) => number } } }).__tf;
    tf.command({ type: 'setQuality', q: 'low' });
    tf.goCamp();
    document.getElementById('tutSkip')?.click();
    const st = tf.state;
    if (st.quests?.scenes) st.quests.scenes.length = 0;
    setInterval(() => { if (st.quests?.scenes) st.quests.scenes.length = 0; }, 100);
    if (st.story) st.story.card = null;
    const h = st.horses.find((x) => x.tamed) ?? st.horses[0]!;
    h.tamed = true;
    h.summoned = true;
    h.mounted = false;
    const p = st.player.position;
    h.x = p.x + 1.5;
    h.z = p.z + 0.4;
    h.y = tf.game.heightAt(h.x, h.z);
    st.player.mounted = false;
  });

  const mountBtn = page.locator('#tf-mount');
  await expect(mountBtn).toBeVisible({ timeout: 20_000 });
  await expect(mountBtn).toContainText(/Mount|Сесть/);
  await page.screenshot({ path: 'docs/shots/ride-controls-mount-956x440.png' });

  await mountBtn.tap({ force: true });
  await page.waitForFunction(() => (window as unknown as { __tf: { state: { player: { mounted: boolean } } } }).__tf.state.player.mounted, null, { timeout: 10_000 });
  await expect(mountBtn).toContainText(/Dismount|Спешиться/);
  await expect(page.locator('#tf-ride-gears')).toBeVisible();
  await expect(page.locator('#tf-ride-hint')).toBeVisible();
  const overlap = await page.evaluate(() => {
    const m = document.getElementById('tf-mount')!.getBoundingClientRect();
    const hits: string[] = [];
    for (const id of ['tf-ride-gears', 'tf-horse-aa', 'tf-ride-hint', 'minimapWrap']) {
      const el = document.getElementById(id);
      if (!el || (el as HTMLElement).hidden) continue;
      const r = el.getBoundingClientRect();
      const ow = Math.min(m.right, r.right) - Math.max(m.left, r.left);
      const oh = Math.min(m.bottom, r.bottom) - Math.max(m.top, r.top);
      if (ow > 2 && oh > 2) hits.push(`${id} ${Math.round(ow)}x${Math.round(oh)} mount=${Math.round(m.left)},${Math.round(m.top)} ${Math.round(m.width)}x${Math.round(m.height)}`);
    }
    return hits;
  });
  expect(overlap, overlap.join(' | ')).toEqual([]);
  await page.screenshot({ path: 'docs/shots/ride-controls-mounted-956x440.png' });

  const dashHidden = await page.evaluate(() => {
    const el = document.querySelector('#tf-horse-aa [data-ha="dash"]') as HTMLElement | null;
    return !el || getComputedStyle(el).display === 'none';
  });
  expect(dashHidden).toBe(true);
  await page.evaluate(() => {
    const h = (window as unknown as { __tf: { state: { horses: { mounted?: boolean; dashCd?: number; stamina?: number }[] } } }).__tf.state.horses.find((x) => x.mounted);
    if (h) { h.dashCd = 0; h.stamina = 100; }
    const b = document.querySelector('#tf-ride-gears [data-gear="gallop"]') as HTMLElement;
    b.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, pointerId: 7, pointerType: 'touch' }));
  });
  await page.waitForTimeout(400);
  await page.waitForFunction(() => {
    const h = (window as unknown as { __tf: { state: { horses: { mounted?: boolean; dashT?: number }[] } } }).__tf.state.horses.find((x) => x.mounted);
    return (h?.dashT ?? 0) > 0;
  });
  await page.evaluate(() => {
    const b = document.querySelector('#tf-ride-gears [data-gear="gallop"]') as HTMLElement;
    b.dispatchEvent(new PointerEvent('pointerup', { bubbles: true, pointerId: 7, pointerType: 'touch' }));
  });

  await page.locator('#tf-ride-gears [data-gear="walk"]').tap({ force: true });
  await page.waitForFunction(() => (window as unknown as { __tf: { state: { player: { rideGear?: string } } } }).__tf.state.player.rideGear === 'walk');
  const before = await page.evaluate(() => {
    const p = (window as unknown as { __tf: { state: { player: { position: { x: number; z: number } } } } }).__tf.state.player.position;
    return { x: p.x, z: p.z };
  });
  await page.evaluate(() => {
    const tf = (window as unknown as { __tf: { command: (c: unknown) => void; tick: (dt: number) => void } }).__tf;
    tf.command({ type: 'move', x: 0, z: 1, sprint: true });
    tf.tick(0.4);
  });
  const afterWalk = await page.evaluate((b) => {
    const p = (window as unknown as { __tf: { state: { player: { position: { x: number; z: number }; rideGear?: string } } } }).__tf.state.player.position;
    return { gear: (window as unknown as { __tf: { state: { player: { rideGear?: string } } } }).__tf.state.player.rideGear, d: Math.hypot(p.x - b.x, p.z - b.z) };
  }, before);
  expect(afterWalk.gear).toBe('walk');
  expect(afterWalk.d).toBeGreaterThan(0.15);

  await page.locator('#tf-ride-gears [data-gear="stop"]').tap({ force: true });
  await page.waitForFunction(() => (window as unknown as { __tf: { state: { player: { rideGear?: string } } } }).__tf.state.player.rideGear === 'stop');
  const stopped = await page.evaluate(() => {
    const tf = (window as unknown as { __tf: { command: (c: unknown) => void; tick: (dt: number) => void; state: { player: { position: { x: number; z: number } } } } }).__tf;
    const p = tf.state.player.position;
    const at = { x: p.x, z: p.z };
    tf.command({ type: 'move', x: 0, z: 1, sprint: true });
    tf.tick(0.4);
    return Math.hypot(tf.state.player.position.x - at.x, tf.state.player.position.z - at.z);
  });
  expect(stopped).toBeLessThan(0.05);

  const horseAt = await page.evaluate(() => {
    const st = (window as unknown as { __tf: { state: { horses: { mounted?: boolean; x: number; z: number }[] } } }).__tf.state;
    const h = st.horses.find((x) => x.mounted)!;
    return { x: h.x, z: h.z };
  });
  await mountBtn.tap({ force: true });
  await page.waitForFunction(() => !(window as unknown as { __tf: { state: { player: { mounted: boolean } } } }).__tf.state.player.mounted);
  const off = await page.evaluate((h) => {
    const p = (window as unknown as { __tf: { state: { player: { position: { x: number; z: number }; mounted: boolean } } } }).__tf.state.player.position;
    return { mounted: (window as unknown as { __tf: { state: { player: { mounted: boolean } } } }).__tf.state.player.mounted, d: Math.hypot(p.x - h.x, p.z - h.z) };
  }, horseAt);
  expect(off.mounted).toBe(false);
  expect(off.d).toBeGreaterThan(0.9);
  await page.screenshot({ path: 'docs/shots/ride-controls-dismount-956x440.png' });
  await page.evaluate(() => {
    const tf = (window as unknown as { __tf: { command: (c: unknown) => void; state: { player: { position: { x: number; z: number } }; horses: { tamed?: boolean; x: number; z: number; y: number }[] }; game: { heightAt: (x: number, z: number) => number } } }).__tf;
    const h = tf.state.horses.find((x) => x.tamed)!;
    const p = tf.state.player.position;
    h.x = p.x + 1.2;
    h.z = p.z;
    h.y = tf.game.heightAt(h.x, h.z);
    tf.command({ type: 'mount' });
  });
  await page.waitForFunction(() => (window as unknown as { __tf: { state: { player: { mounted: boolean } } } }).__tf.state.player.mounted);
  const smallHidden = await page.evaluate(() => {
    const el = document.querySelector('#tf-horse-aa [data-ha="ride"]') as HTMLElement | null;
    return !!el && getComputedStyle(el).display === 'none';
  });
  expect(smallHidden).toBe(true);
  await browser.close();
});
