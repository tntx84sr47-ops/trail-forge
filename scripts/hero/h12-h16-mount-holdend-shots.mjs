/** H16: mount hold-end seated side + rein shots (LoopOnce clamp @ duration). */
import { chromium } from '@playwright/test';
import { writeFile } from 'node:fs/promises';

const out = 'docs/hero/qa/h12-h16-frames';
const browser = await chromium.launch({
  headless: true,
  args: ['--use-gl=angle', '--use-angle=swiftshader-webgl', '--ignore-gpu-blocklist'],
});
const page = await (await browser.newContext({ viewport: { width: 956, height: 440 } })).newPage();
await page.goto('http://127.0.0.1:4851/?jac=0&herov2=hero-g1-father-a-starter', { waitUntil: 'domcontentloaded' });
await page.waitForFunction(() => !!window.__tf?.goCamp, null, { timeout: 90000 });
await page.evaluate(() => {
  document.getElementById('tutSkip')?.click();
  window.__tf.command({ type: 'setQuality', q: 'low' });
  window.__tf.goCamp();
  document.getElementById('hud')?.classList.add('tf-cutscene');
});
await page.waitForFunction(() => window.__tfHeroV2?.active === 1 && window.__tfHeroV2?.h12Ready === 4, null, { timeout: 90000 });
for (let i = 0; i < 10; i++) {
  await page.evaluate(() => {
    for (const b of document.querySelectorAll('button')) if (/skip/i.test(b.textContent || '')) b.click();
    window.__tf.state.dialog = null;
    window.__tf.state.panel = null;
  });
  await page.waitForTimeout(40);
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
  // Hide chrome that covers rein contact in evidence frames
  document.getElementById('hud')?.classList.add('tf-cutscene');
  for (const el of document.querySelectorAll('.toast, #errorToast, [class*="dialog"], #dlg, .dlg, #dialog, .pn-dialog, [data-dlg]')) {
    if (el instanceof HTMLElement) { el.hidden = true; el.style.display = 'none'; }
  }
  // Story/dialogue chrome often lives outside those selectors
  for (const el of document.querySelectorAll('#hud > *')) {
    const id = el.id || '';
    const cls = el.className || '';
    if (/dlg|dialog|toast|quest|craft|cook|sign/i.test(id + ' ' + cls)) {
      if (el instanceof HTMLElement) { el.hidden = true; el.style.display = 'none'; }
    }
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
await page.evaluate(() => {
  const p = window.__tf.state.player.position;
  window.__tf.camAt([p.x + 2.85, p.y + 1.35, p.z + 0.1], [p.x, p.y + 1.2, p.z - 0.1]);
});
await page.waitForTimeout(200);
await page.screenshot({ path: `${out}/mount-live-lift190-side.png` });
await page.evaluate(() => {
  const p = window.__tf.state.player.position;
  window.__tf.camAt([p.x + 1.25, p.y + 1.55, p.z + 0.95], [p.x + 0.15, p.y + 1.35, p.z]);
});
await page.waitForTimeout(200);
await page.screenshot({ path: `${out}/mount-live-lift190-reins.png` });
await writeFile(
  `${out}/mount-hold-end-shots-receipt.json`,
  JSON.stringify({ utc: new Date().toISOString(), hold, pages_dispatch: false }, null, 2) + '\n',
);
console.log(JSON.stringify(hold));
await browser.close();
