import { test, expect, chromium } from '@playwright/test';
import { mkdirSync, writeFileSync } from 'node:fs';
import { APP, SWIFT, centerOf, tap } from './helpers/touch';

/**
 * G102: RU freight toast + cancel — «Груз выставлен» then Снять → coins/goods back to box.
 * Emulation 956x440 RU.
 */
test('G102: RU freight toast and cancel', async () => {
  test.setTimeout(300_000);
  mkdirSync('docs/shots/g102', { recursive: true });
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
    if (typeof tf.goVillageCenter === 'function') tf.goVillageCenter('lakeside');
    const st = tf.state;
    const v = st.villages.find((x: any) => x.id === 'lakeside') || st.villages[0];
    const m = v.center || v;
    st.player.position.x = m.x ?? v.x;
    st.player.position.z = m.z ?? v.z;
    st.player.position.y = tf.game.heightAt(st.player.position.x, st.player.position.z) + 1;
    st.coins = 200;
    st.inventory = [{ id: 'wood', qty: 50 }];
    return { vid: v.id };
  });
  rec('near village', !!setup.vid, setup.vid);
  await page.waitForTimeout(700);

  await page.waitForSelector('#tf-board-chip', { state: 'visible', timeout: 30_000 });
  await tap(cdp, await centerOf(page, '#tf-board-chip'), 80);
  await page.waitForTimeout(300);
  await page.locator('#tf-board [data-bt="freight"]').click();
  await page.waitForTimeout(300);
  await page.locator('#tf-board [data-fr="item"][data-id="wood"]').click();
  await page.locator('#tf-board [data-fr="qty"][data-n="30"]').click();
  const dest = page.locator('#tf-board [data-fr="dest"]').first();
  await dest.click();
  await page.waitForTimeout(200);
  await page.waitForFunction(() => {
    const b = document.querySelector('#tf-board [data-fr="post"]') as HTMLButtonElement | null;
    return !!b && !b.disabled;
  }, null, { timeout: 10_000 });
  const coins0 = await page.evaluate(() => (window as any).__tf.state.coins);
  await page.locator('#tf-board [data-fr="post"]').click();
  await page.waitForTimeout(500);

  const toast = await page.evaluate(() => document.body.innerText);
  rec('toast Груз выставлен', /Груз выставлен/.test(toast), toast.match(/Груз[^\n]{0,80}/)?.[0] ?? '');
  const jobId = await page.evaluate(() => (window as any).__tf.state.market.fr?.jobs?.[0]?.id);
  rec('job posted', !!jobId, String(jobId));
  await page.screenshot({ path: 'docs/shots/g102/956x440-ru-freight-toast.png' });

  await page.locator('#tf-board [data-fr="cancel"]').click();
  await page.waitForTimeout(500);
  const after = await page.evaluate(() => {
    const st = (window as any).__tf.state;
    const pid = st.activeId;
    const from = st.villages.find((v: any) => v.id === 'lakeside')?.id || st.villages[0].id;
    return {
      coins: st.coins,
      jobs: (st.market.fr?.jobs || []).length,
      box: st.market.wo?.box?.[pid]?.[from]?.wood ?? 0,
      text: document.body.innerText,
    };
  });
  rec('cancel cleared job', after.jobs === 0, String(after.jobs));
  rec('coins restored', after.coins === coins0, `${coins0}→${after.coins}`);
  rec('wood in box', after.box >= 30, String(after.box));
  rec('toast cancelled RU', /Груз отменён|отменён|вернул/.test(after.text), after.text.match(/Груз[^\n]{0,80}/)?.[0] ?? '');
  await page.screenshot({ path: 'docs/shots/g102/956x440-ru-freight-cancel.png' });

  writeFileSync(
    'docs/qa/g102-freight-toast-cancel-ru.json',
    JSON.stringify({ rows, setup, jobId, after, pass: rows.filter((r) => r.status === 'PASS').length, fail: rows.filter((r) => r.status === 'FAIL').length }, null, 2),
  );
  expect(rows.every((r) => r.status === 'PASS')).toBeTruthy();
  await browser.close();
});
