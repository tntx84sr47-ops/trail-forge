import { test, expect, chromium } from '@playwright/test';
import { mkdirSync, writeFileSync } from 'node:fs';
import { APP, SWIFT, centerOf, tap } from './helpers/touch';

/**
 * G57: pack haul chip/sheet/pin in RU — «Доставка» / «Пак → …» / pin «Сдать пак» + м.
 * Emulation 956x440 RU.
 */
test('G57: RU pack haul chip and pin copy', async () => {
  test.setTimeout(300_000);
  mkdirSync('docs/shots/g57', { recursive: true });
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

  const setup = await page.evaluate(() => {
    const tf = (window as any).__tf;
    const st = tf.state;
    const vs = st.villages;
    let from = vs[0];
    let to = vs[1];
    let best = 0;
    for (const a of vs) {
      for (const b of vs) {
        if (a.id === b.id) continue;
        const d = Math.hypot(a.center.x - b.center.x, a.center.z - b.center.z);
        if (d > best) {
          best = d;
          from = a;
          to = b;
        }
      }
    }
    st.player.position.x = from.center.x;
    st.player.position.z = from.center.z;
    st.player.position.y = tf.game.heightAt(from.center.x, from.center.z) + 1;
    st.coins = 5000;
    st.labor.points = Math.max(st.labor.points, 50);
    from.stock.wood = Math.max(from.stock.wood ?? 0, Math.floor(from.stockCap * 0.9));
    to.stock.coins = Math.max(to.stock.coins ?? 0, 20000);
    to.stock.wood = Math.min(to.stock.wood ?? 0, Math.floor(to.stockCap * 0.2));
    return { from: from.id, to: to.id, dist: Math.round(best) };
  });
  rec('route villages ready', setup.dist >= 40, JSON.stringify(setup));
  await page.waitForTimeout(600);

  const chipVisible = await page
    .waitForSelector('#tf-pack-chip', { state: 'visible', timeout: 30_000 })
    .then(() => true)
    .catch(() => false);
  rec('haul chip visible', chipVisible);
  if (!chipVisible) {
    writeFileSync('docs/qa/g57-pack-haul-ru.json', JSON.stringify({ rows }, null, 2));
    await browser.close();
    expect(false).toBeTruthy();
    return;
  }
  const haulChip = await page.evaluate(() => document.getElementById('tf-pack-chip')?.textContent ?? '');
  rec('chip says Доставка', /Доставка/.test(haulChip), haulChip);

  await tap(cdp, await centerOf(page, '#tf-pack-chip'), 80);
  await page.waitForTimeout(400);
  const head = await page.evaluate(() => document.querySelector('#tf-pack .tf-pack-head h3')?.textContent ?? '');
  rec('sheet title Доставка паков', /Доставка паков/.test(head), head);
  const routeLine = await page.evaluate(() => document.querySelector('#tf-pack .tf-pack-routes li')?.textContent ?? '');
  rec('route lists м not bare m', /\d+\s*м/.test(routeLine) && /Взять/.test(routeLine), routeLine.slice(0, 120));
  await page.screenshot({ path: 'docs/shots/g57/956x440-ru-pack-routes.png' });

  const buySel = await page.evaluate(() => {
    const btn = document.querySelector('[data-pk="buy"][data-key="wood"]') as HTMLButtonElement | null;
    if (btn && !btn.disabled) return '[data-pk="buy"][data-key="wood"]';
    const any = document.querySelector('[data-pk="buy"]:not([disabled])');
    return any ? `[data-pk="buy"][data-key="${(any as HTMLElement).dataset.key}"]` : null;
  });
  rec('Buy available', !!buySel, buySel || 'none');
  if (buySel) {
    await page.evaluate((s) => document.querySelector(s)?.scrollIntoView({ block: 'center' }), buySel);
    await tap(cdp, await centerOf(page, buySel), 80);
    await page.waitForTimeout(500);
  }
  await page.evaluate(() => {
    document.querySelector('[data-pk="x"]')?.dispatchEvent(new MouseEvent('click', { bubbles: true }));
  });
  await page.waitForTimeout(500);

  const hauling = await page.evaluate(() => {
    const c = document.getElementById('tf-pack-chip') as HTMLElement | null;
    const pin = document.getElementById('tf-pack-pin');
    const pinText = pin?.querySelector('.tf-pack-pin-text')?.textContent ?? '';
    const pinDist = pin?.querySelector('.tf-pack-pin-dist')?.textContent ?? '';
    return {
      chip: c?.textContent ?? '',
      to: c?.dataset.to ?? '',
      dist: c?.dataset.dist ?? '',
      title: c?.title ?? '',
      pinHidden: !!pin?.hidden,
      pinText,
      pinDist,
      hasPack: !!(window as any).__tf.state.market?.packs?.[(window as any).__tf.state.activeId],
    };
  });
  rec(
    'chip Пак → dest while hauling',
    hauling.hasPack && /Пак\s*→/.test(hauling.chip) && !!hauling.to,
    JSON.stringify({ chip: hauling.chip, to: hauling.to }),
  );
  rec(
    'pin Сдать пак + м',
    !hauling.pinHidden && /Сдать пак/.test(hauling.pinText) && /\d+\s*м/.test(hauling.pinDist),
    JSON.stringify({ pinText: hauling.pinText, pinDist: hauling.pinDist }),
  );
  await page.screenshot({ path: 'docs/shots/g57/956x440-ru-pack-hauling.png' });

  writeFileSync(
    'docs/qa/g57-pack-haul-ru.json',
    JSON.stringify({ rows, pass: rows.filter((r) => r.status === 'PASS').length, fail: rows.filter((r) => r.status === 'FAIL').length }, null, 2),
  );
  expect(rows.every((r) => r.status === 'PASS')).toBeTruthy();
  await browser.close();
});
