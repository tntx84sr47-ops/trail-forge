/* LIVEOPS PERF-ATTRIB (2026-12-13): where do the frame's triangles come from? The K12/K17/T5 specs measure the whole frame;
   this one splits it by top-level scene group (and the biggest groups one level deeper), on low and high quality, at the
   same spots K12/K17 use. The scene and the renderer are taken from three.js's own devtools hook (__THREE_DEVTOOLS__
   'observe' event, set before boot) — no game code is touched. Each group: frame with it hidden vs the full frame.
   Run on purpose only: PERF_ATTRIB=1 npx playwright test tests/e2e/liveops-perf-attrib.spec.ts --trace off
   Writes test-results/perf-attrib/<tag>.json (PERF_TAG env, default 'now'). docs/perf/PERF-ATTRIB-2026-12-13.md has the reading. */
import { test, type Page } from '@playwright/test';
import { chromium } from '@playwright/test';
import { mkdirSync, writeFileSync } from 'node:fs';
import { APP, SWIFT } from './helpers/touch';
import { QUIET_HINTS } from './helpers/quiet-hints';

/* eslint-disable @typescript-eslint/no-explicit-any */
const VP = { width: 956, height: 440 };
const TAG = process.env.PERF_TAG || 'now';

async function boot() {
  const browser = await chromium.launch({ headless: true, args: SWIFT });
  const context = await browser.newContext({ viewport: VP, hasTouch: true, isMobile: true });
  await context.addInitScript((keys: Record<string, string>) => {
    for (const [k, v] of Object.entries(keys)) localStorage.setItem(k, v);
    const w = window as any;
    w.__pa = { scenes: [] as any[], renderers: [] as any[], cam: null };
    const hook = new EventTarget();
    hook.addEventListener('observe', (e: any) => {
      const o = e.detail;
      if (o?.isScene) w.__pa.scenes.push(o);
      else if (o?.isWebGLRenderer || typeof o?.render === 'function') {
        w.__pa.renderers.push(o);
        const r0 = o.render.bind(o);
        o.render = (sc: any, cam: any) => { if (sc?.isScene && w.__pa.scenes.includes(sc) && sc === w.__pa.scenes[0]) w.__pa.cam = cam; return r0(sc, cam); };
      }
    });
    w.__THREE_DEVTOOLS__ = hook;
  }, QUIET_HINTS);
  const page = await context.newPage();
  await page.goto(APP, { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => !!(window as any).__tf?.goCamp, null, { timeout: 90_000 });
  await page.waitForTimeout(1200);
  await page.evaluate(() => {
    const gate = document.getElementById('rotateGate');
    if (gate) gate.hidden = true;
    document.getElementById('hud')?.classList.remove('portrait-blocked');
    document.getElementById('tutSkip')?.click();
    const tf = (window as any).__tf;
    tf.goCamp();
    const st = tf.state;
    if (st.quests?.scenes) st.quests.scenes.length = 0;
    if (st.story) st.story.card = null;
    st.timeOfDay = 0.5;
  });
  return { browser, page };
}

/** triangles of the full frame and of each top-level group (frame minus frame-without-it); `deep` names go one level down */
async function split(page: Page, scene: string, deep: string[]) {
  return page.evaluate(([scene, deep]) => {
    const pa = (window as any).__pa;
    // the main scene = the one the game renders with the camera that sees the hero (largest child count)
    const sc = [...pa.scenes].sort((a: any, b: any) => b.children.length - a.children.length)[0];
    const r = pa.renderers[0];
    const cam = pa.cam;
    const frame = () => { r.info.reset(); r.render(sc, cam); return { tris: r.info.render.triangles, calls: r.info.render.calls }; };
    const full = frame();
    // unnamed groups: name them by their first named descendants (a mesh / group name says whose code it is)
    const hint = (o: any) => { const n: string[] = []; o.traverse((c: any) => { if (c !== o && c.name && n.length < 3 && !n.includes(c.name)) n.push(c.name); }); return n.length ? `(${n.join(',')})` : ''; };
    const label = (o: any, i: number) => o.name || `${o.type}#${i}${hint(o)}`;
    const groups: any[] = [];
    const walk = (parent: any, prefix: string, depth: number) => {
      parent.children.forEach((o: any, i: number) => {
        if (!o.visible) return;
        o.visible = false;
        const f = frame();
        o.visible = true;
        const name = prefix + label(o, i);
        const tris = full.tris - f.tris;
        if (depth === 0 || tris > 2000) groups.push({ name, tris, calls: full.calls - f.calls, kids: o.children.length });
        if (depth === 0 && (deep as string[]).includes(o.name) && tris > 5000) walk(o, name + '/', 1);
      });
    };
    walk(sc, '', 0);
    groups.sort((a, b) => b.tris - a.tris);
    return { scene, full, quality: (window as any).__tf.state.quality, groups: groups.filter((g) => g.tris > 500 || g.calls > 3) };
  }, [scene, deep] as const);
}

async function at(page: Page, x: number, z: number, yaw: number) {
  await page.evaluate(([x, z, yaw]) => {
    const tf = (window as any).__tf;
    const st = tf.state;
    st.combat.mobs.length = 0;
    if (st.combat.bosses) st.combat.bosses.length = 0;
    const p = st.player.position;
    p.x = x; p.z = z; p.y = tf.heightAt(x, z) + 0.1;
    tf.command({ type: 'look', yaw, pitch: -0.25 });
  }, [x, z, yaw] as const);
  await page.waitForTimeout(2500);
}

test('PERF-ATTRIB: triangles by scene group, low vs high @956x440', async () => {
  test.skip(!process.env.PERF_ATTRIB, 'measurement tool: PERF_ATTRIB=1');
  test.setTimeout(600_000);
  mkdirSync('test-results/perf-attrib', { recursive: true });
  const { browser, page } = await boot();
  const spots = await page.evaluate(() => {
    const tf = (window as any).__tf;
    const st = tf.state;
    const v = st.villages?.[0];
    const g = (window as any).__tfB1.dg('root_caves', st);
    return { village: v ? { x: v.x ?? v.center?.x ?? v.pos?.x, z: v.z ?? v.center?.z ?? v.pos?.z } : null, cave: g ? { x: g.door.x, z: g.door.z } : null };
  });
  const out: any[] = [];
  const DEEP = ['', 'trees', 'world2', 'villages', 'fauna'];
  for (const q of ['low', 'high'] as const) {
    await page.evaluate((q) => (window as any).__tf.command({ type: 'setQuality', q }), q);
    await page.waitForTimeout(2500);
    if (process.env.PERF_CAMP) { // the start camp as goCamp() leaves it (where liveops-hero-tris saw ~1M tris at high on ?gpu=1)
      await page.evaluate(() => { const tf = (window as any).__tf; tf.goCamp(); tf.command({ type: 'look', yaw: Math.PI, pitch: -0.2 }); });
      await page.waitForTimeout(3000);
      out.push(await split(page, `${q}-camp`, DEEP));
    }
    await at(page, 150, -195, Math.PI / 2);
    out.push(await split(page, `${q}-sand`, DEEP));
    if (spots.cave) { await at(page, spots.cave.x + 14, spots.cave.z, -Math.PI / 2); out.push(await split(page, `${q}-cave-door`, DEEP)); }
    if (spots.village?.x != null) { await at(page, spots.village.x + 25, spots.village.z, -Math.PI / 2); out.push(await split(page, `${q}-village`, DEEP)); }
  }
  for (const s of out) {
    console.log(`PA ${s.scene} full ${s.full.tris} tris / ${s.full.calls} calls (${s.quality})`);
    for (const g of s.groups.slice(0, 14)) console.log(`PA    ${String(g.tris).padStart(7)} tris ${String(g.calls).padStart(4)} calls  ${g.name}`);
  }
  writeFileSync(`test-results/perf-attrib/${TAG}.json`, JSON.stringify({ tag: TAG, spots, rows: out }, null, 1) + '\n');
  await browser.close();
});
