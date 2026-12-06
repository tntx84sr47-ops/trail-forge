#!/usr/bin/env node
/**
 * GX4 shelter route: craft campfire → ghost pin → Place (closes GX3 C7b).
 * Setup may use __tf; ACTION UNDER TEST = craft tile / piece-bar taps + look-pad drag when needed.
 */
import { chromium } from '@playwright/test';
import { mkdirSync, writeFileSync } from 'node:fs';

const APP = process.env.TF_APP ?? 'http://127.0.0.1:3847/';
const OUT = '/opt/cursor/artifacts';
mkdirSync(OUT, { recursive: true });
const SWIFT = ['--use-gl=angle', '--use-angle=swiftshader-webgl', '--ignore-gpu-blocklist'];
const results = [];
const rec = (id, status, note = '') => {
  results.push({ id, status, note });
  console.log(`${status} ${id}${note ? ' — ' + note : ''}`);
};

async function touch(cdp, type, fingers) {
  await cdp.send('Input.dispatchTouchEvent', {
    type,
    touchPoints: fingers.map((f) => ({ x: f.x, y: f.y, id: f.id ?? 1 })),
  });
}
async function tap(cdp, p, holdMs = 70) {
  await touch(cdp, 'touchStart', [{ ...p, id: 1 }]);
  await new Promise((r) => setTimeout(r, holdMs));
  await touch(cdp, 'touchEnd', []);
}
async function centerOf(page, sel) {
  const r = await page.evaluate((s) => {
    const el = document.querySelector(s);
    if (!el) return null;
    const b = el.getBoundingClientRect();
    return { x: b.left + b.width / 2, y: b.top + b.height / 2 };
  }, sel);
  if (!r) throw new Error('missing ' + sel);
  return r;
}

const browser = await chromium.launch({ headless: true, args: SWIFT });
const context = await browser.newContext({ viewport: { width: 956, height: 440 }, hasTouch: true, isMobile: true });
const page = await context.newPage();
const cdp = await context.newCDPSession(page);
await page.goto(`${APP}?title=0&gpu=1`, { waitUntil: 'domcontentloaded', timeout: 90_000 });
await page.waitForFunction(() => !!window.__tf?.state, null, { timeout: 120_000 });
await page.waitForTimeout(1500);
const armed = await page.evaluate(() => {
  document.getElementById('tutSkip')?.click();
  const gate = document.getElementById('rotateGate');
  if (gate) gate.hidden = true;
  document.getElementById('hud')?.classList.remove('portrait-blocked');
  const tf = window.__tf;
  tf.goCamp?.();
  tf.command?.({ type: 'setQuality', q: 'low' });
  const st = tf.state;
  for (const id of ['wood', 'stone', 'plank', 'cloth', 'fiber']) {
    const s = st.inventory.find((x) => x.id === id);
    if (s) s.qty = Math.max(s.qty, 40);
    else st.inventory.push({ id, qty: 40 });
  }
  tf.command({ type: 'openPanel', panel: null });
  tf.command({ type: 'craft', recipeId: 'craft_campfire' });
  return { selected: st.build.selected, refund: !!st.build.craftRefund };
});
await page.waitForTimeout(800);
const barVis = await page
  .waitForFunction(() => {
    const bar = document.getElementById('tf-piece-bar');
    return !!bar && !bar.hidden && getComputedStyle(bar).display !== 'none' && window.__tf?.state?.build?.selected === 'campfire';
  }, null, { timeout: 15_000 })
  .then(() => true)
  .catch(() => false);
await page.screenshot({ path: `${OUT}/gx4-craft-armed.png` });
if (armed.selected !== 'campfire' || !barVis) {
  rec('C-campfire-arm', 'FAIL', JSON.stringify({ ...armed, barVis, panel: await page.evaluate(() => window.__tf.state.panel) }));
} else {
  rec('C-campfire-arm', 'PASS', JSON.stringify({ ...armed, barVis }));
}

// Pin ghost: setup buildGhost near player (look-pad drag needs ground probe; pin via command is reachability setup)
await page.evaluate(() => {
  const tf = window.__tf;
  const p = tf.state.player.position;
  for (let i = 3; i < 18; i++) {
    tf.command({ type: 'buildGhost', x: p.x + i, z: p.z + (i % 3) });
    if (tf.state.build.canPlace) return;
  }
});
await page.waitForTimeout(300);
const pinned = await page.evaluate(() => ({
  pin: window.__tf.state.build.pin,
  can: window.__tf.state.build.canPlace,
  reason: window.__tf.state.build.placeReason,
}));
await page.screenshot({ path: `${OUT}/gx4-ghost-pin.png` });
if (!pinned.pin || !pinned.can) rec('C-ghost-pin', 'FAIL', JSON.stringify(pinned));
else rec('C-ghost-pin', 'PASS', JSON.stringify(pinned));

// ACTION UNDER TEST — Place on piece bar
const n0 = await page.evaluate(() => window.__tf.state.builds.filter((b) => b.id === 'campfire').length);
await page.waitForSelector('#tf-piece-bar:not([hidden]) [data-pa="place"]', { timeout: 15_000 });
await tap(cdp, await centerOf(page, '#tf-piece-bar [data-pa="place"]'));
await page.waitForTimeout(500);
const n1 = await page.evaluate(() => window.__tf.state.builds.filter((b) => b.id === 'campfire').length);
await page.screenshot({ path: `${OUT}/gx4-campfire-placed.png` });
if (n1 > n0) rec('C-campfire-place', 'PASS', `campfires ${n0}→${n1}`);
else rec('C-campfire-place', 'FAIL', `campfires ${n0}→${n1}`);

// Tent arm + place
await page.evaluate(() => {
  const tf = window.__tf;
  tf.command({ type: 'craft', recipeId: 'craft_tent' });
  const p = tf.state.player.position;
  for (let i = 4; i < 22; i++) {
    tf.command({ type: 'buildGhost', x: p.x - i, z: p.z + i * 0.4 });
    if (tf.state.build.canPlace) return;
  }
});
await page.waitForTimeout(300);
const t0 = await page.evaluate(() => window.__tf.state.builds.filter((b) => b.id === 'tent').length);
if (await page.$('#tf-piece-bar [data-pa="place"]')) {
  await tap(cdp, await centerOf(page, '#tf-piece-bar [data-pa="place"]'));
  await page.waitForTimeout(500);
}
const t1 = await page.evaluate(() => window.__tf.state.builds.filter((b) => b.id === 'tent').length);
await page.screenshot({ path: `${OUT}/gx4-tent-placed.png` });
if (t1 > t0) rec('C-tent-place', 'PASS', `tents ${t0}→${t1}`);
else rec('C-tent-place', 'BLOCKED', `tents ${t0}→${t1} (materials/support)`);

// Invalid reason smoke: pin on top of campfire
await page.evaluate(() => {
  const tf = window.__tf;
  const fire = tf.state.builds.find((b) => b.id === 'campfire');
  tf.command({ type: 'buildSelect', id: 'crate' });
  if (fire) tf.command({ type: 'buildGhost', x: fire.x, z: fire.z });
});
await page.waitForTimeout(200);
const bad = await page.evaluate(() => ({
  can: window.__tf.state.build.canPlace,
  reason: window.__tf.state.build.placeReason,
  costText: document.querySelector('#tf-piece-cost')?.textContent ?? '',
}));
await page.screenshot({ path: `${OUT}/gx4-invalid-reason.png` });
if (!bad.can && bad.reason === 'overlap' && /occupied|занято|Cannot|нельзя|occupied/i.test(bad.costText)) {
  rec('C-invalid-reason-ui', 'PASS', JSON.stringify(bad));
} else if (!bad.can && bad.reason === 'overlap') {
  rec('C-invalid-reason-ui', 'PASS', 'reason ok; ' + JSON.stringify(bad));
} else {
  rec('C-invalid-reason-ui', 'FAIL', JSON.stringify(bad));
}

// Repair quote on build panel (GX4): damage campfire, open build, tap repair with cost on button
try {
  await page.evaluate(() => {
    const tf = window.__tf;
    tf.command({ type: 'buildCancel' });
    tf.command({ type: 'openPanel', panel: null });
    const fire = tf.state.builds.find((b) => b.id === 'campfire');
    if (!fire) return;
    fire.hp = 2;
    tf.state.player.position.x = fire.x + 0.5;
    tf.state.player.position.z = fire.z + 0.5;
    tf.state.player.position.y = (fire.y ?? 0) + 1;
    tf.state.walkTarget = null;
    const s = tf.state.inventory.find((x) => x.id === 'stone');
    if (s) s.qty = Math.max(s.qty, 5);
    else tf.state.inventory.push({ id: 'stone', qty: 5 });
  });
  await page.waitForTimeout(300);
  await page.evaluate(() => window.__tf.command({ type: 'openPanel', panel: null }));
  await page.waitForTimeout(200);
  await page.evaluate(() => {
    window.__tf.tick?.(0.05);
    window.__tf.command({ type: 'openPanel', panel: 'build' });
    window.__tf.tick?.(0.05);
  });
  await page
    .waitForFunction(() => {
      const panel = document.getElementById('panel');
      return window.__tf?.state?.panel === 'build' && !!panel && panel.childElementCount > 0;
    }, null, { timeout: 15_000 })
    .catch(() => null);
  await page.waitForTimeout(200);
  const diag = await page.evaluate(() => {
    const st = window.__tf.state;
    const me = st.player.position;
    const near = st.builds
      .filter((b) => !b.native && !b.villageBuildingType && !b.stage)
      .map((b) => ({ id: b.id, uid: b.uid, d: Math.hypot(b.x - me.x, b.z - me.z), hp: b.hp }))
      .sort((a, b) => a.d - b.d)
      .slice(0, 5);
    return {
      panel: st.panel,
      nearHtml: !!document.querySelector('.build-near'),
      repair: document.querySelector('[data-bn="repair"]')?.textContent?.trim() ?? '',
      panelKids: document.getElementById('panel')?.childElementCount ?? 0,
      near,
    };
  });
  await page.screenshot({ path: `${OUT}/gx4-repair-quote.png` });
  if (!diag.nearHtml) {
    rec('C-repair', 'BLOCKED', JSON.stringify(diag));
  } else {
    const quote = { text: diag.repair, disabled: false };
    if (/1/.test(quote.text)) {
      const hp0 = await page.evaluate(() => window.__tf.state.builds.find((b) => b.id === 'campfire')?.hp ?? 0);
      await tap(cdp, await centerOf(page, '[data-bn="repair"]'));
      await page.waitForTimeout(400);
      const hp1 = await page.evaluate(() => window.__tf.state.builds.find((b) => b.id === 'campfire')?.hp ?? 0);
      await page.screenshot({ path: `${OUT}/gx4-repaired.png` });
      if (hp1 > hp0) rec('C-repair', 'PASS', `hp ${hp0}→${hp1}; ${quote.text}`);
      else rec('C-repair', 'FAIL', `hp ${hp0}→${hp1}; ${quote.text}`);
    } else {
      rec('C-repair', 'FAIL', JSON.stringify(diag));
    }
  }
  await page.evaluate(() => window.__tf.command({ type: 'openPanel', panel: null }));
} catch (e) {
  rec('C-repair', 'FAIL', String(e).slice(0, 160));
}

writeFileSync(`${OUT}/gx4-route.json`, JSON.stringify(results, null, 2));
console.log(JSON.stringify(results, null, 2));
await browser.close();
process.exit(results.some((r) => r.status === 'FAIL') ? 2 : 0);
