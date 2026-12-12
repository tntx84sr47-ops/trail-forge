import { chromium } from '@playwright/test';
import { mkdir } from 'fs/promises';
const out = 'docs/hero/qa/h12-h16-frames';
await mkdir(out, { recursive: true });
const browser = await chromium.launch({ headless: true, args: ['--use-gl=angle','--use-angle=swiftshader-webgl','--ignore-gpu-blocklist'] });
const ctx = await browser.newContext({ viewport: { width: 956, height: 440 }, hasTouch: true, isMobile: true });
const page = await ctx.newPage();
await page.goto('http://127.0.0.1:4851/?jac=0&herov2=hero-g1-father-a-starter', { waitUntil: 'domcontentloaded' });
await page.waitForFunction(() => !!window.__tf?.goCamp, null, { timeout: 90000 });
await page.evaluate(() => {
  const tf = window.__tf;
  document.getElementById('tutSkip')?.click();
  tf.command({ type: 'setQuality', q: 'low' });
  tf.goCamp();
  setInterval(() => { tf.state.quests.scenes.length = 0; tf.state.timeOfDay = 0.5; tf.state.weather = 'clear'; }, 100);
  const p = tf.state.player.position; p.x = 40; p.z = 40; p.y = tf.game.heightAt(40, 40) + 1;
  for (const h of tf.state.horses) { h.x = 90; h.z = 90; }
  tf.state.companion.x = 80; tf.state.companion.z = 80;
  // hide HUD chrome for cleaner H16 frames
  document.getElementById('hud')?.classList.add('tf-cutscene');
  document.body.classList.add('tf-cutscene');
});
await page.waitForFunction(() => window.__tfHeroV2?.active === 1 && window.__tfHeroV2?.h12Ready === 4, null, { timeout: 90000 });
await page.evaluate(() => {
  const root = window.__tf.scene.getObjectByName('char-hero-adult');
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
async function camWide() {
  await page.evaluate(() => {
    const tf = window.__tf;
    const p = tf.state.player.position;
    tf.camAt([p.x + 2.6, p.y + 1.15, p.z - 0.35], [p.x, p.y + 0.95, p.z]);
  });
}
const results = [];
for (const clip of clips) {
  await page.evaluate((c) => { window.__tfHeroV2.forceH12 = c; }, clip);
  await page.waitForFunction((c) => window.__tfHeroV2.h12Clip === c && window.__tfHeroV2.h12Playing === 1, clip, { timeout: 10000 });
  await camWide();
  await seekH12(0.04);
  await page.waitForTimeout(200);
  await page.screenshot({ path: `${out}/${clip}-start-956x440.png` });
  await seekH12(0.55);
  await page.waitForTimeout(200);
  await page.screenshot({ path: `${out}/${clip}-mid-956x440.png` });
  await seekH12(0.92);
  await page.waitForTimeout(200);
  await page.screenshot({ path: `${out}/${clip}-end-956x440.png` });
  // closeup torso/hands at mid seat/work
  await seekH12(0.55);
  await page.evaluate(() => {
    const tf = window.__tf;
    const root = tf.scene.getObjectByName('char-hero-adult');
    const hand = root.getObjectByName('hero-v2')?.getObjectByName('hand_r');
    if (!hand) return;
    const v = hand.getWorldPosition(new hand.position.constructor());
    tf.camAt([v.x + 0.55, v.y + 0.12, v.z - 0.35], [v.x, v.y, v.z]);
  });
  await page.waitForTimeout(200);
  await page.screenshot({ path: `${out}/${clip}-close-956x440.png` });
  results.push({ clip, playing: await page.evaluate(() => window.__tfHeroV2.h12Playing) });
}
await page.evaluate(() => { window.__tfHeroV2.forceH12 = ''; });
const { writeFile } = await import('fs/promises');
await writeFile(`${out}/manifest.json`, JSON.stringify({ utc: new Date().toISOString(), tip: 'cfd4a970e', results, note: 'H16 review frames; cutscene HUD; gear sockets hidden; final contact still HOLD' }, null, 2));
console.log(JSON.stringify(results));
await browser.close();
