/** H16: gather mid + hand close for axe grip contact. */
import { chromium } from '@playwright/test';
import { mkdir, writeFile } from 'fs/promises';
import { hideEvidenceChrome } from './h16-evidence-chrome.mjs';

const out = 'docs/hero/qa/h12-h16-frames';
await mkdir(out, { recursive: true });
const browser = await chromium.launch({
  headless: true,
  args: ['--use-gl=angle', '--use-angle=swiftshader-webgl', '--ignore-gpu-blocklist'],
});
const page = await (await browser.newContext({ viewport: { width: 956, height: 440 }, hasTouch: true, isMobile: true })).newPage();
await page.goto('http://127.0.0.1:4851/?jac=0&tack=0&herov2=hero-g1-father-a-starter', { waitUntil: 'domcontentloaded' });
await page.waitForFunction(() => !!window.__tf?.goCamp, null, { timeout: 90000 });
await page.evaluate(() => {
  const tf = window.__tf;
  document.getElementById('tutSkip')?.click();
  document.getElementById('tutSkipAll')?.click();
  tf.command({ type: 'setQuality', q: 'low' });
  tf.goCamp();
  const p = tf.state.player.position;
  p.x = 40; p.z = 40; p.y = tf.game.heightAt(40, 40) + 1;
  for (const h of tf.state.horses) { h.x = 90; h.z = 90; }
  tf.state.companion.x = 200; tf.state.companion.z = 200;
  setInterval(() => {
    tf.state.quests.scenes.length = 0;
    tf.state.timeOfDay = 0.5;
    tf.state.weather = 'clear';
  }, 100);
  // Evidence chrome: force-hide UI (tf-cutscene alone does not hide HUD)
  let style = document.getElementById('tf-h16-evidence-chrome');
  if (!style) { style = document.createElement('style'); style.id = 'tf-h16-evidence-chrome'; document.head.appendChild(style); }
  style.textContent = '#ui-root,#hud,#q1-layer,#thoughtLayer,#speechLayer,#presenceLayer,#tf-horse-aa,#tf-near-dock,#tf-hero-plate,#tf-pack-chip,.topbar,.minimap-wrap,.hotbar,.combat,.toast,.toast-stack,.stick-zone,.look-pad,#centerDot,#w1-landmarks,.cplate,.fx-layer{display:none!important;visibility:hidden!important;pointer-events:none!important;}';
  for (const sel of ['#ui-root','#hud']) { const el=document.querySelector(sel); if (el) { el.hidden=true; el.style.setProperty('display','none','important'); } }
});
await page.waitForFunction(() => window.__tfHeroV2?.active === 1 && window.__tfHeroV2?.h12Ready === 4, null, { timeout: 90000 });
await hideEvidenceChrome(page);
await page.evaluate(() => {
  const tf = window.__tf;
  for (const n of ['char-adam', 'char-jacqueline-ai']) {
    const o = tf.scene.getObjectByName(n);
    if (o) o.visible = false;
  }
  const root = tf.scene.getObjectByName('char-hero-adult');
  for (const n of ['gear-vest', 'gear-pants', 'gear-boot-l', 'gear-boot-r', 'gear-glove-l', 'gear-glove-r', 'gear-bag', 'gear-hat']) {
    const o = root?.getObjectByName(n);
    if (o) o.visible = false;
  }
  // Ensure axe is held for gather contact
  tf.state.hotbar[tf.state.hotbarIndex] = 'axe';
  window.__tfHeroV2.forceH12 = 'gather';
  for (const n of ['hero-held-tool', 'tool:axe']) {
    const o = root?.getObjectByName(n);
    if (o) o.visible = true;
  }
});
await page.waitForFunction(() => window.__tfHeroV2.h12Clip === 'gather' && window.__tfHeroV2.h12Playing === 1, null, { timeout: 10000 });
await page.evaluate(() => {
  const h = window.__tf.scene.getObjectByName('char-hero-adult')?.userData?.heroV2?.h12;
  const act = h?.action;
  if (act) {
    act.time = (act.getClip()?.duration || 1) * 0.55;
    h.mixer.update(0);
  }
});
await page.waitForTimeout(450);
const grip = await page.evaluate(() => {
  const root = window.__tf.scene.getObjectByName('char-hero-adult');
  const sock = root.getObjectByName('hero-held-tool');
  const dist = (a) => {
    if (!a || !sock) return null;
    const ax = a.matrixWorld.elements[12], ay = a.matrixWorld.elements[13], az = a.matrixWorld.elements[14];
    const bx = sock.matrixWorld.elements[12], by = sock.matrixWorld.elements[13], bz = sock.matrixWorld.elements[14];
    return Math.round(Math.hypot(ax - bx, ay - by, az - bz) * 1000) / 1000;
  };
  const fingerGapsM = {};
  for (const n of ['hand_r', 'middle_01_r', 'thumb_01_r', 'index_03_r', 'middle_03_r']) {
    fingerGapsM[n] = dist(root.getObjectByName(n));
  }
  return { gapPalmSocketM: fingerGapsM.hand_r, fingerGapsM };
});
const gap = grip.gapPalmSocketM;
await page.evaluate(() => {
  const tf = window.__tf;
  const p = tf.state.player.position;
  tf.camAt([p.x + 3.5, p.y + 1.55, p.z - 0.85], [p.x, p.y + 0.72, p.z]);
});
await page.waitForTimeout(220);
await hideEvidenceChrome(page);
await page.screenshot({ path: `${out}/gather-mid-956x440.png` });
await page.evaluate(() => {
  const tf = window.__tf;
  const root = tf.scene.getObjectByName('char-hero-adult');
  const hand = root.getObjectByName('hand_r');
  const sock = root.getObjectByName('hero-held-tool');
  const hx = hand.matrixWorld.elements[12], hy = hand.matrixWorld.elements[13], hz = hand.matrixWorld.elements[14];
  const sx = sock.matrixWorld.elements[12], sy = sock.matrixWorld.elements[13], sz = sock.matrixWorld.elements[14];
  const lx = (hx + sx) * 0.5, ly = (hy + sy) * 0.5, lz = (hz + sz) * 0.5;
  // Tighter side-on wrap read: right of facing, level with palm/socket mid
  tf.camAt([lx + 0.55, ly + 0.08, lz + 0.12], [lx, ly - 0.02, lz]);
});
await page.waitForTimeout(220);
await page.screenshot({ path: `${out}/gather-close-956x440.png` });
await page.evaluate(() => {
  const tf = window.__tf;
  const root = tf.scene.getObjectByName('char-hero-adult');
  const hand = root.getObjectByName('hand_r');
  const sock = root.getObjectByName('hero-held-tool');
  const hx = hand.matrixWorld.elements[12], hy = hand.matrixWorld.elements[13], hz = hand.matrixWorld.elements[14];
  const sx = sock.matrixWorld.elements[12], sy = sock.matrixWorld.elements[13], sz = sock.matrixWorld.elements[14];
  const lx = (hx + sx) * 0.5, ly = (hy + sy) * 0.5, lz = (hz + sz) * 0.5;
  // High three-quarter wrap evidence
  tf.camAt([lx + 0.42, ly + 0.55, lz - 0.35], [lx, ly - 0.02, lz]);
});
await page.waitForTimeout(220);
await page.screenshot({ path: `${out}/gather-wrap-956x440.png` });
await writeFile(`${out}/gather-grip-receipt.json`, JSON.stringify({
  utc: new Date().toISOString(),
  gapPalmSocketM: gap,
  fingerGapsM: grip.fingerGapsM,
  grip: 'rightPalmContact + handle z=0 + tight gather wrap from pristine',
  pages_dispatch: false,
}, null, 2) + '\n');
console.log(JSON.stringify({ ...grip, ok: true }));
await browser.close();
