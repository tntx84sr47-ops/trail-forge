import { chromium } from '@playwright/test';
import { mkdir } from 'fs/promises';
import { hideEvidenceChrome } from './h16-evidence-chrome.mjs';
const out = 'docs/hero/qa/h12-h16-frames';
await mkdir(out, { recursive: true });
const browser = await chromium.launch({ headless: true, args: ['--use-gl=angle','--use-angle=swiftshader-webgl','--ignore-gpu-blocklist'] });
const ctx = await browser.newContext({ viewport: { width: 956, height: 440 }, hasTouch: true, isMobile: true });
const page = await ctx.newPage();
await page.goto('http://127.0.0.1:4851/?jac=0&tack=0&herov2=hero-g1-father-a-starter', { waitUntil: 'domcontentloaded' });
await page.waitForFunction(() => !!window.__tf?.goCamp, null, { timeout: 90000 });
await page.evaluate(() => {
  const tf = window.__tf;
  document.getElementById('tutSkip')?.click();
  tf.command({ type: 'setQuality', q: 'low' });
  tf.goCamp();
  setInterval(() => { tf.state.quests.scenes.length = 0; tf.state.timeOfDay = 0.5; tf.state.weather = 'clear'; }, 100);
  const p = tf.state.player.position; p.x = 40; p.z = 40; p.y = tf.game.heightAt(40, 40) + 1;
  for (const h of tf.state.horses) { h.x = 90; h.z = 90; }
  tf.state.companion.x = 200; tf.state.companion.z = 200;
  // Evidence chrome: force-hide UI (tf-cutscene alone does not hide HUD)
  let style = document.getElementById('tf-h16-evidence-chrome');
  if (!style) { style = document.createElement('style'); style.id = 'tf-h16-evidence-chrome'; document.head.appendChild(style); }
  style.textContent = '#ui-root,#hud,#q1-layer,#thoughtLayer,#speechLayer,#presenceLayer,#tf-horse-aa,#tf-near-dock,#tf-hero-plate,#tf-pack-chip,.topbar,.minimap-wrap,.hotbar,.combat,.toast,.toast-stack,.stick-zone,.look-pad,#centerDot,#w1-landmarks,.cplate,.fx-layer{display:none!important;visibility:hidden!important;pointer-events:none!important;}';
  for (const sel of ['#ui-root','#hud']) { const el=document.querySelector(sel); if (el) { el.hidden=true; el.style.setProperty('display','none','important'); } }
});
await page.waitForFunction(() => window.__tfHeroV2?.active === 1 && window.__tfHeroV2?.h12Ready === 4, null, { timeout: 90000 });
await hideEvidenceChrome(page);
await page.evaluate(() => {
  const scene = window.__tf.scene;
  // Hide cast companions so H16 contact review is not occluded
  for (const n of ['char-adam', 'char-jacqueline-ai']) {
    const o = scene.getObjectByName(n); if (o) o.visible = false;
  }
  const root = scene.getObjectByName('char-hero-adult');
  for (const n of ['gear-vest','gear-pants','gear-boot-l','gear-boot-r','gear-glove-l','gear-glove-r','gear-bag','gear-hat']) {
    const o = root.getObjectByName(n); if (o) o.visible = false;
  }
});
const clips = ['gather','craft','carry','mount'];
/** Seek H12 mixer to a fraction of the current clip (mount is ~15s — wall-clock waits miss the seat). */
async function seekH12(frac) {
  await page.evaluate((f) => {
    const root = window.__tf.scene.getObjectByName('char-hero-adult');
    const h = root?.userData?.heroV2?.h12;
    const act = h?.action;
    if (!act) return;
    const dur = act.getClip()?.duration || 1;
    act.time = Math.max(0, Math.min(dur * 0.999, dur * f));
    h.mixer.update(0);
  }, frac);
}
/** Wide 3/4 that keeps boots in frame (prior cam cropped feet). */
async function camFull() {
  await page.evaluate(() => {
    const tf = window.__tf;
    const p = tf.state.player.position;
    tf.camAt([p.x + 3.5, p.y + 1.55, p.z - 0.85], [p.x, p.y + 0.72, p.z]);
  });
}
async function camFeet() {
  await page.evaluate(() => {
    const tf = window.__tf;
    const root = tf.scene.getObjectByName('char-hero-adult');
    const boot = root.getObjectByName('hero-v2')?.getObjectByName('foot_r')
      || root.getObjectByName('hero-v2')?.getObjectByName('foot_l');
    const p = tf.state.player.position;
    if (!boot) {
      tf.camAt([p.x + 1.6, p.y + 0.55, p.z - 0.9], [p.x, p.y + 0.12, p.z]);
      return;
    }
    const v = boot.getWorldPosition(new boot.position.constructor());
    tf.camAt([v.x + 1.15, v.y + 0.55, v.z - 0.75], [v.x, v.y + 0.05, v.z]);
  });
}
async function camHand() {
  await page.evaluate(() => {
    const tf = window.__tf;
    const root = tf.scene.getObjectByName('char-hero-adult');
    const hand = root.getObjectByName('hero-v2')?.getObjectByName('hand_r');
    if (!hand) return;
    const v = hand.getWorldPosition(new hand.position.constructor());
    tf.camAt([v.x + 0.55, v.y + 0.12, v.z - 0.35], [v.x, v.y, v.z]);
  });
}
const results = [];
for (const clip of clips) {
  await page.evaluate((c) => {
    window.__tfHeroV2.forceH12 = c;
    // H16: axe must not persist into carry/mount review frames
    const root = window.__tf.scene.getObjectByName('char-hero-adult');
    const showAxe = c === 'gather' || c === 'craft';
    for (const n of ['hero-held-tool', 'tool:axe']) {
      const o = root?.getObjectByName(n);
      if (o) o.visible = showAxe;
    }
  }, clip);
  await page.waitForFunction((c) => window.__tfHeroV2.h12Clip === c && window.__tfHeroV2.h12Playing === 1, clip, { timeout: 10000 });
  await camFull();
  await seekH12(0.04);
  await page.waitForTimeout(200);
  await page.screenshot({ path: `${out}/${clip}-start-956x440.png` });
  await seekH12(0.55);
  await page.waitForTimeout(200);
  await page.screenshot({ path: `${out}/${clip}-mid-956x440.png` });
  // Uncropped full-body mid for contact silhouette review
  await page.screenshot({ path: `${out}/${clip}-full-956x440.png` });
  await seekH12(0.92);
  await page.waitForTimeout(200);
  await page.screenshot({ path: `${out}/${clip}-end-956x440.png` });
  // Feet / sole contact at mid
  await seekH12(0.55);
  await camFeet();
  await page.waitForTimeout(200);
  await page.screenshot({ path: `${out}/${clip}-feet-956x440.png` });
  // closeup torso/hands at mid seat/work
  await camHand();
  await page.waitForTimeout(200);
  await page.screenshot({ path: `${out}/${clip}-close-956x440.png` });
  results.push({ clip, playing: await page.evaluate(() => window.__tfHeroV2.h12Playing) });
}
await page.evaluate(() => { window.__tfHeroV2.forceH12 = ''; });
const { writeFile } = await import('fs/promises');
await writeFile(`${out}/manifest.json`, JSON.stringify({
  utc: new Date().toISOString(),
  tip: 'pending',
  results,
  shots: ['start', 'mid', 'full', 'end', 'feet', 'close'],
  note: 'H16 seek frames; full+feet uncropped; companion off-frame; gear hidden; contact still HOLD',
}, null, 2));
console.log(JSON.stringify(results));
await browser.close();
