import { test, expect, chromium } from '@playwright/test';
import { mkdirSync, writeFileSync } from 'node:fs';
import { APP, SWIFT, centerOf, tap } from './helpers/touch';

/**
 * G107: RU repair overlay — «Починка» / полевой режим / Цена / Починить / grade chip.
 * Bag → graded axe → Repair. Emulation 956x440 RU.
 */
test('G107: RU repair overlay copy + confirm', async () => {
  test.setTimeout(300_000);
  mkdirSync('docs/shots/g107', { recursive: true });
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
    st.inventory = [
      { id: 'axe', qty: 1, uid: 'u-axe-g107', g: 2, dur: 18, by: 'bob' },
      { id: 'repair_kit', qty: 2 },
      { id: 'scrap', qty: 20 },
      { id: 'wood', qty: 20 },
    ];
  });
  await page.waitForTimeout(400);
  const cdp = await context.newCDPSession(page);
  rec('locale RU', (await page.evaluate(() => document.documentElement.lang)) === 'ru');

  await page.evaluate(() => (window as any).__tf.command({ type: 'openPanel', panel: 'inventory' }));
  await page.waitForTimeout(600);
  await page.evaluate(() => document.querySelector('[data-inv="0"]')?.scrollIntoView({ block: 'center' }));
  await page.waitForTimeout(200);
  await tap(cdp, await centerOf(page, '[data-inv="0"]'), 70);
  await page.waitForTimeout(500);

  const cardBtn = await page.evaluate(() => {
    const b = document.querySelector('.ix-btns [data-items-repair], [data-items-general] [data-items-repair]') as HTMLElement | null;
    return b?.textContent?.trim() ?? '';
  });
  rec('card Починить', /Починить/.test(cardBtn), cardBtn);

  const btnSel = (await page.evaluate(() => !!document.querySelector('.ix-btns [data-items-repair]')))
    ? '.ix-btns [data-items-repair]'
    : '[data-items-general] [data-items-repair]';
  await page.evaluate((s) => document.querySelector(s)?.scrollIntoView({ block: 'center' }), btnSel);
  await page.waitForTimeout(200);
  await tap(cdp, await centerOf(page, btnSel), 70);
  await page.waitForTimeout(800);

  const ov = await page.evaluate(() => {
    const root = document.querySelector('#itemsOv:not([hidden])');
    const h = root?.querySelector('.io-head h3')?.textContent ?? '';
    const body = (root?.querySelector('.io-body') as HTMLElement | null)?.innerText ?? '';
    const confirm = root?.querySelector('[data-rp-confirm]')?.textContent ?? '';
    const disabled = !!(root?.querySelector('[data-rp-confirm]') as HTMLButtonElement | null)?.disabled;
    return { open: !!root, h, body, confirm, disabled };
  });
  rec('overlay open', ov.open);
  rec('title Починка', /Починка/.test(ov.h), ov.h);
  rec('mode полевая', /Полевая починка|ремнабор/.test(ov.body), ov.body.slice(0, 200));
  rec('Цена', /Цена/.test(ov.body), ov.body.match(/Цена[^\n]*/)?.[0]);
  rec('где в рюкзаке', /в рюкзаке/.test(ov.body), ov.body.match(/в рюкзаке/)?.[0]);
  rec('grade Отличный', /Отличный/.test(ov.body), ov.body.match(/Отличный/)?.[0]);
  rec('confirm Починить enabled', /Починить/.test(ov.confirm) && !ov.disabled, `confirm=${ov.confirm} disabled=${ov.disabled}`);
  await page.screenshot({ path: 'docs/shots/g107/956x440-ru-repair-open.png' });

  const durBefore = await page.evaluate(() => {
    const r = (window as any).__tf.state.inventory.find((x: any) => x.uid === 'u-axe-g107');
    return r?.dur ?? -1;
  });
  await tap(cdp, await centerOf(page, '#itemsOv [data-rp-confirm]'), 80);
  await page.waitForTimeout(800);
  const after = await page.evaluate(() => {
    const r = (window as any).__tf.state.inventory.find((x: any) => x.uid === 'u-axe-g107');
    return { dur: r?.dur ?? -1, g: r?.g, uid: r?.uid, by: r?.by };
  });
  rec('repair raised dur', after.dur > durBefore, `before=${durBefore} after=${after.dur}`);
  rec('uid/g/by kept', after.uid === 'u-axe-g107' && after.g === 2 && after.by === 'bob', JSON.stringify(after));
  await page.screenshot({ path: 'docs/shots/g107/956x440-ru-repair-after.png' });

  writeFileSync('docs/qa/g107-repair-ru.json', JSON.stringify({ rows, after }, null, 2));
  await browser.close();
  const failed = rows.filter((r) => r.status === 'FAIL');
  expect(failed, failed.map((f) => f.check).join(', ')).toHaveLength(0);
});
