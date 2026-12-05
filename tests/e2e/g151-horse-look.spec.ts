import { test, expect } from '@playwright/test';
import { mkdirSync, writeFileSync } from 'node:fs';
import { chromium } from '@playwright/test';
import { APP, SWIFT } from './helpers/touch';

/** G151: horse no longer a barrel-on-sticks — GLB or richer procedural mesh. */
test('G151: horse mesh is GLB or multi-part trail horse', async () => {
  test.setTimeout(120_000);
  mkdirSync('docs/shots/g151', { recursive: true });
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
    const h = st.horses.find((x: { tamed: boolean }) => x.tamed) ?? st.horses[0];
    tf.command({ type: 'callHorse' });
    const p = st.player.position;
    h.x = p.x + 2.2;
    h.z = p.z + 0.5;
    h.y = tf.game.heightAt(h.x, h.z);
    h.summoned = true;
    h.mounted = false;
    st.player.mounted = false;
    // Wait for fauna sync + optional GLB load
    for (let i = 0; i < 40; i++) await new Promise((r) => setTimeout(r, 100));
    const fauna = tf.fauna ?? tf.world?.fauna;
    // Probe scene for horse roots via __tf helpers if exposed
    const scene = tf.scene;
    let horseMeshes = 0;
    let glbVisible = false;
    let proceduralParts = 0;
    if (scene) {
      scene.traverse((o: any) => {
        const n = (o.name || '').toLowerCase();
        if (n.includes('horse') && o.isMesh) horseMeshes++;
        if (n.startsWith('horse_') && o.visible) glbVisible = true;
      });
    }
    // Fallback: count via fauna view map if exposed
    const view = (tf as any).faunaView || (window as any).__tfFauna;
    return {
      horseMeshes,
      glbVisible,
      proceduralParts,
      hasHorse: !!h,
      summoned: h?.summoned !== false,
      hasFaunaHook: !!view,
    };
  });

  // Visual proof shot with horse next to camp
  await page.screenshot({ path: 'docs/shots/g151/956x440-horse.png', fullPage: false });
  rec('screenshot', true, 'docs/shots/g151/956x440-horse.png');
  rec('tamed horse present', info.hasHorse && info.summoned, JSON.stringify(info));

  // Unit-style check in-page: createHorseMesh is a multi-part trail horse (not 5 primitives)
  const meshCount = await page.evaluate(async () => {
    const mod = await import('/src/actors/fauna.ts');
    const g = mod.createHorseMesh();
    let n = 0;
    g.traverse((o: any) => {
      if (o.isMesh) n++;
    });
    return n;
  });
  rec('procedural horse multi-part', meshCount >= 24, JSON.stringify({ meshCount }));

  writeFileSync(
    'docs/qa/G151-LIVE-HUD-MATRIX.md',
    ['# G151 LIVE HUD MATRIX', '', '| check | status | note |', '|---|---|---|', ...rows.map((r) => `| ${r.check} | ${r.status} | ${r.note ?? ''} |`), ''].join('\n'),
  );
  await browser.close();
  expect(rows.every((r) => r.status === 'PASS')).toBe(true);
});
