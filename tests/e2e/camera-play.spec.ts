/**
 * Camera: a crown between the lens and the hero steps aside, a solid pulls the boom in,
 * the glide line shows for the first moment on a horse, the toddler card hides the ride hint,
 * and Settings has the same switches. 956×440. ?cam=0 is the old boom.
 */
import { test, expect } from '@playwright/test';
import { mkdirSync } from 'node:fs';
import { APP, SWIFT } from './helpers/touch';

async function boot(query: string) {
  const { chromium } = await import('@playwright/test');
  const browser = await chromium.launch({ headless: true, args: SWIFT });
  const context = await browser.newContext({ viewport: { width: 956, height: 440 }, hasTouch: true, isMobile: true });
  const page = await context.newPage();
  await page.goto(APP + query, { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => !!(window as unknown as { __tf?: { goCamp?: unknown } }).__tf?.goCamp, null, { timeout: 90_000 });
  await page.evaluate(() => {
    const gate = document.getElementById('rotateGate');
    if (gate) (gate as HTMLElement).hidden = true;
    document.getElementById('hud')?.classList.remove('portrait-blocked');
    const tf = (window as unknown as { __tf: { command: (c: unknown) => void; goCamp: () => void; state: { quests?: { scenes?: unknown[] }; story?: { card?: unknown } } } }).__tf;
    tf.command({ type: 'setQuality', q: 'low' });
    tf.goCamp();
    if (tf.state.quests?.scenes) tf.state.quests.scenes.length = 0;
    if (tf.state.story) tf.state.story.card = null;
  });
  await page.addStyleTag({ content: '#q1-scene,#tutorial,#storyCard{display:none!important}' });
  return { browser, page };
}

/** Stand so the nearest tree sits between the hero and the boom. */
async function standBehindTree(page: import('@playwright/test').Page) {
  await page.waitForFunction(() => !!(window as unknown as { __tfCam?: { tree: unknown } }).__tfCam?.tree, null, { timeout: 20_000 });
  await page.evaluate(() => {
    const w = window as unknown as {
      __tf: { game: { heightAt: (x: number, z: number) => number }; state: { player: { position: { x: number; y: number; z: number }; yaw: number; pitch: number } }; command: (c: unknown) => void };
      __tfCam: { tree: { x: number; y: number; z: number } };
    };
    const t = w.__tfCam.tree;
    const p = w.__tf.state.player;
    p.position.x = t.x;
    p.position.z = t.z + 2.8;
    p.position.y = w.__tf.game.heightAt(p.position.x, p.position.z) + 1;
    p.yaw = 0;
    p.pitch = 0;
    w.__tf.command({ type: 'look', yaw: 0, pitch: 0 });
  });
}

test('a crown between the camera and the hero steps aside', async () => {
  test.setTimeout(120_000);
  mkdirSync('docs/shots', { recursive: true });
  const before = await boot('?gpu=1&cam=0');
  await standBehindTree(before.page);
  await before.page.waitForTimeout(600);
  await before.page.screenshot({ path: 'docs/shots/cam-before-956x440.png' });
  const fadedBefore = await before.page.evaluate(() => (window as unknown as { __tfCam: { faded: number } }).__tfCam.faded);
  expect(fadedBefore).toBe(0);
  await before.browser.close();

  const after = await boot('?gpu=1&cam=1');
  await standBehindTree(after.page);
  await after.page.waitForFunction(() => (window as unknown as { __tfCam: { faded: number } }).__tfCam.faded > 0, null, { timeout: 8_000 });
  await after.page.screenshot({ path: 'docs/shots/cam-after-956x440.png' });
  await after.browser.close();
});

test('a stone in the boom pulls the camera closer', async () => {
  test.setTimeout(120_000);
  const { browser, page } = await boot('?gpu=1&cam=1');
  await page.waitForTimeout(400);
  const parked = await page.evaluate(() => {
    const w = window as unknown as {
      __tf: { state: { resources: { kind: string; hp: number; x: number; y: number; z: number }[] } };
      __tfCam: { x: number; y: number; z: number; boom: number };
    };
    const rock = w.__tf.state.resources.find((r) => r.kind === 'stone' && r.hp > 0);
    if (!rock) return 0;
    const before = w.__tfCam.boom;
    rock.x = w.__tfCam.x;
    rock.z = w.__tfCam.z;
    rock.y = w.__tfCam.y - 1.2;
    return before;
  });
  expect(parked).toBeGreaterThan(4);
  await page.waitForFunction((limit) => (window as unknown as { __tfCam: { boom: number } }).__tfCam.boom < limit, parked - 0.8, { timeout: 8_000 });
  await page.screenshot({ path: 'docs/shots/cam-pull-956x440.png' });
  await browser.close();
});

test('glide line, toddler card hides the ride hint, settings switches', async () => {
  test.setTimeout(180_000);
  const glide = await boot('?gpu=1&cam=1&ridefeel=1');
  await glide.page.evaluate(() => {
    const tf = (window as unknown as { __tf: { command: (c: unknown) => void; state: { player: { position: { x: number; z: number } }; horses: { tamed?: boolean; summoned?: boolean; x: number; z: number; y: number }[] }; game: { heightAt: (x: number, z: number) => number } } }).__tf;
    const h = tf.state.horses.find((x) => x.tamed) ?? tf.state.horses[0]!;
    h.tamed = true;
    h.summoned = true;
    const p = tf.state.player.position;
    h.x = p.x + 1.2;
    h.z = p.z;
    h.y = tf.game.heightAt(h.x, h.z);
    tf.command({ type: 'mount' });
  });
  const line = glide.page.locator('#tf-cam-glide');
  await expect(line).toBeVisible({ timeout: 8_000 });
  await expect(line).toContainText(/catching up|догоняет/);
  await glide.page.screenshot({ path: 'docs/shots/cam-glide-956x440.png' });
  await glide.browser.close();

  const tod = await boot('?gpu=1&cam=1&todbeat=1');
  await tod.page.evaluate(() => {
    const tf = (window as unknown as { __tf: { command: (c: unknown) => void; state: { player: { position: { x: number; z: number } }; horses: { tamed?: boolean; summoned?: boolean; x: number; z: number; y: number }[] }; game: { heightAt: (x: number, z: number) => number } } }).__tf;
    const h = tf.state.horses.find((x) => x.tamed) ?? tf.state.horses[0]!;
    h.tamed = true;
    h.summoned = true;
    const p = tf.state.player.position;
    h.x = p.x + 1.2;
    h.z = p.z;
    h.y = tf.game.heightAt(h.x, h.z);
    tf.command({ type: 'mount' });
  });
  await expect(tod.page.locator('#tf-toddler-off')).toBeVisible({ timeout: 8_000 });
  await expect(tod.page.locator('#tf-ride-hint')).toBeHidden();
  await tod.page.screenshot({ path: 'docs/shots/cam-toddler-hint-956x440.png' });
  await tod.browser.close();

  const settings = await boot('?gpu=1&cam=1');
  await settings.page.evaluate(() => {
    (window as unknown as { __tf: { command: (c: unknown) => void } }).__tf.command({ type: 'openPanel', panel: 'controls' });
  });
  const box = settings.page.locator('[data-sec="c-look"] #tf-play-flags');
  await expect(box).toBeVisible({ timeout: 8_000 });
  await expect(box.locator('input')).toHaveCount(4);
  await expect(box.locator('[data-play="cam"]')).toBeChecked();
  await box.scrollIntoViewIfNeeded();
  await settings.page.screenshot({ path: 'docs/shots/cam-settings-956x440.png' });
  await box.locator('[data-play="cam"]').click();
  const saved = await settings.page.evaluate(() => localStorage.getItem('tf.play.flags'));
  expect(saved).toContain('"cam":false');
  await settings.browser.close();
});

test('a conversation pulls the camera to the side', async () => {
  test.setTimeout(120_000);
  const { browser, page } = await boot('?gpu=1&cam=1');
  await page.evaluate(() => {
    const tf = (window as unknown as {
      __tf: {
        state: {
          player: { position: { x: number; y: number; z: number } };
          npcs: { id: string; x: number; y: number; z: number }[];
          dialog: unknown;
        };
        game: { heightAt: (x: number, z: number) => number };
      };
    }).__tf;
    const n = tf.state.npcs[0];
    if (!n) return;
    const p = tf.state.player.position;
    n.x = p.x + 2.2;
    n.z = p.z;
    n.y = tf.game.heightAt(n.x, n.z);
    tf.state.dialog = {
      npcId: n.id,
      villageId: '',
      tab: 'root',
      lineKey: 'greet',
      offer: { give: {}, take: {} },
      giftItem: null,
      hireDays: 1,
      questId: null,
    };
  });
  await page.waitForTimeout(900);
  await page.screenshot({ path: 'docs/shots/cam-talk-956x440.png' });
  const side = await page.evaluate(() => {
    const w = window as unknown as { __tf: { state: { player: { position: { z: number } } } }; __tfCam: { z: number } };
    return Math.abs(w.__tfCam.z - w.__tf.state.player.position.z);
  });
  expect(side).toBeGreaterThan(1.2);
  await browser.close();
});

test('the first pinch says two fingers zoom', async () => {
  test.setTimeout(120_000);
  const { browser, page } = await boot('?gpu=1&cam=1');
  const pad = page.locator('#lookPad');
  const box = await pad.boundingBox();
  expect(box).toBeTruthy();
  const x = box!.x + box!.width * 0.7;
  const y = box!.y + box!.height * 0.4;
  await page.evaluate(({ x, y }) => {
    const el = document.getElementById('lookPad')!;
    const fire = (type: string, id: number, cx: number, cy: number) => {
      el.dispatchEvent(new PointerEvent(type, { pointerId: id, clientX: cx, clientY: cy, bubbles: true, pointerType: 'touch' }));
    };
    fire('pointerdown', 7, x, y);
    fire('pointerdown', 8, x + 40, y);
    fire('pointermove', 8, x + 110, y);
    fire('pointermove', 7, x - 30, y);
  }, { x, y });
  const hint = page.locator('#tf-pinch-hint');
  await expect(hint).toBeVisible({ timeout: 4_000 });
  await expect(hint).toContainText(/Two fingers|Два пальца/);
  await page.screenshot({ path: 'docs/shots/cam-pinch-956x440.png' });
  await browser.close();
});

test('gallop opens the lens, and the frame stays inside the draw cap', async () => {
  test.setTimeout(180_000);
  const off = await boot('?gpu=1&cam=0');
  await off.page.waitForTimeout(700);
  const before = await off.page.evaluate(() => (window as unknown as { __tf: { sceneInfo: () => { drawCalls: number; triangles: number; treeBatches: number } } }).__tf.sceneInfo());
  await off.page.screenshot({ path: 'docs/shots/cam-draws-before-956x440.png' });
  await off.browser.close();

  const on = await boot('?gpu=1&cam=1');
  await on.page.waitForTimeout(700);
  const after = await on.page.evaluate(() => (window as unknown as { __tf: { sceneInfo: () => { drawCalls: number; triangles: number; treeBatches: number } } }).__tf.sceneInfo());
  await on.page.screenshot({ path: 'docs/shots/cam-draws-after-956x440.png' });
  console.log(JSON.stringify({ before, after }));
  expect(before.drawCalls).toBeLessThanOrEqual(146);
  expect(after.drawCalls).toBeLessThanOrEqual(146);
  expect(Math.abs(after.drawCalls - before.drawCalls)).toBeLessThanOrEqual(2);
  expect(Math.abs(after.triangles - before.triangles)).toBeLessThan(3000);
  expect(after.treeBatches).toBe(before.treeBatches);

  await on.page.evaluate(() => {
    const tf = (window as unknown as { __tf: { command: (c: unknown) => void; state: { player: { position: { x: number; z: number }; rideGear?: string }; horses: { tamed?: boolean; summoned?: boolean; x: number; z: number; y: number }[] }; game: { heightAt: (x: number, z: number) => number } } }).__tf;
    const h = tf.state.horses.find((x) => x.tamed) ?? tf.state.horses[0]!;
    h.tamed = true;
    h.summoned = true;
    const p = tf.state.player.position;
    h.x = p.x + 1.2;
    h.z = p.z;
    h.y = tf.game.heightAt(h.x, h.z);
    tf.command({ type: 'mount' });
    tf.command({ type: 'rideGear', gear: 'gallop' });
  });
  await on.page.waitForFunction(() => (window as unknown as { __tfCam: { fov: number } }).__tfCam.fov > 62, null, { timeout: 8_000 });
  await on.page.screenshot({ path: 'docs/shots/cam-gallop-956x440.png' });
  await on.browser.close();
});
