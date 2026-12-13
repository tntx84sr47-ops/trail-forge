/** H16: mount hold-end seated side + rein shots (LoopOnce clamp @ duration). */
import { chromium } from '@playwright/test';
import { writeFile } from 'node:fs/promises';
import { hideEvidenceChrome } from './h16-evidence-chrome.mjs';

const out = 'docs/hero/qa/h12-h16-frames';
const browser = await chromium.launch({
  headless: true,
  args: ['--use-gl=angle', '--use-angle=swiftshader-webgl', '--ignore-gpu-blocklist'],
});
const page = await (await browser.newContext({ viewport: { width: 956, height: 440 } })).newPage();
await page.goto('http://127.0.0.1:4851/?jac=0&tack=0&herov2=hero-g1-father-a-starter', { waitUntil: 'domcontentloaded' });
await page.waitForFunction(() => !!window.__tf?.goCamp, null, { timeout: 90000 });
await page.evaluate(() => {
  document.getElementById('tutSkip')?.click();
  window.__tf.command({ type: 'setQuality', q: 'low' });
  window.__tf.goCamp();
  // Keep quest scenes empty so story chrome never reopens mid-shot
  setInterval(() => {
    const st = window.__tf?.state;
    if (!st) return;
    st.quests.scenes.length = 0;
    st.dialog = null;
    st.panel = null;
    st.timeOfDay = 0.5;
    st.weather = 'clear';
  }, 100);
});
await page.waitForFunction(() => window.__tfHeroV2?.active === 1 && window.__tfHeroV2?.h12Ready === 4, null, { timeout: 90000 });
await hideEvidenceChrome(page);
for (let i = 0; i < 14; i++) {
  await page.evaluate(() => {
    for (const b of document.querySelectorAll('button.q1-skipall, button[data-q1="skipall"], button.q1-skip, button[data-q1="skip"]')) {
      try { b.click(); } catch { /* ignore */ }
    }
    for (const b of document.querySelectorAll('button')) {
      if (/skip\s*all|пропустить\s*всё|пропустить|skip/i.test(b.textContent || '')) {
        try { b.click(); } catch { /* ignore */ }
      }
    }
    window.__tf.state.dialog = null;
    window.__tf.state.panel = null;
    window.__tf.state.quests.scenes.length = 0;
  });
  await page.waitForTimeout(50);
}
await page.evaluate(() => {
  const tf = window.__tf;
  const st = tf.state;
  st.panel = null;
  st.dialog = null;
  const p = st.player.position;
  p.x = 42;
  p.z = 38;
  p.y = tf.game.heightAt(p.x, p.z) + 1;
  st.player.yaw = 0;
  const h = st.horses.find((x) => x.tamed) || st.horses[0];
  h.tamed = true;
  h.summoned = true;
  h.mounted = true;
  st.player.mounted = true;
  h.yaw = 0;
  h.x = p.x;
  h.z = p.z - 0.22;
  h.y = tf.game.heightAt(h.x, h.z);
  window.__tfHeroV2.forceH12 = 'mount';
  for (const n of ['char-adam', 'char-jacqueline-ai']) {
    const o = window.__tf.scene.getObjectByName(n);
    if (o) o.visible = false;
  }
});
await page.waitForTimeout(1200);
const hold = await page.evaluate(() => {
  const root = window.__tf.scene.getObjectByName('char-hero-adult');
  const v = root?.userData?.heroV2;
  const a = v?.h12?.action;
  const clip = v?.h12?.clips?.mount;
  if (a && clip) {
    a.time = clip.duration;
    a.paused = true;
    v.h12.mixer.update(0);
  }
  const st = window.__tf.state;
  st.dialog = null;
  st.panel = null;
  st.quests.scenes.length = 0;
  // Evidence chrome strip: hide entire UI root (canvas is sibling under #app).
  // tf-cutscene class alone does NOT hide HUD CSS — force it.
  let style = document.getElementById('tf-h16-evidence-chrome');
  if (!style) {
    style = document.createElement('style');
    style.id = 'tf-h16-evidence-chrome';
    document.head.appendChild(style);
  }
  style.textContent = `
    #ui-root, #hud, #q1-layer, #thoughtLayer, #speechLayer, #presenceLayer,
    #tf-horse-aa, #tf-near-dock, #tf-hero-plate, #tf-pack-chip, .topbar,
    .minimap-wrap, .hotbar, .combat, .toast, .toast-stack, .stick-zone, .look-pad,
    #centerDot, #w1-landmarks, .cplate, .fx-layer, #b1CalmMarks, #zoomReset,
    #s1-chat-btn, #s1-chat, #s1-world, #tf-tip, #tf-horse-stable {
      display: none !important; visibility: hidden !important; pointer-events: none !important;
    }
  `;
  for (const sel of ['#ui-root', '#hud', '#q1-layer', '#thoughtLayer', '#tf-horse-aa', '#presenceLayer']) {
    const el = document.querySelector(sel);
    if (el instanceof HTMLElement) {
      el.hidden = true;
      el.style.setProperty('display', 'none', 'important');
      el.setAttribute('aria-hidden', 'true');
    }
  }
  for (const n of ['char-adam', 'char-jacqueline-ai']) {
    const o = window.__tf.scene.getObjectByName(n);
    if (o) o.visible = false;
  }
  let reinMeshes = 0;
  window.__tf.scene.traverse((o) => {
    if (o.isMesh && o.visible && o.material?.color?.getHex?.() === 0x5c3a1e) reinMeshes++;
  });
  return {
    actionTime: a?.time ?? null,
    duration: clip?.duration ?? null,
    paused: !!a?.paused,
    clampWhenFinished: !!a?.clampWhenFinished,
    loop: a?.loop,
    reinMeshes,
    ropes: window.__tfRopes,
  };
});
await hideEvidenceChrome(page);

async function shot(name, setCam) {
  await page.evaluate(setCam);
  await page.waitForTimeout(180);
  await page.screenshot({ path: `${out}/${name}.png` });
}

const cams = {
  side: () => {
    const p = window.__tf.state.player.position;
    window.__tf.camAt([p.x + 2.85, p.y + 1.35, p.z + 0.1], [p.x, p.y + 1.2, p.z - 0.1]);
  },
  reins: () => {
    const p = window.__tf.state.player.position;
    window.__tf.camAt([p.x + 1.25, p.y + 1.55, p.z + 0.95], [p.x + 0.15, p.y + 1.35, p.z]);
  },
  thigh: () => {
    const p = window.__tf.state.player.position;
    window.__tf.camAt([p.x + 1.55, p.y + 0.95, p.z + 1.35], [p.x, p.y + 0.95, p.z - 0.05]);
  },
  seat: () => {
    const p = window.__tf.state.player.position;
    window.__tf.camAt([p.x + 0.15, p.y + 2.55, p.z + 2.4], [p.x, p.y + 1.25, p.z - 0.05]);
  },
  front: () => {
    const p = window.__tf.state.player.position;
    window.__tf.camAt([p.x, p.y + 1.45, p.z + 2.85], [p.x, p.y + 1.25, p.z]);
  },
  rear: () => {
    const p = window.__tf.state.player.position;
    window.__tf.camAt([p.x, p.y + 1.55, p.z - 2.75], [p.x, p.y + 1.2, p.z]);
  },
};

await shot('mount-live-lift190-side', cams.side);
await shot('mount-live-lift190-reins', cams.reins);
await shot('mount-holdend-side-uiclean', cams.side);
await shot('mount-holdend-reins-uiclean', cams.reins);
await shot('mount-holdend-thigh-uiclean', cams.thigh);
await shot('mount-holdend-seat-uiclean', cams.seat);
await shot('mount-holdend-front-uiclean', cams.front);
await shot('mount-holdend-rear-uiclean', cams.rear);
await shot('mount-holdend-side-tack0', cams.side);
await shot('mount-holdend-reins-tack0', cams.reins);
await shot('mount-holdend-thigh-tack0', cams.thigh);
await shot('mount-holdend-seat-tack0', cams.seat);

await writeFile(
  `${out}/mount-hold-end-shots-receipt.json`,
  JSON.stringify({ utc: new Date().toISOString(), hold, handX: -10, pages_dispatch: false }, null, 2) + '\n',
);
await writeFile(
  `${out}/mount-holdend-multiangle-receipt.json`,
  JSON.stringify({
    utc: new Date().toISOString(),
    hold,
    MOUNT_HAND_X: -10,
    angles: ['side', 'reins', 'thigh', 'seat', 'front', 'rear'],
    tack: 0,
    pages_dispatch: false,
  }, null, 2) + '\n',
);
console.log(JSON.stringify(hold));
await browser.close();
