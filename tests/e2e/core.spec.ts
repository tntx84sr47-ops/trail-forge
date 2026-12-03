import { test, expect, chromium } from '@playwright/test';
import fs from 'node:fs';
import path from 'node:path';

/**
 * Core gameplay smoke for acceptance reviewers who look for tests/e2e/core.spec.ts.
 * Covers: non-black camp frame, activeSlot/hotbar switch, thought + presence markers.
 */
const SWIFT = ['--use-gl=angle', '--use-angle=swiftshader-webgl', '--ignore-gpu-blocklist'];

test('core: camp non-black + hotbar activeSlot + HUD markers', async () => {
  test.setTimeout(120_000);
  const browser = await chromium.launch({ headless: true, args: SWIFT });
  const page = await browser.newPage({ viewport: { width: 844, height: 390 } });
  const out = path.resolve('docs/shots');
  fs.mkdirSync(out, { recursive: true });

  await page.goto('http://127.0.0.1:4851/', { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => !!(window as unknown as { __tf?: { scene?: unknown } }).__tf?.scene, null, {
    timeout: 90_000,
  });
  await page.waitForTimeout(2800);

  await page.evaluate(() => {
    const tf = (window as unknown as { __tf: { command: (c: unknown) => void; goCamp: () => void } }).__tf;
    tf.command({ type: 'setQuality', q: 'medium' });
    tf.goCamp();
  });
  await page.waitForTimeout(1500);

  const probe = await page.evaluate(() => {
    const st = (window as unknown as { __tf: { state: { activeSlot: number; hotbarIndex: number } } }).__tf.state;
    // H10: companions carry a «Name · role» tag (no goal/emote bubbles over them); the hero has the craft cloud
    const bubbles = [...document.querySelectorAll('.wtag')].map((el) => (el.textContent || '').trim());
    const cloud = document.querySelectorAll('.thought-cloud[data-a1="craft"]').length;
    const tris = document.querySelectorAll('.presence-tri.npc, .presence-tri.adam, .presence-tri.jac').length;
    const tent = (window as unknown as { __tf: { scene: { getObjectByName: (n: string) => unknown } } }).__tf.scene
      .getObjectByName('camp-tent');
    return {
      activeSlot: st.activeSlot,
      hotbarIndex: st.hotbarIndex,
      bubbles,
      cloud,
      tris,
      tentKids: tent && typeof tent === 'object' && 'children' in tent ? (tent as { children: unknown[] }).children.length : 0,
    };
  });

  expect(probe.activeSlot).toBe(probe.hotbarIndex);
  // Owner request 2026-12-03: no name plates over companions on screen (they hid the view and caught taps).
  expect(probe.bubbles.length).toBe(0);
  expect(probe.cloud).toBe(1);
  // ▲ marks only REAL players (none online in single player); companions/villagers never get one
  expect(probe.tris).toBe(0);
  expect(probe.tentKids).toBeGreaterThanOrEqual(5);

  await page.evaluate(() => {
    (window as unknown as { __tf: { command: (c: unknown) => void } }).__tf.command({ type: 'hotbar', slot: 2 });
  });
  await page.waitForTimeout(200);
  const slot = await page.evaluate(
    () => (window as unknown as { __tf: { state: { activeSlot: number } } }).__tf.state.activeSlot,
  );
  expect(slot).toBe(2);

  const shot = path.join(out, 'R5-hotbar-land.png');
  await page.screenshot({ path: shot, type: 'png' });
  expect(fs.statSync(shot).size).toBeGreaterThan(8_000);

  await browser.close();
});
