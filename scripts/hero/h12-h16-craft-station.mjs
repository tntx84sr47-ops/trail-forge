/** H16: Craft at a real workbench with mid-progress workpiece + held craft tool. */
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

const setup = await page.evaluate(() => {
  const tf = window.__tf;
  const st = tf.state;
  const p = st.player.position;
  // Clear camp clutter: open grass patch
  p.x = 28;
  p.z = 22;
  p.y = tf.game.heightAt(p.x, p.z) + 1;
  st.player.yaw = 0;
  for (const h of st.horses ?? []) {
    h.x = p.x + 80;
    h.z = p.z + 80;
    h.mounted = false;
  }
  st.companion.x = p.x + 90;
  st.companion.z = p.z + 90;
  for (const n of ['char-adam', 'char-jacqueline-ai']) {
    const o = tf.scene.getObjectByName(n);
    if (o) o.visible = false;
  }
  const root = tf.scene.getObjectByName('char-hero-adult');
  for (const n of ['gear-vest', 'gear-pants', 'gear-boot-l', 'gear-boot-r', 'gear-glove-l', 'gear-glove-r', 'gear-bag', 'gear-hat']) {
    const o = root?.getObjectByName(n);
    if (o) o.visible = false;
  }
  // Real workbench in front of the hero (+Z facing)
  st.builds = (st.builds ?? []).filter((b) => b.uid !== 'h16_wb');
  const bx = p.x;
  const bz = p.z + 1.6;
  st.builds.push({
    uid: 'h16_wb',
    id: 'workbench',
    mat: 'wood',
    x: bx,
    y: tf.game.heightAt(bx, bz),
    z: bz,
    rot: Math.PI, // face the player
    sdur: 100,
    stage: 'done',
  });
  if (!st.unlockedRecipes.includes('craft_plank')) st.unlockedRecipes.push('craft_plank');
  st.inventory = [{ id: 'wood', qty: 40 }];
  // Mid-job so workpiece is "shaped" (1/3..2/3)
  st.craftQueue = [{ recipeId: 'craft_plank', qty: 1, progress: 5.2, duration: 10 }];
  st.player.anim = 'craft';
  st.player.mounted = false;
  // Knife for carve grip (not the default axe hotbar slot)
  st.hotbar[st.hotbarIndex] = 'knife';
  window.__tfHeroV2.forceH12 = 'craft';
  return {
    player: { x: p.x, y: p.y, z: p.z },
    bench: { x: bx, z: bz },
    queue: st.craftQueue.length,
    recipe: st.craftQueue[0].recipeId,
  };
});

await page.waitForFunction(() => window.__tfHeroV2.h12Clip === 'craft' && window.__tfHeroV2.h12Playing === 1, null, { timeout: 15000 });
// Let BuildView + workshop art attach the workpiece
await page.waitForTimeout(900);
await page.evaluate(() => {
  for (const n of ['char-adam', 'char-jacqueline-ai']) {
    const o = window.__tf.scene.getObjectByName(n);
    if (o) o.visible = false;
  }
  const h = window.__tf.scene.getObjectByName('char-hero-adult')?.userData?.heroV2?.h12;
  const act = h?.action;
  if (act) {
    // Author polish centers ~0.45 of the clip; stay in that grip window
    act.time = (act.getClip()?.duration || 1) * 0.48;
    h.mixer.update(0);
  }
});
await page.waitForTimeout(350);

const probe = await page.evaluate(() => {
  const tf = window.__tf;
  const st = tf.state;
  const job = st.craftQueue?.[0];
  const root = tf.scene.getObjectByName('char-hero-adult');
  const tool = root?.getObjectByName('hero-held-tool');
  let workpiece = 0;
  tf.scene.traverse((o) => {
    if (o.name?.startsWith?.('workpiece:')) workpiece++;
  });
  const wb = st.builds.find((b) => b.uid === 'h16_wb');
  const dist = (a, b) => {
    if (!a || !b) return null;
    const ax = a.matrixWorld.elements[12], ay = a.matrixWorld.elements[13], az = a.matrixWorld.elements[14];
    const bx = b.matrixWorld.elements[12], by = b.matrixWorld.elements[13], bz = b.matrixWorld.elements[14];
    return Math.round(Math.hypot(ax - bx, ay - by, az - bz) * 1000) / 1000;
  };
  const fingerGapsM = {};
  for (const n of ['hand_r', 'middle_01_r', 'thumb_01_r', 'index_03_r', 'middle_03_r', 'hand_l', 'middle_01_l']) {
    fingerGapsM[n] = dist(root?.getObjectByName(n), tool);
  }
  return {
    anim: st.player.anim,
    queue: st.craftQueue?.length ?? 0,
    recipe: job?.recipeId ?? null,
    progress: job?.progress ?? null,
    duration: job?.duration ?? null,
    toolChildren: tool?.children?.length ?? 0,
    toolVisible: !!tool?.visible,
    workpiece,
    workshop: window.__tfWorkshopArt ?? null,
    bench: !!wb,
    gapPalmSocketM: fingerGapsM.hand_r,
    fingerGapsM,
  };
});

const pCam = async (eye, look, file) => {
  await page.evaluate(({ eye, look }) => window.__tf.camAt(eye, look), { eye, look });
  await page.waitForTimeout(220);
  await hideEvidenceChrome(page);
await page.screenshot({ path: `${out}/${file}` });
};

const pos = setup.player;
const bx = setup.bench.x;
const bz = setup.bench.z;
const handAim = await page.evaluate(() => {
  const root = window.__tf.scene.getObjectByName('char-hero-adult');
  const hand = root?.getObjectByName('hand_r');
  const tool = root?.getObjectByName('hero-held-tool');
  if (!hand || !tool) return null;
  const hx = hand.matrixWorld.elements[12], hy = hand.matrixWorld.elements[13], hz = hand.matrixWorld.elements[14];
  const sx = tool.matrixWorld.elements[12], sy = tool.matrixWorld.elements[13], sz = tool.matrixWorld.elements[14];
  return {
    mid: [(hx + sx) * 0.5, (hy + sy) * 0.5, (hz + sz) * 0.5],
    hand: [hx, hy, hz],
  };
});
// Mid: 3/4 over the bench — station + hero + workpiece
await pCam(
  [pos.x + 2.6, pos.y + 1.45, pos.z - 0.55],
  [bx, pos.y + 0.9, (pos.z + bz) * 0.5],
  'craft-station-mid-956x440.png',
);
// Close: side-on fist/knife — kneel pose needs more stand-off than gather (0.72 clipped tunic)
const lookGrip = handAim?.mid
  ? [handAim.mid[0], handAim.mid[1], handAim.mid[2]]
  : [pos.x + 0.15, pos.y + 0.7, pos.z + 1.05];
await pCam(
  [lookGrip[0] + 0.72, lookGrip[1] + 0.18, lookGrip[2] - 0.35],
  lookGrip,
  'craft-station-close-956x440.png',
);
// High three-quarter knife wrap evidence
await pCam(
  [lookGrip[0] + 0.48, lookGrip[1] + 0.52, lookGrip[2] - 0.28],
  [lookGrip[0], lookGrip[1] - 0.02, lookGrip[2]],
  'craft-station-wrap-956x440.png',
);
// Side: foot support vs kneeling carve pose
await pCam(
  [pos.x + 3.2, pos.y + 1.05, pos.z + 0.85],
  [pos.x, pos.y + 0.65, pos.z + 0.55],
  'craft-station-side-956x440.png',
);

const stats = await page.evaluate(() => ({
  clip: window.__tfHeroV2.h12Clip,
  playing: window.__tfHeroV2.h12Playing,
  time: window.__tfHeroV2.h12Time,
  anim: window.__tf.state.player.anim,
  queue: window.__tf.state.craftQueue?.length ?? 0,
  workshop: window.__tfWorkshopArt ?? null,
}));

await writeFile(
  `${out}/craft-station-receipt.json`,
  JSON.stringify({
    utc: new Date().toISOString(),
    setup,
    probe,
    stats,
    shots: ['mid', 'close', 'side'],
    intent: 'workbench + craft_plank mid-job + stronger two-hand wrap from pristine',
    grip: 'H12 craft wrap (pristine base) + knife/blank station',
    pages_dispatch: false,
  }, null, 2) + '\n',
);
console.log(JSON.stringify({ setup, probe, stats }));
await browser.close();
