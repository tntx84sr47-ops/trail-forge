/** H16: Mount clip mid frames while actually mounted on a horse (contact review). */
import { chromium } from '@playwright/test';
import { mkdir, writeFile } from 'fs/promises';

const out = 'docs/hero/qa/h12-h16-frames';
await mkdir(out, { recursive: true });
const browser = await chromium.launch({
  headless: true,
  args: ['--use-gl=angle', '--use-angle=swiftshader-webgl', '--ignore-gpu-blocklist'],
});
const ctx = await browser.newContext({ viewport: { width: 956, height: 440 }, hasTouch: true, isMobile: true });
const page = await ctx.newPage();
await page.goto('http://127.0.0.1:4851/?jac=0&herov2=hero-g1-father-a-starter', { waitUntil: 'domcontentloaded' });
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
  document.getElementById('hud')?.classList.add('tf-cutscene');
  document.body.classList.add('tf-cutscene');
});
await page.waitForFunction(() => window.__tfHeroV2?.active === 1 && window.__tfHeroV2?.h12Ready === 4, null, { timeout: 90000 });

const mounted = await page.evaluate(() => {
  const tf = window.__tf;
  const st = tf.state;
  const p = st.player.position;
  let h = st.horses.find((x) => x.tamed) ?? st.horses[0];
  if (!h) {
    st.horses.push({
      id: 'h16mount', x: p.x, y: p.y, z: p.z, yaw: 0, mounted: false, tamed: true, summoned: true,
    });
    h = st.horses[st.horses.length - 1];
  }
  h.tamed = true;
  h.summoned = true;
  h.x = p.x + 0.35;
  h.z = p.z + 0.15;
  h.y = tf.game.heightAt(h.x, h.z);
  h.yaw = st.player.yaw ?? 0;
  h.mounted = true;
  st.player.mounted = true;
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
  // No axe while reviewing Mount-on-horse seat/rein contact
  for (const n of ['hero-held-tool', 'tool:axe']) {
    const o = root?.getObjectByName(n);
    if (o) o.visible = false;
  }
  return { playerMounted: !!st.player.mounted, horseMounted: !!h.mounted };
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
await page.waitForTimeout(250);
await page.evaluate(() => {
  const tf = window.__tf;
  const p = tf.state.player.position;
  tf.camAt([p.x + 3.8, p.y + 1.7, p.z - 1.1], [p.x, p.y + 0.85, p.z]);
});
await page.waitForTimeout(200);
await page.screenshot({ path: `${out}/mount-onhorse-mid-956x440.png` });
await page.evaluate(() => {
  const tf = window.__tf;
  const p = tf.state.player.position;
  tf.camAt([p.x + 2.2, p.y + 1.35, p.z - 0.55], [p.x, p.y + 0.95, p.z]);
});
await page.waitForTimeout(200);
await page.screenshot({ path: `${out}/mount-onhorse-close-956x440.png` });
const stats = await page.evaluate(() => ({
  clip: window.__tfHeroV2.h12Clip,
  playing: window.__tfHeroV2.h12Playing,
  time: window.__tfHeroV2.h12Time,
  dur: window.__tfHeroV2.h12Duration,
  playerMounted: window.__tf.state.player.mounted,
}));
await writeFile(
  `${out}/mount-onhorse-receipt.json`,
  JSON.stringify({ utc: new Date().toISOString(), mounted, stats, pages_dispatch: false }, null, 2) + '\n',
);
console.log(JSON.stringify({ mounted, stats }));
await browser.close();
