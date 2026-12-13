/** H16 measure — locks: see docs/hero/qa/h12-h16-frames/H16-PRODUCTION-LOCKS.json (RIDER_LIFT 1.90, REIN_CLAMP 0.40, withers 1.78/0.41). */
/** H16: Mount clip mid frames while actually mounted on a horse (seat + rein contact review). */
import { chromium } from '@playwright/test';
import { mkdir, writeFile } from 'fs/promises';
import { hideEvidenceChrome } from './h16-evidence-chrome.mjs';

const out = 'docs/hero/qa/h12-h16-frames';
await mkdir(out, { recursive: true });
const browser = await chromium.launch({
  headless: true,
  args: ['--use-gl=angle', '--use-angle=swiftshader-webgl', '--ignore-gpu-blocklist'],
});
const ctx = await browser.newContext({ viewport: { width: 956, height: 440 }, hasTouch: true, isMobile: true });
const page = await ctx.newPage();
await page.goto('http://127.0.0.1:4851/?jac=0&tack=0&herov2=hero-g1-father-a-starter', { waitUntil: 'domcontentloaded' });
await page.waitForFunction(() => !!window.__tf?.goCamp, null, { timeout: 90000 });
await page.evaluate(() => {
  const tf = window.__tf;
  document.getElementById('tutSkip')?.click();
  tf.command({ type: 'setQuality', q: 'low' });
  tf.goCamp();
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

const mounted = await page.evaluate(() => {
  const tf = window.__tf;
  const st = tf.state;
  const p = st.player.position;
  // Clear of tent/fire/trees/craft leftovers so mid/side read seat + reins
  p.x = 42;
  p.z = 38;
  p.y = tf.game.heightAt(p.x, p.z) + 1;
  st.player.yaw = 0; // face +Z for predictable yaw-relative cameras
  st.builds = [];
  st.craftQueue = [];
  let h = st.horses.find((x) => x.tamed) ?? st.horses[0];
  if (!h) {
    st.horses.push({
      id: 'h16mount', x: p.x, y: p.y, z: p.z, yaw: 0, mounted: false, tamed: true, summoned: true,
    });
    h = st.horses[st.horses.length - 1];
  }
  h.tamed = true;
  h.summoned = true;
  const yaw = st.player.yaw ?? 0;
  const back = 0.18;
  h.yaw = yaw;
  h.x = p.x - Math.sin(yaw) * back;
  h.z = p.z - Math.cos(yaw) * back;
  h.y = tf.game.heightAt(h.x, h.z);
  h.mounted = true;
  st.player.mounted = true;
  st.companion.carried = false;
  window.__tfHeroV2.forceH12 = '';
  for (const n of ['char-adam', 'char-jacqueline-ai']) {
    const o = tf.scene.getObjectByName(n);
    if (o) o.visible = false;
  }
  const root = tf.scene.getObjectByName('char-hero-adult');
  for (const n of ['gear-vest', 'gear-pants', 'gear-boot-l', 'gear-boot-r', 'gear-glove-l', 'gear-glove-r', 'gear-bag', 'gear-hat']) {
    const o = root?.getObjectByName(n);
    if (o) o.visible = false;
  }
  for (const n of ['hero-held-tool', 'tool:axe']) {
    const o = root?.getObjectByName(n);
    if (o) o.visible = false;
  }
  return { playerMounted: !!st.player.mounted, horseMounted: !!h.mounted, yaw };
});

await page.waitForFunction(
  () => window.__tfHeroV2.h12Clip === 'mount' && window.__tfHeroV2.h12Playing === 1,
  null,
  { timeout: 15000 },
);
await page.evaluate(() => {
  for (const n of ['char-adam', 'char-jacqueline-ai']) {
    const o = window.__tf.scene.getObjectByName(n);
    if (o) o.visible = false;
  }
  const h = window.__tf.scene.getObjectByName('char-hero-adult')?.userData?.heroV2?.h12;
  const act = h?.action;
  if (act) {
    act.time = (act.getClip()?.duration || 1) * 0.55;
    h.mixer.update(0);
  }
});
await page.waitForTimeout(450);
const ropeStats = await page.evaluate(() => window.__tfRopes ?? null);
const pCam = async (eye, look, file) => {
  await page.evaluate(({ eye, look }) => {
    window.__tf.camAt(eye, look);
  }, { eye, look });
  await page.waitForTimeout(220);
  await page.screenshot({ path: `${out}/${file}` });
};
const pos = await page.evaluate(() => {
  const p = window.__tf.state.player.position;
  const h = window.__tf.state.horses.find((x) => x.mounted) ?? window.__tf.state.horses[0];
  return { x: p.x, y: p.y, z: p.z, hx: h?.x, hz: h?.z, hyaw: h?.yaw, pyaw: window.__tf.state.player.yaw };
});
const yaw = pos.pyaw ?? 0;
const fx = Math.sin(yaw), fz = Math.cos(yaw);
const rx = Math.cos(yaw), rz = -Math.sin(yaw);
// Keep eye ≥ ~3.2m from body so fadeNearBodies stays opaque
const look = [pos.x, pos.y + 0.95, pos.z];
await pCam(
  [pos.x - fx * 3.6 + rx * 1.2, pos.y + 1.65, pos.z - fz * 3.6 + rz * 1.2],
  look,
  'mount-onhorse-mid-956x440.png',
);
const handAim = await page.evaluate(() => {
  const root = window.__tf.scene.getObjectByName('char-hero-adult');
  const hl = root?.getObjectByName('hand_l');
  const hr = root?.getObjectByName('hand_r');
  if (!hl || !hr) return null;
  const lx = hl.matrixWorld.elements[12], ly = hl.matrixWorld.elements[13], lz = hl.matrixWorld.elements[14];
  const rx = hr.matrixWorld.elements[12], ry = hr.matrixWorld.elements[13], rz = hr.matrixWorld.elements[14];
  return { x: (lx + rx) * 0.5, y: (ly + ry) * 0.5, z: (lz + rz) * 0.5 };
});
// Close: rein hands from the rider's right, far enough to stay opaque
// Close: rein/lap from the rider's right — ≥3.2m so fadeNearBodies stays opaque
await pCam(
  [pos.x + rx * 3.3 - fx * 0.2, pos.y + 1.55, pos.z + rz * 3.3 - fz * 0.2],
  handAim ? [handAim.x, handAim.y + 0.05, handAim.z] : [pos.x, pos.y + 1.15, pos.z],
  'mount-onhorse-close-956x440.png',
);
// True side (+right of facing) — clear of camp trees
await pCam(
  [pos.x + rx * 4.2, pos.y + 1.4, pos.z + rz * 4.2],
  look,
  'mount-onhorse-side-956x440.png',
);
// Front 3/4 — rein hands → bit
await pCam(
  [pos.x + fx * 3.4 + rx * 1.5, pos.y + 1.5, pos.z + fz * 3.4 + rz * 1.5],
  [pos.x, pos.y + 1.1, pos.z],
  'mount-onhorse-front-956x440.png',
);
// Low side — thigh wrap / seat on barrel (fade-safe standoff)
await pCam(
  [pos.x + rx * 3.5 - fx * 0.4, pos.y + 0.95, pos.z + rz * 3.5 - fz * 0.4],
  [pos.x, pos.y + 0.95, pos.z],
  'mount-onhorse-thigh-956x440.png',
);
const stats = await page.evaluate(() => ({
  clip: window.__tfHeroV2.h12Clip,
  playing: window.__tfHeroV2.h12Playing,
  time: window.__tfHeroV2.h12Time,
  dur: window.__tfHeroV2.h12Duration,
  playerMounted: window.__tf.state.player.mounted,
  ropes: window.__tfRopes ?? null,
}));
await hideEvidenceChrome(page);
const seatProbe = await page.evaluate(() => {
  const tf = window.__tf;
  const st = tf.state;
  const root = tf.scene.getObjectByName('char-hero-adult');
  const h = st.horses.find((x) => x.mounted) ?? st.horses[0];
  if (!root || !h) return null;
  const wpos = (n) => {
    const o = root.getObjectByName(n);
    if (!o) return null;
    return {
      x: Math.round(o.matrixWorld.elements[12] * 1000) / 1000,
      y: Math.round(o.matrixWorld.elements[13] * 1000) / 1000,
      z: Math.round(o.matrixWorld.elements[14] * 1000) / 1000,
    };
  };
  const pelvis = wpos('pelvis');
  const thighL = wpos('thigh_l');
  const thighR = wpos('thigh_r');
  const calfL = wpos('calf_l');
  const calfR = wpos('calf_r');
  const footL = wpos('foot_l');
  const footR = wpos('foot_r');
  const barrelTopY = Math.round((h.y + 1.64) * 1000) / 1000;
  const saddleTopY = Math.round((h.y + 1.66 * 1.08) * 1000) / 1000;
  const clearPelvis = pelvis ? Math.round((pelvis.y - barrelTopY) * 1000) / 1000 : null;
  const clearSaddle = pelvis ? Math.round((pelvis.y - saddleTopY) * 1000) / 1000 : null;
  const kneeSpread = (calfL && calfR) ? Math.round(Math.abs(calfL.x - calfR.x) * 1000) / 1000 : null;
  const thighSpread = (thighL && thighR) ? Math.round(Math.abs(thighL.x - thighR.x) * 1000) / 1000 : null;
  return {
    pelvis, thighL, thighR, calfL, calfR, footL, footR,
    horseY: Math.round(h.y * 1000) / 1000,
    barrelTopY,
    saddleTopY,
    clearPelvisM: clearPelvis,
    clearSaddleM: clearSaddle,
    kneeSpreadM: kneeSpread,
    thighSpreadM: thighSpread,
    riderLiftNote: '1.90',
  };
});
const reinProbe = await page.evaluate(() => {
  const tf = window.__tf;
  const st = tf.state;
  const root = tf.scene.getObjectByName('char-hero-adult');
  const h = st.horses.find((x) => x.mounted) ?? st.horses[0];
  if (!root || !h) return null;
  const hy = Math.sin(h.yaw), hz = Math.cos(h.yaw);
  // Match horse-rope withers target (closer seat — was 0.55/1.5)
  const wit = { x: h.x + hy * 0.41, y: h.y + 1.78, z: h.z + hz * 0.41 };
  const handLen = (bone) => {
    const o = root.getObjectByName(bone);
    if (!o) return null;
    const x = o.matrixWorld.elements[12], y = o.matrixWorld.elements[13], z = o.matrixWorld.elements[14];
    const dx = wit.x - x, dy = wit.y - y, dz = wit.z - z;
    const full = Math.hypot(dx, dy, dz);
    return {
      fullM: Math.round(full * 1000) / 1000,
      tubeM: Math.round(Math.min(full, 0.40) * 1000) / 1000,
    };
  };
  const l = handLen('hand_l');
  const r = handLen('hand_r');
  return {
    gapHandLWithersM: l?.fullM ?? null,
    gapHandRWithersM: r?.fullM ?? null,
    reinTubeLM: l?.tubeM ?? null,
    reinTubeRM: r?.tubeM ?? null,
    maxTubeM: 0.40,
  };
});
await writeFile(
  `${out}/mount-onhorse-receipt.json`,
  JSON.stringify({
    utc: new Date().toISOString(),
    mounted,
    pos,
    ropeStats,
    stats,
    reinProbe,
    seatProbe,
    shots: ['mid', 'close', 'side', 'front', 'thigh'],
    seat: 'astride + riderLift 1.90; back-offset 0.18; thigh X62/Y66 calf X-40; clearSaddleM primary (wrap)',
    reins: 'palm→withers tubes clamp 0.40m + sag 0.12 (held-grip read; was end-on paddles at 0.16)',
    fade: 'ridden horse skipped in fadeNearBodies (opaque seat read)',
    pages_dispatch: false,
  }, null, 2) + '\n',
);
console.log(JSON.stringify({ mounted, ropeStats, stats, reinProbe, seatProbe, pos }));
await browser.close();
