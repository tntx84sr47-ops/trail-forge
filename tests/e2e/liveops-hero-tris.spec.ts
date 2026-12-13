/* LIVEOPS HERO-TRIS (2026-12-13): what the player's own hero costs on the phone path, near vs mid art detail.
   ?gpu=1 takes the phone (non-software) path, so the ChatGPT hero art is built at `near`. Battery saver switches the
   LITE tier on, and hero-art-live rebuilds at `mid`. Each detail: the hero group's triangles and calls (frame minus frame
   without it, scene + renderer from three's __THREE_DEVTOOLS__ hook), plus a gameplay-camera shot and a face close-up.
   Run on purpose only: PERF_ATTRIB=1 npx playwright test tests/e2e/liveops-hero-tris.spec.ts --trace off
   Reading: docs/perf/HERO-TRIS-2026-12-13.md */
import { test, expect, chromium, type Page } from '@playwright/test';
import { APP, SWIFT } from './helpers/touch';
import { QUIET_HINTS } from './helpers/quiet-hints';

/* eslint-disable @typescript-eslint/no-explicit-any */
const VP = { width: 956, height: 440 };

const CAST = ['char-hero-adult', 'char-jacqueline-ai', 'char-adam'];

/** per family-cast rig: drawn meshes (layer 0, visible up the chain), the shadow-casting share, the frame delta, top parts */
async function castCost(page: Page) {
  return page.evaluate((names) => {
    const pa = (window as any).__pa;
    const sc = [...pa.scenes].sort((a: any, b: any) => b.children.length - a.children.length)[0];
    const r = pa.renderers[0];
    const frame = () => { r.info.reset(); r.render(sc, pa.cam); return { tris: r.info.render.triangles, calls: r.info.render.calls }; };
    const full = frame();
    const out: any[] = [];
    for (const name of names as string[]) {
      const rig = sc.getObjectByName(name);
      if (!rig) { out.push({ name, missing: true }); continue; }
      rig.visible = false;
      const off = frame();
      rig.visible = true;
      let tris = 0, calls = 0, shadow = 0;
      const parts: [number, string][] = [];
      rig.traverse((o: any) => {
        if (!o.isMesh || !(o.layers.mask & 1)) return;
        for (let p = o; p; p = p.parent) if (!p.visible) return;
        const g = o.geometry; const t = Math.round((g.index ? g.index.count : g.attributes.position.count) / 3);
        tris += t; calls++; if (o.castShadow) shadow += t;
        const path: string[] = []; for (let p = o; p && p !== rig && path.length < 3; p = p.parent) path.push(p.name || p.type);
        parts.push([t, path.join('<')]);
      });
      parts.sort((a, b) => b[0] - a[0]);
      out.push({ name, tris, calls, shadow, frameTris: full.tris - off.tris, frameCalls: full.calls - off.calls, top: parts.slice(0, 6) });
    }
    return { frame: full, quality: (window as any).__tf.state.quality, cast: out, stats: { ...(window as any).__tfHeroArt } };
  }, CAST);
}

test('HERO-TRIS: the hero at near vs mid detail on the phone path @956x440', async () => {
  test.skip(!process.env.PERF_ATTRIB, 'measurement tool: PERF_ATTRIB=1');
  test.setTimeout(600_000);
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
        o.render = (sc: any, cam: any) => { if (sc === w.__pa.scenes[0]) w.__pa.cam = cam; return r0(sc, cam); };
      }
    });
    w.__THREE_DEVTOOLS__ = hook;
  }, QUIET_HINTS);
  const page = await context.newPage();
  await page.goto(APP + '?gpu=1', { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => !!(window as any).__tf?.goCamp, null, { timeout: 120_000 });
  await page.waitForTimeout(1500);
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
    tf.command({ type: 'look', yaw: Math.PI, pitch: -0.2 });
  });
  await page.waitForTimeout(4000);
  const rows: any[] = [];
  for (const q of ['low', 'high'] as const) {
    await page.evaluate((q) => (window as any).__tf.command({ type: 'setQuality', q }), q);
    await page.waitForTimeout(5000);
    const c = await castCost(page);
    rows.push(c);
    await page.screenshot({ path: `docs/shots/liveops-hero-tris-${q}-play-956x440.png` });
  }
  for (const r of rows) {
    console.log(`HT ${r.quality}: frame ${r.frame.tris} tris / ${r.frame.calls} calls (hero art mounted ${r.stats.mounted})`);
    for (const c of r.cast) {
      console.log(`HT   ${c.name}: ${c.tris} tris / ${c.calls} calls, shadow-casting ${c.shadow}, frame delta ${c.frameTris} / ${c.frameCalls}`);
      for (const [t, p] of c.top ?? []) console.log(`HT        ${String(t).padStart(6)} ${p}`);
    }
  }
  expect(rows[1].cast[0].tris).toBeGreaterThan(rows[0].cast[0].tris);
  await browser.close();
});
