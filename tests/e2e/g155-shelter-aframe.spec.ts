import { test, expect } from '@playwright/test';
import { mkdirSync, writeFileSync } from 'node:fs';
import { chromium } from '@playwright/test';
import { APP, SWIFT } from './helpers/touch';

/** G155: starter tent is a real Λ A-frame, not an inverted V / butterfly. */
test('G155: camp tent roof meets at the ridge', async () => {
  test.setTimeout(120_000);
  mkdirSync('docs/shots/g155', { recursive: true });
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

  const info = await page.evaluate(async () => {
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
    await new Promise((r) => setTimeout(r, 300));

    const THREE = await import('/node_modules/three/build/three.module.js');
    const { createStarterShelter } = await import('/src/render/starter-shelter.ts');
    const shelter = createStarterShelter();
    shelter.updateMatrixWorld(true);

    let wallL: any = null;
    let wallR: any = null;
    shelter.traverse((o: any) => {
      if (o.name === 'tent-wall-l') wallL = o;
      if (o.name === 'tent-wall-r') wallR = o;
    });

    const sampleY = (mesh: any, localX: number, localZ: number) => {
      // Ray from above along -Y against the panel in local space
      const origin = new THREE.Vector3(localX, 8, localZ);
      const dir = new THREE.Vector3(0, -1, 0);
      const ray = new THREE.Raycaster(origin, dir, 0, 20);
      const hits = ray.intersectObject(mesh, false);
      return hits[0]?.point.y ?? null;
    };

    const ridgeL = sampleY(wallL, 0.05, 0);
    const ridgeR = sampleY(wallR, -0.05, 0);
    const eaveL = sampleY(wallL, -1.35, 0);
    const eaveR = sampleY(wallR, 1.35, 0);

    const boxL = new THREE.Box3().setFromObject(wallL);
    const boxR = new THREE.Box3().setFromObject(wallR);
    const floorY = 0.03;
    const lowL = boxL.min.y;
    const lowR = boxR.min.y;
    const highL = boxL.max.y;
    const highR = boxR.max.y;

    // A-frame: near centerline the cloth is high; near eaves it is low.
    const ridgeY = Math.max(ridgeL ?? 0, ridgeR ?? 0);
    const eaveY = Math.min(eaveL ?? 99, eaveR ?? 99);
    const isAframe = ridgeY > eaveY + 0.6 && ridgeY > 1.4;
    // Panels reach near the floor (not floating 0.3 m up)
    const grounded = lowL < 0.2 && lowR < 0.2;
    // Ridge is the high point (not outer tops of an inverted V)
    const ridgeIsPeak = highL < ridgeY + 0.35 && highR < ridgeY + 0.35;

    // Frame camp for a front screenshot
    const camp = st.camp;
    st.player.position.x = camp.x;
    st.player.position.z = camp.z + 6.5;
    st.player.position.y = tf.game.heightAt(camp.x, camp.z + 6.5) + 1.2;
    st.player.yaw = Math.PI; // look toward -Z at tent
    st.walkTarget = null;
    if (tf.camera) {
      tf.camera.position.set(camp.x, st.player.position.y + 1.2, camp.z + 7.2);
      tf.camera.lookAt(camp.x, camp.y + 1.2, camp.z);
    }
    await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));

    return {
      ridgeL,
      ridgeR,
      eaveL,
      eaveR,
      ridgeY,
      eaveY,
      lowL,
      lowR,
      highL,
      highR,
      isAframe,
      grounded,
      ridgeIsPeak,
    };
  });

  await page.screenshot({ path: 'docs/shots/g155/aframe-front-956x440.png' });

  // Side angle via evaluate camera nudge
  await page.evaluate(async () => {
    const tf = (window as any).__tf;
    const camp = tf.state.camp;
    tf.state.player.position.x = camp.x + 5.5;
    tf.state.player.position.z = camp.z + 3.5;
    tf.state.player.position.y = tf.game.heightAt(camp.x + 5.5, camp.z + 3.5) + 1.2;
    tf.state.player.yaw = -2.2;
    if (tf.camera) {
      tf.camera.position.set(camp.x + 6.2, tf.state.player.position.y + 1.4, camp.z + 4.2);
      tf.camera.lookAt(camp.x, camp.y + 1.1, camp.z);
    }
    await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
  });
  await page.screenshot({ path: 'docs/shots/g155/aframe-side-956x440.png' });

  rec('ridge_above_eaves', info.isAframe, JSON.stringify({ ridgeY: info.ridgeY, eaveY: info.eaveY, ridgeL: info.ridgeL, eaveL: info.eaveL }));
  rec('panels_near_ground', info.grounded, JSON.stringify({ lowL: info.lowL, lowR: info.lowR }));
  rec('ridge_is_peak', info.ridgeIsPeak, JSON.stringify({ highL: info.highL, highR: info.highR, ridgeY: info.ridgeY }));

  const fail = rows.filter((r) => r.status === 'FAIL');
  writeFileSync(
    'docs/qa/g155-shelter-aframe.md',
    ['# G155 shelter A-frame', '', ...rows.map((r) => `- ${r.status} ${r.check}${r.note ? ` — ${r.note}` : ''}`), ''].join('\n'),
  );
  await browser.close();
  expect(fail, fail.map((f) => f.check).join(', ')).toEqual([]);
});
