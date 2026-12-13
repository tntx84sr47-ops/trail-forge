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
  test.setTimeout(720_000);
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
      let tod = 0.42;
      (window as any).__castTod = (v) => { tod = v; tf.state.timeOfDay = v; };
      setInterval(() => { tf.state.quests.scenes.length = 0; tf.state.timeOfDay = tod; tf.state.weather = 'clear'; }, 100);
      tf.command({ type: 'setQuality', q: 'high' });
      tf.goCamp();
      const p = tf.state.player.position;
      p.x = 46; p.z = 22;
      p.y = tf.game.heightAt(46, 22);
      tf.state.player.yaw = Math.PI;
      const c = tf.state.companion;
      c.x = p.x + 1.35;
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
    await page.evaluate(() => {
      const tf = (window as any).__tf;
      const pa = (window as any).__pa;
      const layer = document.getElementById('thoughtLayer');
      if (layer) layer.style.display = 'none';
      const sc = [...pa.scenes].sort((a: any, b: any) => b.children.length - a.children.length)[0];
      const hero = sc.getObjectByName('char-hero-adult');
      const adam = sc.getObjectByName('char-adam');
      hero.updateWorldMatrix(true, true);
      adam?.updateWorldMatrix(true, true);
      const he = hero.matrixWorld.elements;
      const ae = adam ? adam.matrixWorld.elements : he;
      const x = (he[12] + ae[12]) / 2;
      const y = he[13];
      const z = (he[14] + ae[14]) / 2;
      const yaw = tf.state.player.yaw;
      const faceX = Math.sin(yaw);
      const faceZ = Math.cos(yaw);
      const ang = (tf.state.timeOfDay - 0.25) * Math.PI * 2;
      const sunX = Math.cos(ang);
      const sunZ = Math.sin(ang * 0.35);
      let fx = faceX * 0.82 + sunX * 0.45;
      let fz = faceZ * 0.82 + sunZ * 0.45;
      const fl = Math.hypot(fx, fz) || 1;
      fx /= fl;
      fz /= fl;
      (window as any).__face = { x: fx, z: fz };
      tf.camAt([x + fx * 3.3, y + 1.15, z + fz * 3.3], [x, y + 0.92, z]);
    });
    await page.waitForTimeout(500);
    await page.screenshot({ path: `docs/shots/cast-play-${tag}-956x440.png` });
    const frameDraws = await page.evaluate(() => {
      const rs = (window as any).__pa?.renderers ?? [];
      let best = 0;
      for (const r of rs) best = Math.max(best, r.info?.render?.calls ?? 0);
      return best;
    });
    const hero = await rigCost(page, 'char-hero-adult');
    const adam = await rigCost(page, 'char-adam');
    const look = await page.evaluate(() => (window as any).__tfCastLook ?? null);
    const shoot = async (rigName: string, file: string, aim: 'head' | 'hands', yaw: number, dist: number) => {
      await page.evaluate(({ rigName, aim, yaw, dist }) => {
        const tf = (window as any).__tf;
        const pa = (window as any).__pa;
        const sc = [...pa.scenes].sort((a: any, b: any) => b.children.length - a.children.length)[0];
        const rig = sc.getObjectByName(rigName);
        rig.updateWorldMatrix(true, true);
        const style = document.getElementById('cast-shot-style') || document.createElement('style');
        style.id = 'cast-shot-style';
        style.textContent = '.cplate{display:none!important}';
        document.head.appendChild(style);
        let eye: any = null;
        rig.traverse((o: any) => { if (!eye && o.isBone && (o.name === 'eye_l' || o.name === 'eye_r')) eye = o; });
        let fx = 0, fz = 1;
        if (eye) {
          const m = eye.matrixWorld.elements;
          fx = m[4]; fz = m[6];
        } else {
          const e = rig.matrixWorld.elements;
          fx = -e[8]; fz = -e[10];
        }
        const fl = Math.hypot(fx, fz) || 1;
        fx /= fl; fz /= fl;
        const c = Math.cos(yaw), s = Math.sin(yaw);
        const rx = fx * c - fz * s;
        const rz = fx * s + fz * c;
        let aimAt: any = null;
        const want = aim === 'hands' ? 'hand_r' : 'head';
        rig.traverse((o: any) => { if (!aimAt && o.isBone && o.name === want) aimAt = o; });
        const e = (aimAt || rig).matrixWorld.elements;
        const x = e[12], y = e[13], z = e[14];
        tf.camAt([x + rx * dist, y + (aim === 'hands' ? 0.05 : 0.02), z + rz * dist], [x, y, z]);
      }, { rigName, aim, yaw, dist });
      await page.waitForTimeout(400);
      await page.screenshot({ path: file });
    };
    await shoot('char-hero-adult', `docs/shots/cast-hero-close-${tag}-956x440.png`, 'head', 0, 0.72);
    await shoot('char-hero-adult', `docs/shots/cast-hero-quarter-${tag}-956x440.png`, 'head', 0.7, 0.78);
    await shoot('char-hero-adult', `docs/shots/cast-hero-hands-${tag}-956x440.png`, 'hands', 0.4, 0.42);
    await shoot('char-adam', `docs/shots/cast-adam-close-${tag}-956x440.png`, 'head', 0, 0.48);
    await shoot('char-adam', `docs/shots/cast-adam-quarter-${tag}-956x440.png`, 'head', 0.65, 0.52);
    await shoot('char-adam', `docs/shots/cast-adam-hands-${tag}-956x440.png`, 'hands', 0.9, 0.85);
    await shoot('char-hero-adult', `docs/shots/cast-hero-profile-${tag}-956x440.png`, 'head', 1.5, 0.8);
    await shoot('char-adam', `docs/shots/cast-adam-profile-${tag}-956x440.png`, 'head', 1.5, 0.55);
    await page.evaluate(() => (window as any).__castTod(0.05));
    await page.waitForTimeout(700);
    await shoot('char-hero-adult', `docs/shots/cast-hero-close-night-${tag}-956x440.png`, 'head', 0, 0.72);
    await shoot('char-hero-adult', `docs/shots/cast-hero-quarter-night-${tag}-956x440.png`, 'head', 0.7, 0.78);
    await shoot('char-hero-adult', `docs/shots/cast-hero-profile-night-${tag}-956x440.png`, 'head', 1.5, 0.8);
    await shoot('char-hero-adult', `docs/shots/cast-hero-hands-night-${tag}-956x440.png`, 'hands', 0.4, 0.42);
    await shoot('char-adam', `docs/shots/cast-adam-close-night-${tag}-956x440.png`, 'head', 0, 0.48);
    await shoot('char-adam', `docs/shots/cast-adam-quarter-night-${tag}-956x440.png`, 'head', 0.65, 0.52);
    await shoot('char-adam', `docs/shots/cast-adam-profile-night-${tag}-956x440.png`, 'head', 1.5, 0.55);
    await shoot('char-adam', `docs/shots/cast-adam-hands-night-${tag}-956x440.png`, 'hands', 0.9, 0.85);
    budget[tag] = { hero, adam, look, frameDraws, errors: errs };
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
