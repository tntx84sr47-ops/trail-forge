import { test, expect, chromium } from '@playwright/test';
import { mkdirSync, writeFileSync } from 'node:fs';
import { APP, SWIFT, centerOf, tap } from './helpers/touch';

/**
 * G62: RU family store — «Семья» chip, «Семейный склад», Put/Take wood.
 * Emulation 956x440 RU.
 */
test('G62: RU family store chip and put/take', async () => {
  test.setTimeout(300_000);
  mkdirSync('docs/shots/g62', { recursive: true });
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
    const st = (window as any).__tf.state;
    st.familyMode = true;
    st.parental.profile = 'adult';
    if (!st.players[st.activeId]) {
      st.players[st.activeId] = { id: st.activeId, profile: 'adult', char: 'hero', online: true, host: true };
    } else {
      st.players[st.activeId].profile = 'adult';
    }
    st.coins = 40;
    st.inventory = [{ id: 'wood', qty: 20 }];
    st.market.family = { coins: 10, items: {}, uniq: [] };
  });
  await page.waitForTimeout(500);

  const chip = await page
    .waitForSelector('#tf-family-chip', { state: 'visible', timeout: 30_000 })
    .then(() => true)
    .catch(() => false);
  rec('family chip visible', chip);
  if (!chip) {
    writeFileSync('docs/qa/g62-family-ru.json', JSON.stringify({ rows }, null, 2));
    await browser.close();
    expect(false).toBeTruthy();
    return;
  }
  const chipText = await page.evaluate(() => document.getElementById('tf-family-chip')?.textContent ?? '');
  rec('chip Семья', /Семья/.test(chipText), chipText);

  await tap(cdp, await centerOf(page, '#tf-family-chip'), 80);
  await page.waitForTimeout(400);
  const head = await page.evaluate(() => {
    const h = document.querySelector('#tf-family .tf-family-head h3')?.textContent ?? '';
    const hint = document.querySelector('#tf-family .tf-family-head span')?.textContent ?? '';
    const put = document.querySelector('[data-fm="put"][data-what="wood"]')?.textContent ?? '';
    return { h, hint, put, open: !document.getElementById('tf-family')?.hidden };
  });
  rec('sheet Семейный склад', head.open && /Семейный склад/.test(head.h), head.h);
  rec('hint можно брать', /можно брать/.test(head.hint), head.hint);
  rec('Put Положить', /Положить/.test(head.put), head.put);
  await page.screenshot({ path: 'docs/shots/g62/956x440-ru-family-open.png' });

  await tap(cdp, await centerOf(page, '[data-fm="qty"][data-n="5"]'), 50);
  await page.waitForTimeout(120);
  await page.evaluate((s) => document.querySelector(s)?.scrollIntoView({ block: 'center' }), '[data-fm="put"][data-what="wood"]');
  await tap(cdp, await centerOf(page, '[data-fm="put"][data-what="wood"]'), 80);
  await page.waitForTimeout(400);
  const afterPut = await page.evaluate(() => {
    const st = (window as any).__tf.state;
    const wood = st.inventory.filter((r: any) => r.id === 'wood' && !r.uid).reduce((a: number, r: any) => a + r.qty, 0);
    return { wood, store: st.market.family.items.wood ?? 0 };
  });
  rec('Put moves wood', afterPut.wood === 15 && afterPut.store === 5, JSON.stringify(afterPut));

  await page.evaluate((s) => document.querySelector(s)?.scrollIntoView({ block: 'center' }), '[data-fm="take"][data-what="wood"]');
  const takeLabel = await page.evaluate(() => document.querySelector('[data-fm="take"][data-what="wood"]')?.textContent ?? '');
  rec('Take Взять', /Взять/.test(takeLabel), takeLabel);
  await tap(cdp, await centerOf(page, '[data-fm="take"][data-what="wood"]'), 80);
  await page.waitForTimeout(400);
  const afterTake = await page.evaluate(() => {
    const st = (window as any).__tf.state;
    const wood = st.inventory.filter((r: any) => r.id === 'wood' && !r.uid).reduce((a: number, r: any) => a + r.qty, 0);
    return { wood, store: st.market.family.items.wood ?? 0 };
  });
  rec('Take returns wood', afterTake.wood === 20 && afterTake.store === 0, JSON.stringify(afterTake));
  await page.screenshot({ path: 'docs/shots/g62/956x440-ru-family-after.png' });

  writeFileSync(
    'docs/qa/g62-family-ru.json',
    JSON.stringify({ rows, pass: rows.filter((r) => r.status === 'PASS').length, fail: rows.filter((r) => r.status === 'FAIL').length }, null, 2),
  );
  expect(rows.every((r) => r.status === 'PASS')).toBeTruthy();
  await browser.close();
});
