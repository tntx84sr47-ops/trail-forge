import { test, expect, chromium } from '@playwright/test';
import { mkdirSync, writeFileSync } from 'node:fs';
import { APP, SWIFT, centerOf, tap } from './helpers/touch';

/**
 * G60: RU parcel post chip/sheet — «Почта» / «Отправить · 2¢» / postage copy.
 * Emulation 956x440 RU. Local self-send path like g16.
 */
test('G60: RU parcel post chip and send copy', async () => {
  test.setTimeout(300_000);
  mkdirSync('docs/shots/g60', { recursive: true });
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
    const v = st.villages[0];
    if (!v) return null;
    st.player.position.x = v.center.x;
    st.player.position.z = v.center.z;
    st.player.position.y = tf.game.heightAt(v.center.x, v.center.z) + 1;
    st.coins = 40;
    st.inventory = [{ id: 'wood', qty: 20 }];
    return { vid: v.id, name: v.name?.ru ?? v.id };
  });
  rec('at village market', !!setup, JSON.stringify(setup));
  await page.waitForTimeout(700);

  const chip = await page
    .waitForSelector('#tf-parcel-chip', { state: 'visible', timeout: 30_000 })
    .then(() => true)
    .catch(() => false);
  rec('parcel chip visible', chip);
  if (!chip) {
    writeFileSync('docs/qa/g60-parcel-ru.json', JSON.stringify({ rows }, null, 2));
    await browser.close();
    expect(false).toBeTruthy();
    return;
  }
  const chipText = await page.evaluate(() => document.getElementById('tf-parcel-chip')?.textContent ?? '');
  rec('chip says Почта', /Почта/.test(chipText), chipText);

  await tap(cdp, await centerOf(page, '#tf-parcel-chip'), 80);
  await page.waitForTimeout(400);
  const sheet = await page.evaluate(() => {
    const h = document.querySelector('#tf-parcel .tf-parcel-head h3')?.textContent ?? '';
    const postage = document.querySelector('#tf-parcel .tf-parcel-head span')?.textContent ?? '';
    const send = document.querySelector('#tf-parcel [data-pv="send"]')?.textContent ?? '';
    return { h, postage, send, open: !document.getElementById('tf-parcel')?.hidden };
  });
  rec('sheet Почта open', sheet.open && /Почта/.test(sheet.h), sheet.h);
  rec('postage марка copy', /марка/.test(sheet.postage), sheet.postage);
  rec('Send button Отправить', /Отправить/.test(sheet.send) && /2¢|2\s*¢/.test(sheet.send), sheet.send);
  await page.screenshot({ path: 'docs/shots/g60/956x440-ru-parcel-open.png' });

  // Self recipient + wood + send
  await page.evaluate(() => {
    const me = (window as any).__tf.state.activeId;
    const toBtn = document.querySelector(`[data-pv="to"][data-id="${me}"]`) as HTMLElement | null;
    toBtn?.click();
  });
  await page.waitForTimeout(150);
  const woodBtn = await page.evaluate(() => {
    const b = document.querySelector('[data-pv="item"][data-id="wood"]') as HTMLElement | null;
    return !!b;
  });
  if (woodBtn) {
    await page.evaluate((s) => document.querySelector(s)?.scrollIntoView({ block: 'center' }), '[data-pv="item"][data-id="wood"]');
    await tap(cdp, await centerOf(page, '[data-pv="item"][data-id="wood"]'), 60);
    await page.waitForTimeout(150);
  }
  await page.evaluate((s) => document.querySelector(s)?.scrollIntoView({ block: 'center' }), '[data-pv="qty"][data-n="5"]');
  await tap(cdp, await centerOf(page, '[data-pv="qty"][data-n="5"]'), 50);
  await page.waitForTimeout(150);
  await page.evaluate((s) => document.querySelector(s)?.scrollIntoView({ block: 'center' }), '#tf-parcel [data-pv="send"]');
  const coins0 = await page.evaluate(() => (window as any).__tf.state.coins);
  await tap(cdp, await centerOf(page, '#tf-parcel [data-pv="send"]'), 80);
  await page.waitForTimeout(500);
  const afterSend = await page.evaluate(() => {
    const st = (window as any).__tf.state;
    const waiting = (st.market?.parcels ?? []).filter((p: any) => p.to === st.activeId);
    return { coins: st.coins, n: waiting.length, claim: !!document.querySelector('[data-pv="claim"]') };
  });
  rec(
    'Send parks parcel (postage 2)',
    afterSend.n >= 1 && afterSend.coins === coins0 - 2 && afterSend.claim,
    JSON.stringify({ coins0, afterSend }),
  );
  await page.evaluate(() => {
    document.querySelector('[data-pv="x"]')?.dispatchEvent(new MouseEvent('click', { bubbles: true }));
  });
  await page.waitForTimeout(400);
  const chipAfter = await page.evaluate(() => {
    const c = document.getElementById('tf-parcel-chip');
    return { text: c?.textContent ?? '', hidden: !!c?.hidden };
  });
  rec('chip Почта · N after close', !chipAfter.hidden && /Почта\s*·\s*\d+/.test(chipAfter.text), JSON.stringify(chipAfter));
  await page.screenshot({ path: 'docs/shots/g60/956x440-ru-parcel-sent.png' });

  writeFileSync(
    'docs/qa/g60-parcel-ru.json',
    JSON.stringify({ rows, pass: rows.filter((r) => r.status === 'PASS').length, fail: rows.filter((r) => r.status === 'FAIL').length }, null, 2),
  );
  expect(rows.every((r) => r.status === 'PASS')).toBeTruthy();
  await browser.close();
});
