import { test, expect } from '@playwright/test';
import { mkdirSync, writeFileSync } from 'node:fs';
import { launch, tap, centerOf, touch } from './helpers/touch';

/**
 * G124: with the bag open, look-pad / stick / Fire must not steer or shoot (G26 leftover).
 * Fire orb stays hidden; pointer-events none on combat/look/stick under #hud.panel-open.
 */
test('G124: no move / no shot while bag is open @956x440', async () => {
  test.setTimeout(240_000);
  mkdirSync('docs/shots/g124', { recursive: true });
  mkdirSync('docs/qa', { recursive: true });
  const rows: { check: string; status: string; note?: string }[] = [];
  const rec = (check: string, ok: boolean, note?: string) => {
    rows.push({ check, status: ok ? 'PASS' : 'FAIL', note });
    console.log(`${ok ? 'PASS' : 'FAIL'} ${check}${note ? ' :: ' + note : ''}`);
  };

  const { browser, page, cdp } = await launch({ width: 956, height: 440 });
  await page.evaluate(() => {
    document.getElementById('tutSkip')?.click();
    const tf = (window as any).__tf;
    const st = tf.state;
    if (st.quests?.scenes) st.quests.scenes.length = 0;
    if (st.story) st.story.card = null;
    st.familyMode = false;
    st.hotbar = ['sling', null, null, null, null];
    st.hotbarIndex = 0;
    tf.command({ type: 'openPanel', panel: null });
  });
  await page.waitForTimeout(600);

  // Show Fire
  await page.evaluate(() => (window as any).__tf.command({ type: 'aim', on: true }));
  await page.waitForTimeout(200);
  await page.evaluate(() => (window as any).__tf.command({ type: 'aim', on: false }));

  await tap(cdp, await centerOf(page, '[data-act="bag"]'), 70);
  await page.waitForTimeout(500);
  const open = await page.evaluate(() => ({
    panel: (window as any).__tf.state.panel,
    panelOpen: document.getElementById('hud')?.classList.contains('panel-open'),
  }));
  rec('bag open', open.panel === 'inventory' && !!open.panelOpen, JSON.stringify(open));

  const pe = await page.evaluate(() => {
    const stick = document.querySelector('.stick') as HTMLElement | null;
    const look = document.querySelector('.look-pad') as HTMLElement | null;
    const combat = document.querySelector('.combat') as HTMLElement | null;
    const fire = document.querySelector('[data-btn="fire"]') as HTMLElement | null;
    const cs = (el: HTMLElement | null) => (el ? getComputedStyle(el).pointerEvents : 'missing');
    return {
      stick: cs(stick),
      look: cs(look),
      combat: cs(combat),
      fireVis: fire ? getComputedStyle(fire).visibility : 'missing',
    };
  });
  rec('stick pointer-events none', pe.stick === 'none', JSON.stringify(pe));
  rec('look-pad pointer-events none', pe.look === 'none', JSON.stringify(pe));
  rec('combat pointer-events none', pe.combat === 'none', JSON.stringify(pe));
  rec('Fire hidden', pe.fireVis === 'hidden', JSON.stringify(pe));

  const before = await page.evaluate(() => {
    const st = (window as any).__tf.state;
    return { x: st.player.position.x, z: st.player.position.z, shots: st.projectiles?.length ?? 0 };
  });
  // Try to shove the stick and tap where Fire was
  const stick = await centerOf(page, '.stick').catch(() => ({ x: 80, y: 360 }));
  const firePt = await centerOf(page, '[data-btn="fire"]').catch(() => ({ x: 880, y: 280 }));
  await touch(cdp, 'touchStart', [{ ...stick, id: 3 }]);
  for (let i = 1; i <= 8; i++) {
    await touch(cdp, 'touchMove', [{ x: stick.x + i * 8, y: stick.y, id: 3 }]);
    await page.waitForTimeout(40);
  }
  await touch(cdp, 'touchEnd', []);
  await touch(cdp, 'touchStart', [{ ...firePt, id: 2 }]);
  await page.waitForTimeout(80);
  await touch(cdp, 'touchEnd', []);
  await page.waitForTimeout(600);

  const after = await page.evaluate(() => {
    const st = (window as any).__tf.state;
    return { x: st.player.position.x, z: st.player.position.z, shots: st.projectiles?.length ?? 0 };
  });
  const moved = Math.hypot(after.x - before.x, after.z - before.z);
  rec('no movement behind bag', moved < 0.3, `moved ${moved.toFixed(2)}`);
  rec('no new shots behind bag', after.shots <= before.shots, `shots ${before.shots} -> ${after.shots}`);

  await page.screenshot({ path: 'docs/shots/g124/956x440-panel-open-no-steer.png' });
  writeFileSync('docs/qa/g124-panel-open-no-steer.json', JSON.stringify({ rows, pe, before, after, moved }, null, 2));
  await browser.close();
  const failed = rows.filter((r) => r.status === 'FAIL');
  expect(failed, failed.map((f) => f.check).join(', ')).toHaveLength(0);
});
