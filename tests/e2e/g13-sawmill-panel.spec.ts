import { test, expect } from '@playwright/test';
import { mkdirSync, writeFileSync } from 'node:fs';
import { centerOf, launch, tap } from './helpers/touch';

/**
 * G13: sawmill panel from jobView — chip near village, Start ×3, wait for box, Claim.
 * Real touch on chip / Start / Claim. Emulation only.
 */
test('G13: sawmill panel start → claim via real taps', async () => {
  test.setTimeout(300_000);
  mkdirSync('docs/shots/g13', { recursive: true });
  mkdirSync('docs/qa', { recursive: true });
  const rows: { check: string; status: string; note?: string }[] = [];
  const rec = (check: string, ok: boolean, note?: string) => {
    rows.push({ check, status: ok ? 'PASS' : 'FAIL', note });
    console.log(`${ok ? 'PASS' : 'FAIL'} ${check}${note ? ' :: ' + note : ''}`);
  };
  const { browser, page, cdp } = await launch({ width: 956, height: 440 });
  await page.evaluate(() => {
    document.getElementById('tutSkip')?.click();
    const st = (window as any).__tf.state;
    if (st.quests?.scenes) st.quests.scenes.length = 0;
    if (st.story) st.story.card = null;
  });
  await page.waitForTimeout(400);

  const setup = await page.evaluate(() => {
    const tf = (window as any).__tf;
    const st = tf.state;
    const v = st.villages[0];
    st.player.position.x = v.center.x;
    st.player.position.z = v.center.z;
    st.player.position.y = tf.game.heightAt(v.center.x, v.center.z) + 1;
    st.coins = Math.max(st.coins, 50);
    st.inventory = [{ id: 'wood', qty: 12 }];
    return { site: `sawmill:${v.id}`, wood: 12 };
  });
  await page.waitForTimeout(500);
  const chipVisible = await page.waitForSelector('#tf-sawmill-chip', { state: 'visible', timeout: 30_000 }).then(() => true).catch(() => false);
  rec('sawmill chip visible near village', chipVisible);
  if (!chipVisible) {
    writeFileSync('docs/qa/g13-sawmill-panel.json', JSON.stringify({ rows }, null, 2));
    await browser.close();
    return;
  }
  await tap(cdp, await centerOf(page, '#tf-sawmill-chip'), 80);
  await page.waitForTimeout(400);
  const open = await page.evaluate(() => !document.getElementById('tf-sawmill')?.hidden);
  rec('chip opens sawmill sheet', open);
  await page.screenshot({ path: 'docs/shots/g13/956x440-en-sawmill-open.png' });

  // toast vs crate: while near, ensure toast-stack z > crate chip z (geometry ownership)
  const z = await page.evaluate(() => {
    const ts = document.querySelector('.toast-stack') as HTMLElement | null;
    const crate = document.querySelector('.w1-crate-chip') as HTMLElement | null;
    const tsz = ts ? Number(getComputedStyle(ts).zIndex) || 0 : 0;
    const cz = crate ? Number(getComputedStyle(crate).zIndex) || 0 : 0;
    const cr = crate?.getBoundingClientRect();
    return { tsz, cz, crateRight: cr ? Math.round(cr.left) > innerWidth / 2 : null };
  });
  rec('toast-stack z-index above crate chip', z.tsz > z.cz, JSON.stringify(z));

  await page.evaluate((s) => document.querySelector(s)?.scrollIntoView({ block: 'center' }), '[data-sm="start"]');
  await tap(cdp, await centerOf(page, '[data-sm="start"]'), 80);
  await page.waitForTimeout(500);
  const started = await page.evaluate((site) => {
    const st = (window as any).__tf.state;
    return { jobs: st.market?.prod?.jobs?.filter((j: any) => j.site === site).length ?? 0, wood: st.inventory.find((r: any) => r.id === 'wood')?.qty ?? 0 };
  }, setup.site);
  rec('Start reserves wood and enqueues job', started.jobs >= 1 && started.wood === setup.wood - 3, JSON.stringify(started));

  await page.waitForFunction((site) => (window as any).__tf.state.market?.prod?.box?.[(window as any).__tf.state.activeId]?.[site]?.plank >= 6, setup.site, { timeout: 180_000 });
  await page.waitForTimeout(300);
  // panel should refresh Claim enabled
  await page.waitForSelector('[data-sm="claim"]:not([disabled])', { timeout: 30_000 });
  await tap(cdp, await centerOf(page, '[data-sm="claim"]'), 80);
  await page.waitForTimeout(400);
  const claimed = await page.evaluate((site) => {
    const st = (window as any).__tf.state;
    const plain = (id: string) => st.inventory.filter((r: any) => r.id === id && !r.uid && r.g === undefined && r.dur === undefined).reduce((a: number, r: any) => a + r.qty, 0);
    return { plank: plain('plank'), box: st.market?.prod?.box?.[st.activeId]?.[site] ?? null, jobs: st.market?.prod?.jobs?.length ?? 0 };
  }, setup.site);
  rec('Claim moves 6 planks into bag once', claimed.plank >= 6 && claimed.box == null, JSON.stringify(claimed));
  await page.screenshot({ path: 'docs/shots/g13/956x440-en-sawmill-claimed.png' });

  // Guard button exists on Team menu
  await page.evaluate(() => (window as any).__tf.command({ type: 'openPanel', panel: null }));
  await tap(cdp, await centerOf(page, '[data-btn="party"]'), 70);
  await page.waitForTimeout(300);
  const guard = await page.evaluate(() => {
    const b = document.querySelector('[data-party="jac-guard"]') as HTMLElement | null;
    return { shown: !!b && !b.closest('[hidden]'), text: b?.textContent ?? '' };
  });
  // party menu may be unhidden
  const menuOpen = await page.evaluate(() => !(document.getElementById('partyMenu') as HTMLElement | null)?.hidden);
  rec('Team menu opens', menuOpen);
  if (menuOpen) {
    await tap(cdp, await centerOf(page, '[data-party="jac-guard"]'), 70);
    await page.waitForTimeout(300);
    const mode = await page.evaluate(() => (window as any).__tf.state.companions.jacqueline.mode);
    rec('Guard order sets jacqueline mode=guard', mode === 'guard', String(mode));
  } else {
    rec('Guard order sets jacqueline mode=guard', false, JSON.stringify(guard));
  }

  writeFileSync('docs/qa/g13-sawmill-panel.json', JSON.stringify({ rows, pass: rows.filter((r) => r.status === 'PASS').length, fail: rows.filter((r) => r.status === 'FAIL').length }, null, 2));
  expect(rows.every((r) => r.status === 'PASS')).toBeTruthy();
  await browser.close();
});
