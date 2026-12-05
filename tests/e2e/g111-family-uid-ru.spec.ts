import { test, expect, chromium } from '@playwright/test';
import { mkdirSync, writeFileSync } from 'node:fs';
import { APP, SWIFT, centerOf, tap } from './helpers/touch';

/**
 * G111: RU family store uid — «Положить»/«Взять» + Отличный on graded axe.
 * Emulation 956x440 RU (local familyMode).
 */
test('G111: RU family store uid Put/Take', async () => {
  test.setTimeout(300_000);
  mkdirSync('docs/shots/g111', { recursive: true });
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
    st.familyMode = true;
    st.parental.profile = 'adult';
    if (!st.players[st.activeId]) {
      st.players[st.activeId] = { id: st.activeId, profile: 'adult', char: 'hero', online: true, host: true };
    } else {
      st.players[st.activeId].profile = 'adult';
    }
    st.inventory = [{ id: 'axe', qty: 1, uid: 'u-axe-g111', g: 2, dur: 48, by: 'bob' }];
    st.market.family = { coins: 0, items: {}, uniq: [] };
  });
  await page.waitForTimeout(500);
  const cdp = await context.newCDPSession(page);
  rec('locale RU', (await page.evaluate(() => document.documentElement.lang)) === 'ru');

  const chip = await page
    .waitForSelector('#tf-family-chip', { state: 'visible', timeout: 30_000 })
    .then(() => true)
    .catch(() => false);
  rec('family chip', chip);
  if (!chip) {
    writeFileSync('docs/qa/g111-family-uid-ru.json', JSON.stringify({ rows }, null, 2));
    await browser.close();
    expect(false).toBeTruthy();
    return;
  }
  await tap(cdp, await centerOf(page, '#tf-family-chip'), 80);
  await page.waitForTimeout(500);

  const open = await page.evaluate(() => {
    const root = document.querySelector('#tf-family:not([hidden])');
    const h = root?.querySelector('.tf-family-head h3')?.textContent ?? '';
    const bag = root?.innerText ?? '';
    const put = root?.querySelector('[data-fm="putu"]')?.textContent ?? '';
    return { open: !!root, h, bag, put };
  });
  rec('Семейный склад', open.open && /Семейный склад/.test(open.h), open.h);
  rec('bag Отличный', /Отличный/.test(open.bag), open.bag.slice(0, 200));
  rec('Положить uid', /Положить/.test(open.put), open.put);

  await page.evaluate(() => document.querySelector('[data-fm="putu"]')?.scrollIntoView({ block: 'center' }));
  await tap(cdp, await centerOf(page, '[data-fm="putu"]'), 80);
  await page.waitForTimeout(500);
  const afterPut = await page.evaluate(() => {
    const st = (window as any).__tf.state;
    const bag = st.inventory.find((r: any) => r.uid === 'u-axe-g111');
    const u = (st.market.family.uniq || []).find((r: any) => r.uid === 'u-axe-g111');
    const take = document.querySelector('[data-fm="takeu"]')?.textContent ?? '';
    const storeTxt = document.querySelector('#tf-family')?.innerText ?? '';
    return { gone: !bag, u, take, storeTxt };
  });
  rec('Put into family uniq', afterPut.gone && !!afterPut.u && afterPut.u.g === 2 && afterPut.u.dur === 48, JSON.stringify(afterPut.u));
  rec('store Отличный', /Отличный/.test(afterPut.storeTxt), afterPut.storeTxt.slice(0, 200));
  rec('no false Склад пуст', !/Склад пуст/.test(afterPut.storeTxt), afterPut.storeTxt.slice(0, 200));
  rec('Взять uid', /Взять/.test(afterPut.take), afterPut.take);
  await page.screenshot({ path: 'docs/shots/g111/956x440-ru-family-uid-put.png' });

  await page.evaluate(() => document.querySelector('[data-fm="takeu"]')?.scrollIntoView({ block: 'center' }));
  await tap(cdp, await centerOf(page, '[data-fm="takeu"]'), 80);
  await page.waitForTimeout(500);
  const afterTake = await page.evaluate(() => {
    const st = (window as any).__tf.state;
    const axe = st.inventory.find((r: any) => r.uid === 'u-axe-g111');
    const left = (st.market.family.uniq || []).filter((r: any) => r.uid === 'u-axe-g111').length;
    return { axe, left };
  });
  rec('Take restores uid', !!afterTake.axe && afterTake.left === 0 && afterTake.axe.g === 2 && afterTake.axe.dur === 48 && afterTake.axe.by === 'bob', JSON.stringify(afterTake));
  await page.screenshot({ path: 'docs/shots/g111/956x440-ru-family-uid-take.png' });

  writeFileSync('docs/qa/g111-family-uid-ru.json', JSON.stringify({ rows, afterPut, afterTake }, null, 2));
  await browser.close();
  const failed = rows.filter((r) => r.status === 'FAIL');
  expect(failed, failed.map((f) => f.check).join(', ')).toHaveLength(0);
});
