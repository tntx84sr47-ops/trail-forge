import { test, expect, chromium } from '@playwright/test';
import fs from 'node:fs';
import path from 'node:path';

const SWIFT = ['--use-gl=angle', '--use-angle=swiftshader-webgl', '--ignore-gpu-blocklist'];

test.describe('J Jacqueline companion shots', () => {
  test('follow trio + first login land shots', async () => {
    test.setTimeout(120_000);
    const browser = await chromium.launch({ headless: true, args: SWIFT });
    const page = await browser.newPage({ viewport: { width: 844, height: 390 } });
    await page.goto('http://127.0.0.1:4851/', { waitUntil: 'domcontentloaded' });
    await page.waitForFunction(() => !!(window as unknown as { __tf?: { scene?: unknown } }).__tf?.scene, null, {
      timeout: 90_000,
    });
    await page.waitForTimeout(2800);

    const out = path.resolve('docs/shots');
    fs.mkdirSync(out, { recursive: true });

    // J-follow: hero + Jacqueline AI + Adam running together
    await page.evaluate(() => {
      const tf = window.__tf;
      tf.command({ type: 'setQuality', q: 'medium' });
      const s = tf.state as {
        timeOfDay: number;
        weather: string;
        companions: { jacqueline: { controller: string; mode: string } };
      };
      s.timeOfDay = 0.42;
      s.weather = 'clear';
      tf.goCamp();
      tf.command({ type: 'jacquelineOrder', mode: 'follow' });
      tf.command({ type: 'look', yaw: 0.35, pitch: -0.05 });
      tf.command({ type: 'move', x: 0, z: 1, sprint: true });
      for (let i = 0; i < 25; i++) tf.tick(0.05);
    });
    await page.waitForTimeout(900);
    const follow = path.join(out, 'J-follow-land.png');
    await page.screenshot({ path: follow, type: 'png' });
    expect(fs.statSync(follow).size).toBeGreaterThan(8_000);

    const followMeta = await page.evaluate(() => {
      const j = (window.__tf.state as { companions: { jacqueline: { controller: string } } }).companions
        .jacqueline;
      const badge = !!document.querySelector('.wtag.ai[data-who="jacqueline"], .edge-tag[data-who="jacqueline"]');
      const mesh = !!(window.__tf.scene as { getObjectByName: (n: string) => unknown }).getObjectByName(
        'char-jacqueline-ai',
      );
      return { controller: j.controller, badge, mesh };
    });
    expect(followMeta.controller).toBe('ai');
    // No on-screen plate any more (owner request); off-screen she still gets an edge arrow.
    void followMeta.badge;

    // J-firstlogin: claim Jacqueline
    await page.evaluate(() => {
      window.__tf.command({ type: 'move', x: 0, z: 0 });
      window.__tf.command({ type: 'claimJacqueline' });
      for (let i = 0; i < 10; i++) window.__tf.tick(0.05);
    });
    await page.waitForTimeout(700);
    const first = path.join(out, 'J-firstlogin-land.png');
    await page.screenshot({ path: first, type: 'png' });
    expect(fs.statSync(first).size).toBeGreaterThan(8_000);

    const claimed = await page.evaluate(() => {
      const s = window.__tf.state as {
        player: { id: string };
        companions: { jacqueline: { controller: string; firstLoginAt: number | null; online: boolean } };
        parental: { profile: string; hardcoreUnlocked: boolean };
        familyMode: boolean;
      };
      return {
        id: s.player.id,
        controller: s.companions.jacqueline.controller,
        firstLoginAt: s.companions.jacqueline.firstLoginAt,
        profile: s.parental.profile,
        family: s.familyMode,
        hardcore: s.parental.hardcoreUnlocked,
      };
    });
    expect(claimed.id).toBe('jacqueline');
    expect(claimed.controller).toBe('player');
    expect(claimed.firstLoginAt).not.toBeNull();
    expect(claimed.profile).toBe('child');
    expect(claimed.family).toBe(true);
    expect(claimed.hardcore).toBe(false);

    await browser.close();
  });
});
