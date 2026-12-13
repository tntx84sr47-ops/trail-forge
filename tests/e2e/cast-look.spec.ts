/**
 * CAST-LOOK: the default father and Adam versus the old meshes (?castlook=0).
 * Phone path (?gpu=1), 956x440. Shots are the real follow camera and a face close-up.
 * Triangle counts are the rig's own visible meshes (not the shadow pass).
 */
import { test, expect, chromium, type Page } from '@playwright/test';
import { APP, SWIFT } from './helpers/touch';
import { writeFileSync } from 'node:fs';

/* eslint-disable @typescript-eslint/no-explicit-any */
const VP = { width: 956, height: 440 };

async function rigCost(page: Page, name: string) {
  return page.evaluate((rigName) => {
    const pa = (window as any).__pa;
    if (!pa || !pa.scenes.length) return null;
    const sc = [...pa.scenes].sort((a, b) => b.children.length - a.children.length)[0];
    const rig = sc.getObjectByName(rigName);
    if (!rig) return { missing: true };
    let tris = 0;
    let calls = 0;
    rig.traverse((o: any) => {
      if (!o.isMesh || !((o.layers?.mask ?? 1) & 1)) return;
      for (let p = o; p; p = p.parent) if (!p.visible) return;
      const g = o.geometry;
      const n = g?.index ? g.index.count : g?.getAttribute?.('position')?.count ?? 0;
      tris += Math.round(n / 3);
      calls += 1;
    });
    return { tris, calls };
  }, name);
}

test('cast look before and after at 956x440', async () => {
  test.setTimeout(420_000);
  const budget: Record<string, unknown> = {};
  for (const [tag, query] of [['before', '?gpu=1&castlook=0'], ['after', '?gpu=1']] as const) {
    const browser = await chromium.launch({ headless: true, args: SWIFT });
    const context = await browser.newContext({ viewport: VP, hasTouch: true, isMobile: true, deviceScaleFactor: 1 });
    await context.addInitScript(() => {
      const w = window as any;
      w.__pa = { scenes: [], renderers: [], cam: null };
      const hook = new EventTarget();
      hook.addEventListener('observe', (e: any) => {
        const o = e.detail;
        if (o?.isScene) w.__pa.scenes.push(o);
        else if (o?.isWebGLRenderer || typeof o?.render === 'function') {
          w.__pa.renderers.push(o);
          const r0 = o.render.bind(o);
          o.render = (sc: any, cam: any) => { w.__pa.cam = cam; return r0(sc, cam); };
        }
      });
      w.__THREE_DEVTOOLS__ = hook;
    });
    const page = await context.newPage();
    const errs: string[] = [];
    page.on('pageerror', (e) => errs.push(e.message));
    await page.goto(APP + query, { waitUntil: 'domcontentloaded' });
    await page.waitForFunction(() => !!(window as any).__tf?.goCamp, null, { timeout: 120_000 });
    await page.evaluate(() => {
      const gate = document.getElementById('rotateGate');
      if (gate) gate.hidden = true;
      document.getElementById('hud')?.classList.remove('portrait-blocked');
      document.getElementById('tutSkip')?.click();
      const tf = (window as any).__tf;
      setInterval(() => { tf.state.quests.scenes.length = 0; tf.state.timeOfDay = 0.42; tf.state.weather = 'clear'; }, 100);
      tf.command({ type: 'setQuality', q: 'high' });
      tf.goCamp();
      const p = tf.state.player.position;
      p.x = 18; p.z = 8;
      p.y = tf.game.heightAt(18, 8);
      tf.state.player.yaw = Math.PI;
      const c = tf.state.companion;
      c.x = p.x + 0.7;
      c.z = p.z + 0.15;
      c.yaw = Math.PI;
      for (const h of tf.state.horses) { h.x = 80; h.z = 80; }
    });
    if (tag === 'after') {
      await expect.poll(() => page.evaluate(() => (window as any).__tfCastLook), { timeout: 60_000 }).toMatchObject({ hero: 'ready', adam: 'ready' });
    } else {
      await page.waitForTimeout(2500);
    }
    await page.waitForTimeout(800);
    await page.screenshot({ path: `docs/shots/cast-play-${tag}-956x440.png` });
    const hero = await rigCost(page, 'char-hero-adult');
    const adam = await rigCost(page, 'char-adam');
    const look = await page.evaluate(() => (window as any).__tfCastLook ?? null);
    await page.evaluate((rigName) => {
      const tf = (window as any).__tf;
      const pa = (window as any).__pa;
      const sc = [...pa.scenes].sort((a, b) => b.children.length - a.children.length)[0];
      const rig = sc.getObjectByName(rigName);
      rig.updateWorldMatrix(true, true);
      const e = rig.matrixWorld.elements;
      const x = e[12], y = e[13], z = e[14];
      const cam = pa.cam.position;
      const dx = cam.x - x, dz = cam.z - z;
      const len = Math.hypot(dx, dz) || 1;
      // A side step from the follow camera. The straight-ahead spot looks at the hair;
      // this quarter-turn is the angle that shows the face.
      (window as any).__face = { x: -dz / len, z: dx / len };
      const head = y + 1.45;
      const f = (window as any).__face;
      tf.camAt([x + f.x * 1.35, head, z + f.z * 1.35], [x, head - 0.02, z]);
    }, 'char-hero-adult');
    await page.waitForTimeout(500);
    await page.screenshot({ path: `docs/shots/cast-hero-close-${tag}-956x440.png` });
    await page.evaluate((rigName) => {
      const tf = (window as any).__tf;
      const pa = (window as any).__pa;
      const sc = [...pa.scenes].sort((a, b) => b.children.length - a.children.length)[0];
      const rig = sc.getObjectByName(rigName);
      rig.updateWorldMatrix(true, true);
      const e = rig.matrixWorld.elements;
      const x = e[12], y = e[13], z = e[14];
      const f = (window as any).__face;
      const head = y + 0.84;
      tf.camAt([x + f.x * 1.6, head + 0.05, z + f.z * 1.6], [x, head, z]);
    }, 'char-adam');
    await page.waitForTimeout(400);
    await page.screenshot({ path: `docs/shots/cast-adam-close-${tag}-956x440.png` });
    budget[tag] = { hero, adam, look, errors: errs };
    expect(errs, errs.join('\n')).toEqual([]);
    await browser.close();
  }
  writeFileSync('docs/shots/cast-look-budget.json', JSON.stringify(budget, null, 2) + '\n');
  const after = budget.after as { hero: { tris: number; calls: number }; adam: { tris: number; calls: number }; look: { error: string } };
  const before = budget.before as { hero: { tris: number; calls: number }; adam: { tris: number; calls: number } };
  expect(after.look.error ?? '').toBe('');
  expect(after.hero.tris).toBeLessThanOrEqual(before.hero.tris);
  expect(after.hero.tris).toBeLessThanOrEqual(43000);
  expect(after.hero.calls).toBeLessThanOrEqual(before.hero.calls);
  expect(after.adam.tris).toBeGreaterThan(2000);
  expect(after.adam.tris).toBeLessThanOrEqual(35000);
  console.log('CAST_BUDGET', JSON.stringify({ before, after }));
});
