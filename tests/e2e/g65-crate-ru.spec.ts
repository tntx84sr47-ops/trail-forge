import { test, expect, chromium } from '@playwright/test';
import { mkdirSync, writeFileSync } from 'node:fs';
import { APP, SWIFT, centerOf, tap } from './helpers/touch';

/**
 * G65: RU crate — «Открыть ящик» / «Ящик» / «В ящике» / «Сумка».
 * Emulation 956x440 RU.
 */
test('G65: RU crate chip and sheet copy', async () => {
  test.setTimeout(300_000);
  mkdirSync('docs/shots/g65', { recursive: true });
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
  });
  const cdp = await context.newCDPSession(page);
  await page.waitForTimeout(400);
  rec('locale RU', (await page.evaluate(() => document.documentElement.lang)) === 'ru');

  await page.evaluate(() => {
    const tf = (window as any).__tf;
    const st = tf.state;
    const p = st.player.position;
    st.inventory = [{ id: 'wood', qty: 12 }];
    st.builds = (st.builds || []).filter((b: any) => b.uid !== 'g65crate');
    st.builds.push({
      uid: 'g65crate',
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

  const chip = await page
    .waitForSelector('#w1-crate-chip:not([hidden])', { state: 'visible', timeout: 15_000 })
    .then(() => true)
    .catch(() => false);
  rec('crate chip visible', chip);
  if (!chip) {
    writeFileSync('docs/qa/g65-crate-ru.json', JSON.stringify({ rows }, null, 2));
    await browser.close();
    expect(false).toBeTruthy();
    return;
  }
  const chipText = await page.evaluate(() => document.getElementById('w1-crate-chip')?.textContent ?? '');
  rec('chip Открыть ящик', /Открыть ящик/.test(chipText), chipText);

  await tap(cdp, await centerOf(page, '#w1-crate-chip'), 80);
  await page.waitForTimeout(400);
  const sheet = await page.evaluate(() => {
    const root = document.querySelector('.w1-crate:not([hidden])');
    const h = root?.querySelector('h3')?.textContent ?? '';
    const owner = root?.querySelector('.w1-owner')?.textContent ?? '';
    const crateCol = root?.querySelector('.w1-col.crate h4')?.textContent ?? '';
    const bagCol = root?.querySelector('.w1-col.bag h4')?.textContent ?? '';
    const hint = root?.querySelector('.w1-qty em, [class*="w1"] em')?.textContent ?? '';
    return { open: !!root, h, owner, crateCol, bagCol, hint };
  });
  rec('sheet Ящик', sheet.open && /Ящик/.test(sheet.h), sheet.h);
  rec('Владелец', /Владелец/.test(sheet.owner), sheet.owner);
  rec('В ящике', /В ящике/.test(sheet.crateCol), sheet.crateCol);
  rec('Сумка', /Сумка/.test(sheet.bagCol), sheet.bagCol);
  await page.screenshot({ path: 'docs/shots/g65/956x440-ru-crate-open.png' });

  // Put wood into crate via real tap
  const putBtn = await page.$('.w1-crate [data-w1-put]');
  if (putBtn) {
    await tap(cdp, await centerOf(page, '.w1-crate [data-w1-put]'), 70);
    await page.waitForTimeout(400);
    const moved = await page.evaluate(() => {
      const st = (window as any).__tf.state;
      const bag = st.inventory.find((s: any) => s.id === 'wood')?.qty ?? 0;
      const crate = st.builds.find((b: any) => b.uid === 'g65crate')?.store?.slots?.find((s: any) => s.id === 'wood')?.qty ?? 0;
      return { bag, crate };
    });
    rec('Put moves wood', moved.crate > 0 && moved.bag < 12, JSON.stringify(moved));
  } else {
    rec('Put moves wood', false, 'no put tile');
  }
  await page.screenshot({ path: 'docs/shots/g65/956x440-ru-crate-after.png' });

  writeFileSync(
    'docs/qa/g65-crate-ru.json',
    JSON.stringify({ rows, pass: rows.filter((r) => r.status === 'PASS').length, fail: rows.filter((r) => r.status === 'FAIL').length }, null, 2),
  );
  expect(rows.every((r) => r.status === 'PASS')).toBeTruthy();
  await browser.close();
});
