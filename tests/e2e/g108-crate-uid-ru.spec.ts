import { test, expect, chromium } from '@playwright/test';
import { mkdirSync, writeFileSync } from 'node:fs';
import { APP, SWIFT, centerOf, tap } from './helpers/touch';

/**
 * G108: RU crate with graded uid tile — chip/sheet copy + «Отличный» on putu/takeu.
 * Emulation 956x440 RU (local offline crate, not two-client).
 */
test('G108: RU crate uid tile + Put/Take', async () => {
  test.setTimeout(300_000);
  mkdirSync('docs/shots/g108', { recursive: true });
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
  await page.waitForTimeout(1200);
  await page.evaluate(() => {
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
    st.inventory = [{ id: 'axe', qty: 1, uid: 'u-axe-g108', g: 2, dur: 55, by: 'bob' }];
    st.builds = (st.builds || []).filter((b: any) => b.uid !== 'g108crate');
    st.builds.push({
      uid: 'g108crate',
      id: 'crate',
      mat: 'wood',
      x: p.x + 1.2,
      y: p.y,
      z: p.z,
      rot: 0,
      owner: st.activeId,
      access: 'public',
      store: { slots: [] },
    });
  });
  await page.waitForTimeout(500);
  const cdp = await context.newCDPSession(page);
  rec('locale RU', (await page.evaluate(() => document.documentElement.lang)) === 'ru');

  await page.evaluate(() => {
    const tf = (window as any).__tf;
    tf.command({ type: 'openPanel', panel: null });
    if (tf.state.story) tf.state.story.card = null;
    window.dispatchEvent(new CustomEvent('tf:crate', { detail: 'g108crate' }));
  });
  await page.waitForTimeout(500);

  const open = await page.evaluate(() => {
    const root = document.querySelector('#w1-crate:not([hidden])');
    const h = root?.querySelector('h3')?.textContent ?? '';
    const bag = root?.querySelector('.w1-col.bag')?.textContent ?? '';
    const tile = root?.querySelector('[data-w1-putu]')?.textContent ?? '';
    return { open: !!root, h, bag, tile };
  });
  rec('sheet open Ящик', open.open && /Ящик/.test(open.h), open.h);
  rec('bag uid tile Отличный', /Отличный/.test(open.tile) || /Отличный/.test(open.bag), open.tile || open.bag.slice(0, 120));

  const putSel = '#w1-crate [data-w1-putu]';
  const hasPut = await page.evaluate((s) => !!document.querySelector(s), putSel);
  rec('putu tile present', hasPut);
  if (hasPut) {
    await tap(cdp, await centerOf(page, putSel), 80);
    await page.waitForTimeout(600);
  }
  const afterPut = await page.evaluate(() => {
    const st = (window as any).__tf.state;
    const bag = st.inventory.find((r: any) => r.uid === 'u-axe-g108');
    const slot = (st.builds.find((b: any) => b.uid === 'g108crate')?.store?.slots || []).find((s: any) => s.uid === 'u-axe-g108');
    const root = document.querySelector('#w1-crate:not([hidden])');
    const crateTxt = root?.querySelector('.w1-col.crate')?.textContent ?? '';
    return { gone: !bag, slot, crateTxt };
  });
  rec('Put moved uid into crate', afterPut.gone && !!afterPut.slot, JSON.stringify(afterPut.slot));
  rec('crate tile Отличный', /Отличный/.test(afterPut.crateTxt), afterPut.crateTxt.slice(0, 160));
  await page.screenshot({ path: 'docs/shots/g108/956x440-ru-crate-uid-put.png' });

  const takeSel = '#w1-crate [data-w1-takeu]';
  const hasTake = await page.evaluate((s) => !!document.querySelector(s), takeSel);
  rec('takeu tile present', hasTake);
  if (hasTake) {
    await tap(cdp, await centerOf(page, takeSel), 80);
    await page.waitForTimeout(600);
  }
  const afterTake = await page.evaluate(() => {
    const st = (window as any).__tf.state;
    const axe = st.inventory.find((r: any) => r.uid === 'u-axe-g108');
    const left = (st.builds.find((b: any) => b.uid === 'g108crate')?.store?.slots || []).filter((s: any) => s.uid === 'u-axe-g108').length;
    return { axe, left };
  });
  rec('Take restored uid bag', !!afterTake.axe && afterTake.left === 0 && afterTake.axe.g === 2 && afterTake.axe.dur === 55 && afterTake.axe.by === 'bob', JSON.stringify(afterTake));
  await page.screenshot({ path: 'docs/shots/g108/956x440-ru-crate-uid-take.png' });

  writeFileSync('docs/qa/g108-crate-uid-ru.json', JSON.stringify({ rows, afterPut, afterTake }, null, 2));
  await browser.close();
  const failed = rows.filter((r) => r.status === 'FAIL');
  expect(failed, failed.map((f) => f.check).join(', ')).toHaveLength(0);
});
