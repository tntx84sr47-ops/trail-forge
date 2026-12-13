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
});
await page.waitForFunction(() => window.__tfHeroV2?.active === 1 && window.__tfHeroV2?.h12Ready === 4, null, { timeout: 90000 });

const hideUi = async () => {
  await page.evaluate(() => {
    let style = document.getElementById('tf-h16-evidence-chrome');
    if (!style) {
      style = document.createElement('style');
      style.id = 'tf-h16-evidence-chrome';
      document.head.appendChild(style);
    }
    style.textContent = `#ui-root,#hud,#q1-layer,#thoughtLayer,#speechLayer,#presenceLayer,#tf-horse-aa,#tf-near-dock,#tf-hero-plate,#tf-pack-chip,.topbar,.minimap-wrap,.hotbar,.combat,.toast,.toast-stack,.stick-zone,.look-pad,#centerDot,#w1-landmarks,.cplate,.fx-layer,#b1CalmMarks,#zoomReset,#s1-chat-btn,#s1-chat,#s1-world,#tf-tip,#tf-horse-stable{display:none!important;visibility:hidden!important;pointer-events:none!important;}`;
    for (const sel of ['#ui-root', '#hud']) {
      const el = document.querySelector(sel);
      if (el instanceof HTMLElement) {
        el.hidden = true;
        el.style.setProperty('display', 'none', 'important');
      }
    }
  });
};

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
await hideUi();

const probe = await page.evaluate(() => {
  const tf = window.__tf;
  const adam = tf.scene.getObjectByName('char-adam');
  const hero = tf.scene.getObjectByName('char-hero-adult');
  const hand = hero?.getObjectByName('hand_r');
  const el = (o) => (o ? {
    x: o.matrixWorld.elements[12],
    y: o.matrixWorld.elements[13],
    z: o.matrixWorld.elements[14],
  } : null);
  const handPos = el(hand);
  let adamRoot = el(adam);
  let adamTorso = null;
  let adamLegs = null;
  if (adam) {
    adam.updateWorldMatrix(true, true);
    adamRoot = el(adam);
    // Mid-height ≈ torso; lower third ≈ dangling legs the cradle holds
    let minY = Infinity, maxY = -Infinity, sx = 0, sy = 0, sz = 0, n = 0;
    const pts = [];
    adam.traverse((o) => {
      if (!o.isMesh) return;
      const e = o.matrixWorld.elements;
      const p = { x: e[12], y: e[13], z: e[14] };
      pts.push(p);
      minY = Math.min(minY, p.y);
      maxY = Math.max(maxY, p.y);
      sx += p.x; sy += p.y; sz += p.z;
      n++;
    });
    if (n) {
      adamTorso = { x: sx / n, y: (minY + maxY) * 0.5, z: sz / n };
      const legCut = minY + (maxY - minY) * 0.34;
      const legs = pts.filter((p) => p.y <= legCut);
      if (legs.length) {
        const lx = legs.reduce((s, p) => s + p.x, 0) / legs.length;
        const ly = legs.reduce((s, p) => s + p.y, 0) / legs.length;
        const lz = legs.reduce((s, p) => s + p.z, 0) / legs.length;
        adamLegs = { x: lx, y: ly, z: lz };
      }
    }
  }
  const gapTo = (a) => {
    if (!a || !handPos) return null;
    return Math.round(Math.hypot(a.x - handPos.x, a.y - handPos.y, a.z - handPos.z) * 1000) / 1000;
  };
  return {
    carried: !!tf.state.companion.carried,
    anim: tf.state.player.anim,
    adam: adamRoot ? { ...adamRoot, visible: !!adam?.visible } : null,
    adamTorso,
    adamLegs,
    hand: handPos,
    gapHandAdam: gapTo(adamRoot),
    gapHandAdamTorso: gapTo(adamTorso),
    gapHandAdamLegs: gapTo(adamLegs),
    carryFit: window.__tfCarry?.fit ?? null,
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
// Side-on cradle read at Adam torso / father hands (opaque via adamCarried fade skip)
const cradle = await page.evaluate(() => {
  const adam = window.__tf.scene.getObjectByName('char-adam');
  const hand = window.__tf.scene.getObjectByName('char-hero-adult')?.getObjectByName('hand_r');
  if (!adam || !hand) return null;
  const ax = adam.matrixWorld.elements[12], ay = adam.matrixWorld.elements[13], az = adam.matrixWorld.elements[14];
  const hx = hand.matrixWorld.elements[12], hy = hand.matrixWorld.elements[13], hz = hand.matrixWorld.elements[14];
  return { x: (ax + hx) * 0.5, y: (ay + hy) * 0.5 + 0.25, z: (az + hz) * 0.5 };
});
const look = cradle ?? { x: pos.x, y: pos.y + 1.25, z: pos.z };
// Character faces +Z at yaw=0 → right is -X. Tighter right-rear for arm wrap read.
await pCam(
  [look.x - 1.35, look.y + 0.28, look.z - 0.95],
  [look.x, look.y + 0.02, look.z],
  'carry-close-956x440.png',
);
await pCam(
  [look.x - 2.1, look.y + 0.55, look.z - 1.55],
  [look.x, look.y + 0.08, look.z],
  'carry-mid-956x440.png',
);
// H16-requested opaque natural angles: rear / side / 3-4
await pCam(
  [look.x + 0.15, look.y + 0.45, look.z - 2.05],
  [look.x, look.y + 0.12, look.z],
  'carry-rear-956x440.png',
);
await pCam(
  [look.x - 2.35, look.y + 0.35, look.z + 0.1],
  [look.x, look.y + 0.1, look.z],
  'carry-side-956x440.png',
);
await pCam(
  [look.x - 1.55, look.y + 0.5, look.z - 1.65],
  [look.x, look.y + 0.08, look.z],
  'carry-threequarter-956x440.png',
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
    shots: ['with-companion-mid', 'close', 'mid', 'rear', 'side', 'threequarter'],
    intent: 'Adam carried + H12 support-shelf; opaque rear/side/3-4 for H16',
    chrome: 'ui-root force-hidden',
    pages_dispatch: false,
  }, null, 2) + '\n',
);
console.log(JSON.stringify({ setup, probe, stats }));
await browser.close();
