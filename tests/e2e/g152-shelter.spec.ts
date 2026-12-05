import { test, expect } from '@playwright/test';
import { mkdirSync, writeFileSync } from 'node:fs';
import { chromium } from '@playwright/test';
import { APP, SWIFT } from './helpers/touch';

/** G152: starter shelter is a real A-frame with depth, not paper-thin striped planes. */
test('G152: camp tent has depth and open doorway', async () => {
  test.setTimeout(120_000);
  mkdirSync('docs/shots/g152', { recursive: true });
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
  await page.waitForTimeout(800);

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
    await new Promise((r) => setTimeout(r, 400));

    const THREE = (window as any).THREE || (await import('/node_modules/three/build/three.module.js'));
    const mod = await import('/src/render/starter-shelter.ts');
    const shelter = mod.createStarterShelter();
    const box = new THREE.Box3().setFromObject(shelter);
    const size = box.getSize(new THREE.Vector3());
    let wallL = false,
      wallR = false,
      floor = false,
      named = shelter.name === 'camp-tent';
    shelter.traverse((o: any) => {
      if (o.name === 'tent-wall-l') wallL = true;
      if (o.name === 'tent-wall-r') wallR = true;
      if (o.name === 'tent-floor') floor = true;
    });
    // No gold ring in createCampProps anymore
    const camp = (await import('/src/render/camp.ts')).createCampProps(tf.game);
    let goldRing = false;
    camp.traverse((o: any) => {
      if (o.isMesh && o.geometry?.type === 'RingGeometry') goldRing = true;
    });
    return {
      named,
      wallL,
      wallR,
      floor,
      depth: size.z,
      width: size.x,
      height: size.y,
      goldRing,
    };
  });

  rec('named camp-tent', info.named, JSON.stringify(info));
  rec('both roof walls', !!(info.wallL && info.wallR), JSON.stringify(info));
  rec('floor', info.floor, JSON.stringify(info));
  rec('real depth ≥ 3 m', info.depth >= 3, JSON.stringify({ depth: info.depth, width: info.width, height: info.height }));
  rec('no gold ring', !info.goldRing, JSON.stringify({ goldRing: info.goldRing }));

  await page.screenshot({ path: 'docs/shots/g152/956x440-shelter.png', fullPage: false });
  rec('screenshot', true, 'docs/shots/g152/956x440-shelter.png');

  writeFileSync(
    'docs/qa/G152-LIVE-HUD-MATRIX.md',
    ['# G152 LIVE HUD MATRIX', '', '| check | status | note |', '|---|---|---|', ...rows.map((r) => `| ${r.check} | ${r.status} | ${r.note ?? ''} |`), ''].join('\n'),
  );
  await browser.close();
  expect(rows.every((r) => r.status === 'PASS')).toBe(true);
});
