import { test, expect, chromium } from '@playwright/test';
import { mkdirSync, writeFileSync } from 'node:fs';
import { APP, SWIFT, centerOf, tap } from './helpers/touch';

/**
 * G112: RU parcel uid — pick graded axe, Отправить · 2¢, Забрать keeps grade.
 * Emulation 956x440 RU. Local self-send.
 */
test('G112: RU parcel uid Send/Claim', async () => {
  test.setTimeout(300_000);
  mkdirSync('docs/shots/g112', { recursive: true });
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
    st.inventory = [{ id: 'axe', qty: 1, uid: 'u-axe-g112', g: 3, dur: 61, by: 'bob' }];
    return { vid: v.id };
  });
  rec('at village', !!setup, JSON.stringify(setup));
  await page.waitForTimeout(700);

  const chip = await page
    .waitForSelector('#tf-parcel-chip', { state: 'visible', timeout: 30_000 })
    .then(() => true)
    .catch(() => false);
  rec('Почта chip', chip);
  if (!chip) {
    writeFileSync('docs/qa/g112-parcel-uid-ru.json', JSON.stringify({ rows }, null, 2));
    await browser.close();
    expect(false).toBeTruthy();
    return;
  }
  await tap(cdp, await centerOf(page, '#tf-parcel-chip'), 80);
  await page.waitForTimeout(500);

  const sheet = await page.evaluate(() => {
    const root = document.querySelector('#tf-parcel:not([hidden])');
    const h = root?.querySelector('.tf-parcel-head h3')?.textContent ?? '';
    const uidBtn = root?.querySelector('[data-pv="uid"]')?.textContent ?? '';
    const go = root?.querySelector('[data-pv="send"]')?.textContent ?? '';
    return { open: !!root, h, uidBtn, go };
  });
  rec('sheet Почта', sheet.open && /Почта/.test(sheet.h), sheet.h);
  rec('uid row Отличный/Мастерский', /Отличный|Мастерский|Топор/.test(sheet.uidBtn), sheet.uidBtn);
  rec('Отправить', /Отправить/.test(sheet.go), sheet.go);

  await page.evaluate(() => document.querySelector('[data-pv="uid"]')?.scrollIntoView({ block: 'center' }));
  await tap(cdp, await centerOf(page, '[data-pv="uid"]'), 70);
  await page.waitForTimeout(200);
  // Self recipient if needed
  await page.evaluate(() => {
    const me = document.querySelector('#tf-parcel [data-pv="to"].on') || document.querySelector('#tf-parcel [data-pv="to"]');
    (me as HTMLElement | null)?.click();
  });
  await page.waitForTimeout(200);
  await page.evaluate(() => document.querySelector('[data-pv="send"]')?.scrollIntoView({ block: 'center' }));
  await tap(cdp, await centerOf(page, '[data-pv="send"]'), 80);
  await page.waitForTimeout(700);

  const afterSend = await page.evaluate(() => {
    const st = (window as any).__tf.state;
    const bag = st.inventory.find((r: any) => r.uid === 'u-axe-g112');
    const claim = document.querySelector('#tf-parcel [data-pv="claim"]')?.textContent ?? '';
    const row = document.querySelector('#tf-parcel [data-uid="u-axe-g112"]')?.textContent ?? '';
    return { gone: !bag, claim, row, coins: st.coins };
  });
  rec('Send removed bag uid', afterSend.gone, JSON.stringify(afterSend));
  rec('waiting Отличный/Мастерский', /Отличный|Мастерский|Топор/.test(afterSend.row), afterSend.row.slice(0, 160));
  rec('Забрать', /Забрать/.test(afterSend.claim), afterSend.claim);
  await page.screenshot({ path: 'docs/shots/g112/956x440-ru-parcel-uid-sent.png' });

  await page.evaluate(() => document.querySelector('[data-pv="claim"]')?.scrollIntoView({ block: 'center' }));
  await tap(cdp, await centerOf(page, '[data-pv="claim"]'), 80);
  await page.waitForTimeout(600);
  const afterClaim = await page.evaluate(() => {
    const st = (window as any).__tf.state;
    const axe = st.inventory.find((r: any) => r.uid === 'u-axe-g112');
    return { axe };
  });
  rec(
    'Claim keeps g/dur/by',
    !!afterClaim.axe && afterClaim.axe.g === 3 && afterClaim.axe.dur === 61 && afterClaim.axe.by === 'bob',
    JSON.stringify(afterClaim.axe),
  );
  await page.screenshot({ path: 'docs/shots/g112/956x440-ru-parcel-uid-claim.png' });

  writeFileSync('docs/qa/g112-parcel-uid-ru.json', JSON.stringify({ rows, afterSend, afterClaim }, null, 2));
  await browser.close();
  const failed = rows.filter((r) => r.status === 'FAIL');
  expect(failed, failed.map((f) => f.check).join(', ')).toHaveLength(0);
});
