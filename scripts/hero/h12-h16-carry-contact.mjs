/** H16: Carry mid/close with Adam actually carried (object/contact review). */
import { chromium } from '@playwright/test';
import { mkdir, writeFile } from 'fs/promises';

const out = 'docs/hero/qa/h12-h16-frames';
await mkdir(out, { recursive: true });
const browser = await chromium.launch({
  headless: true,
  args: ['--use-gl=angle', '--use-angle=swiftshader-webgl', '--ignore-gpu-blocklist'],
});
const page = await (await browser.newContext({ viewport: { width: 956, height: 440 }, hasTouch: true, isMobile: true })).newPage();
// jac=0 keeps Jacqueline off; Adam must stay for carry contact
await page.goto('http://127.0.0.1:4851/?jac=0&herov2=hero-g1-father-a-starter', { waitUntil: 'domcontentloaded' });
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
  document.getElementById('hud')?.classList.add('tf-cutscene');
  document.body.classList.add('tf-cutscene');
});
await page.waitForFunction(() => window.__tfHeroV2?.active === 1 && window.__tfHeroV2?.h12Ready === 4, null, { timeout: 90000 });

const setup = await page.evaluate(() => {
  const tf = window.__tf;
  const st = tf.state;
  const p = st.player.position;
  p.x = 36;
  p.z = 30;
  p.y = tf.game.heightAt(p.x, p.z) + 1;
  st.player.yaw = 0;
  st.player.mounted = false;
  for (const h of st.horses ?? []) {
    h.x = p.x + 90;
    h.z = p.z + 90;
    h.mounted = false;
  }
  // Carry Adam — the real H12 carry contact subject
  st.companion.carried = true;
  st.companion.x = p.x;
  st.companion.z = p.z;
  st.player.anim = 'carry';
  window.__tfHeroV2.forceH12 = 'carry';
  setInterval(() => {
    st.companion.carried = true;
    st.player.anim = 'carry';
    st.player.mounted = false;
    window.__tfHeroV2.forceH12 = 'carry';
    const adam = tf.scene.getObjectByName('char-adam');
    if (adam) adam.visible = true;
  }, 100);
  const root = tf.scene.getObjectByName('char-hero-adult');
  for (const n of ['gear-vest', 'gear-pants', 'gear-boot-l', 'gear-boot-r', 'gear-glove-l', 'gear-glove-r', 'gear-bag', 'gear-hat']) {
    const o = root?.getObjectByName(n);
    if (o) o.visible = false;
  }
  // No axe while reviewing carry contact
  for (const n of ['hero-held-tool', 'tool:axe']) {
    const o = root?.getObjectByName(n);
    if (o) o.visible = false;
  }
  const jac = tf.scene.getObjectByName('char-jacqueline-ai');
  if (jac) jac.visible = false;
  const adam = tf.scene.getObjectByName('char-adam');
  if (adam) adam.visible = true;
  return { carried: !!st.companion.carried, adamVisible: !!adam?.visible };
});

await page.waitForFunction(
  () => window.__tfHeroV2.h12Clip === 'carry' && window.__tfHeroV2.h12Playing === 1,
  null,
  { timeout: 15000 },
);
await page.evaluate(() => {
  const adam = window.__tf.scene.getObjectByName('char-adam');
  if (adam) adam.visible = true;
  const h = window.__tf.scene.getObjectByName('char-hero-adult')?.userData?.heroV2?.h12;
  const act = h?.action;
  if (act) {
    act.time = (act.getClip()?.duration || 1) * 0.55;
    h.mixer.update(0);
  }
});
await page.waitForTimeout(500);

const probe = await page.evaluate(() => {
  const tf = window.__tf;
  const adam = tf.scene.getObjectByName('char-adam');
  const hero = tf.scene.getObjectByName('char-hero-adult');
  const hand = hero?.getObjectByName('hand_r');
  let adamPos = null;
  let handPos = null;
  if (adam) adamPos = { x: adam.position.x, y: adam.position.y, z: adam.position.z, visible: adam.visible };
  if (hand) {
    handPos = {
      x: hand.matrixWorld.elements[12],
      y: hand.matrixWorld.elements[13],
      z: hand.matrixWorld.elements[14],
    };
  }
  let gap = null;
  if (adamPos && handPos) {
    gap = Math.round(Math.hypot(adamPos.x - handPos.x, adamPos.y - handPos.y, adamPos.z - handPos.z) * 1000) / 1000;
  }
  return {
    carried: !!tf.state.companion.carried,
    anim: tf.state.player.anim,
    adam: adamPos,
    hand: handPos,
    gapHandAdam: gap,
  };
});

const pCam = async (eye, look, file) => {
  await page.evaluate(({ eye, look }) => window.__tf.camAt(eye, look), { eye, look });
  await page.waitForTimeout(220);
  await page.screenshot({ path: `${out}/${file}` });
};

const pos = await page.evaluate(() => {
  const p = window.__tf.state.player.position;
  return { x: p.x, y: p.y, z: p.z };
});

await pCam(
  [pos.x + 3.4, pos.y + 1.55, pos.z - 1.0],
  [pos.x, pos.y + 0.95, pos.z],
  'carry-with-companion-mid-956x440.png',
);
// Keep ≥ ~3.0m so fadeNearBodies stays opaque on Adam
await pCam(
  [pos.x + 2.6, pos.y + 1.55, pos.z - 0.55],
  [pos.x, pos.y + 1.25, pos.z],
  'carry-close-956x440.png',
);
await pCam(
  [pos.x + 3.6, pos.y + 1.25, pos.z + 0.25],
  [pos.x, pos.y + 1.05, pos.z],
  'carry-mid-956x440.png',
);

const stats = await page.evaluate(() => ({
  clip: window.__tfHeroV2.h12Clip,
  playing: window.__tfHeroV2.h12Playing,
  time: window.__tfHeroV2.h12Time,
  carried: window.__tf.state.companion.carried,
}));

await writeFile(
  `${out}/carry-contact-receipt.json`,
  JSON.stringify({
    utc: new Date().toISOString(),
    setup,
    probe,
    stats,
    shots: ['with-companion-mid', 'close', 'mid'],
    intent: 'Adam carried + H12 carry mid; axe hidden',
    pages_dispatch: false,
  }, null, 2) + '\n',
);
console.log(JSON.stringify({ setup, probe, stats }));
await browser.close();
