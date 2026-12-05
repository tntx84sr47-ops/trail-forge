import { test, expect } from '@playwright/test';
import { mkdirSync, writeFileSync } from 'node:fs';
import { chromium } from '@playwright/test';
import { APP, SWIFT } from './helpers/touch';

/** G147: cannot mount from across the map; Call then Ride; dismount stays off. */
test('G147: mount near only; call mid-range; dismount does not remount', async () => {
  test.setTimeout(150_000);
  mkdirSync('docs/shots/g147', { recursive: true });
  mkdirSync('docs/qa', { recursive: true });
  const rows: { check: string; status: string; note?: string }[] = [];
  const rec = (check: string, ok: boolean, note?: string) => {
    rows.push({ check, status: ok ? 'PASS' : 'FAIL', note });
    console.log(`${ok ? 'PASS' : 'FAIL'} ${check}${note ? ' :: ' + note : ''}`);
  };

  const browser = await chromium.launch({ headless: true, args: SWIFT });
  const context = await browser.newContext({ viewport: { width: 956, height: 440 }, hasTouch: true, isMobile: true });
  await context.addInitScript(() => {
    try {
      localStorage.setItem('tf.locale', 'ru');
    } catch {
      /* ignore */
    }
  });
  const page = await context.newPage();
  await page.goto(APP + '?gpu=1', { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => !!(window as any).__tf?.goCamp, null, { timeout: 90_000 });
  await page.waitForTimeout(600);

  const far = await page.evaluate(() => {
    const gate = document.getElementById('rotateGate');
    if (gate) (gate as HTMLElement).hidden = true;
    document.getElementById('hud')?.classList.remove('portrait-blocked');
    const tf = (window as any).__tf;
    tf.command({ type: 'setQuality', q: 'low' });
    tf.goCamp();
    document.getElementById('tutSkip')?.click();
    const st = tf.state;
    if (st.quests?.scenes) st.quests.scenes.length = 0;
    if (st.story) st.story.card = null;
    const p = st.player.position;
    let h = st.horses.find((x: { tamed: boolean }) => x.tamed) ?? st.horses[0];
    if (!h) {
      st.horses.push({ id: 'g147', x: p.x, y: p.y, z: p.z, yaw: 0, mounted: false, tamed: true });
      h = st.horses[st.horses.length - 1];
    }
    h.tamed = true;
    h.mounted = false;
    h.x = p.x + 80;
    h.z = p.z;
    h.y = tf.game.heightAt(h.x, h.z);
    st.player.mounted = false;
    const before = { x: h.x, z: h.z };
    tf.command({ type: 'mount' });
    return {
      mounted: !!st.player.mounted,
      moved: h.x !== before.x || h.z !== before.z,
      hx: h.x,
    };
  });
  rec('far mount refused', !far.mounted && !far.moved, JSON.stringify(far));

  const callUi = await page.evaluate(async () => {
    const tf = (window as any).__tf;
    const st = tf.state;
    // wait a frame for mount-prompt update
    await new Promise((r) => requestAnimationFrame(() => r(null)));
    await new Promise((r) => setTimeout(r, 100));
    const btn = document.getElementById('tf-mount') as HTMLButtonElement | null;
    const label = btn?.innerText ?? '';
    const shown = !!btn && !btn.hidden;
    const isCall = shown && /Позвать|Call/i.test(label);
    if (shown && isCall) {
      btn!.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, pointerId: 1, pointerType: 'touch' }));
      btn!.dispatchEvent(new PointerEvent('pointerup', { bubbles: true, pointerId: 1, pointerType: 'touch' }));
      btn!.dispatchEvent(new MouseEvent('click', { bubbles: true }));
    }
    const h = st.horses.find((x: { tamed: boolean }) => x.tamed)!;
    const p = st.player.position;
    const d = Math.hypot(h.x - p.x, h.z - p.z);
    return { shown, isCall, label, d, mounted: !!st.player.mounted };
  });
  rec('mid-range Call button', callUi.shown && callUi.isCall, JSON.stringify(callUi));
  rec('Call brings horse near', callUi.d < 4 && !callUi.mounted, JSON.stringify(callUi));

  const ride = await page.evaluate(async () => {
    const tf = (window as any).__tf;
    const st = tf.state;
    const p = st.player.position;
    const h = st.horses.find((x: { tamed: boolean }) => x.tamed)!;
    h.x = p.x + 2;
    h.z = p.z + 1;
    h.y = tf.game.heightAt(h.x, h.z);
    h.mounted = false;
    st.player.mounted = false;
    await new Promise((r) => setTimeout(r, 200));
    const btn = document.getElementById('tf-mount') as HTMLButtonElement | null;
    if (!btn || btn.hidden) return { show: false };
    btn.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, pointerId: 1, pointerType: 'touch' }));
    btn.dispatchEvent(new PointerEvent('pointerup', { bubbles: true, pointerId: 1, pointerType: 'touch' }));
    btn.dispatchEvent(new MouseEvent('click', { bubbles: true })); // must be ignored
    const afterMount = !!st.player.mounted;
    const label1 = btn.textContent ?? '';
    await new Promise((r) => setTimeout(r, 50));
    btn.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, pointerId: 2, pointerType: 'touch' }));
    btn.dispatchEvent(new PointerEvent('pointerup', { bubbles: true, pointerId: 2, pointerType: 'touch' }));
    btn.dispatchEvent(new MouseEvent('click', { bubbles: true }));
    await new Promise((r) => setTimeout(r, 50));
    return {
      show: true,
      afterMount,
      afterDismount: !st.player.mounted,
      horseMounted: !!h.mounted,
      label1,
      label2: btn.textContent ?? '',
    };
  });
  rec('near: Ride button', !!ride.show, JSON.stringify(ride));
  rec('near: mounts', !!ride.afterMount, JSON.stringify(ride));
  rec('dismount stays off', !!ride.afterDismount && !ride.horseMounted, JSON.stringify(ride));

  await page.screenshot({ path: 'docs/shots/g147/956x440-ru.png', fullPage: false });
  rec('screenshot', true, 'docs/shots/g147/956x440-ru.png');

  writeFileSync(
    'docs/qa/G147-LIVE-HUD-MATRIX.md',
    ['# G147 LIVE HUD MATRIX', '', '| check | status | note |', '|---|---|---|', ...rows.map((r) => `| ${r.check} | ${r.status} | ${r.note ?? ''} |`), ''].join('\n'),
  );
  await browser.close();
  expect(rows.every((r) => r.status === 'PASS')).toBe(true);
});
