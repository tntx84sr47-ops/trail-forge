import { test, expect, chromium } from '@playwright/test';
import { mkdirSync, writeFileSync } from 'node:fs';
import { APP, SWIFT, centerOf, tap } from './helpers/touch';

/**
 * G100: RU freight tab on work board — «Груз» / «Выставить груз» / quote / post → posted.
 * Emulation 956x440 RU. Uses ITEMS frPost/frView/frQuote.
 */
test('G100: RU freight board tab post', async () => {
  test.setTimeout(300_000);
  mkdirSync('docs/shots/g100', { recursive: true });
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
    st.coins = 500;
    st.inventory = [{ id: 'wood', qty: 80 }, { id: 'stone', qty: 20 }];
    return { vid: v.id, n: st.villages.length };
  });
  rec('near village', !!setup.vid && setup.n >= 2, JSON.stringify(setup));
  await page.waitForTimeout(700);

  const chip = await page
    .waitForSelector('#tf-board-chip', { state: 'visible', timeout: 30_000 })
    .then(() => true)
    .catch(() => false);
  rec('board chip', chip);
  if (!chip) {
    writeFileSync('docs/qa/g100-freight-board-ru.json', JSON.stringify({ rows }, null, 2));
    await browser.close();
    expect(false).toBeTruthy();
    return;
  }

  await tap(cdp, await centerOf(page, '#tf-board-chip'), 80);
  await page.waitForTimeout(400);
  await page.locator('#tf-board [data-bt="freight"]').click();
  await page.waitForTimeout(400);

  const tab = await page.evaluate(() => {
    const h = document.querySelector('#tf-board h3')?.textContent ?? '';
    const tabs = [...document.querySelectorAll('#tf-board [data-bt]')].map((e) => e.textContent ?? '');
    const quote = document.querySelector('#tf-board [data-fr-quote]')?.textContent ?? '';
    const post = document.querySelector('#tf-board [data-fr="post"]')?.textContent ?? '';
    const postDis = (document.querySelector('#tf-board [data-fr="post"]') as HTMLButtonElement | null)?.disabled;
    return { h, tabs, quote, post, postDis, open: !document.getElementById('tf-board')?.hidden };
  });
  rec('sheet open', tab.open);
  rec('Грузы title', /Груз/.test(tab.h), tab.h);
  rec('tabs Заказы/Груз', tab.tabs.some((t) => /Заказы/.test(t)) && tab.tabs.some((t) => /Груз/.test(t)), tab.tabs.join('|'));
  rec('quote RU', /дорога|оплата|залог|монет/.test(tab.quote), tab.quote.slice(0, 120));
  rec('post btn', /Выставить груз/.test(tab.post), tab.post);
  await page.screenshot({ path: 'docs/shots/g100/956x440-ru-freight-tab.png' });

  // Ensure dest selected and post
  const destBtn = page.locator('#tf-board [data-fr="dest"]').first();
  if (await destBtn.count()) {
    await destBtn.click();
    await page.waitForTimeout(200);
  }
  await page.locator('#tf-board [data-fr="item"][data-id="wood"]').click();
  await page.waitForTimeout(150);
  await page.locator('#tf-board [data-fr="qty"][data-n="30"]').click();
  await page.waitForTimeout(200);

  const before = await page.evaluate(() => {
    const st = (window as any).__tf.state;
    const wood = st.inventory.find((i: any) => i.id === 'wood')?.qty ?? 0;
    return { coins: st.coins, wood };
  });
  await page.locator('#tf-board [data-fr="post"]').click();
  await page.waitForTimeout(500);

  const after = await page.evaluate(() => {
    const st = (window as any).__tf.state;
    const wood = st.inventory.find((i: any) => i.id === 'wood')?.qty ?? 0;
    const posted = [...document.querySelectorAll('#tf-board .tf-board-row')].map((e) => e.textContent ?? '');
    const mine = document.body.innerText.includes('Мои грузы') || posted.some((t) => /ждёт|ваш/.test(t));
    return { coins: st.coins, wood, posted: posted.slice(0, 4), mine, text: (document.getElementById('tf-board')?.innerText ?? '').slice(0, 400) };
  });
  rec('wood escrowed', after.wood < before.wood, `${before.wood}→${after.wood}`);
  rec('coins escrowed', after.coins < before.coins, `${before.coins}→${after.coins}`);
  rec('posted visible', /Мои грузы|ждёт|Снять/.test(after.text), after.text.slice(0, 200));
  await page.screenshot({ path: 'docs/shots/g100/956x440-ru-freight-posted.png' });

  writeFileSync(
    'docs/qa/g100-freight-board-ru.json',
    JSON.stringify({ rows, setup, tab, before, after, pass: rows.filter((r) => r.status === 'PASS').length, fail: rows.filter((r) => r.status === 'FAIL').length }, null, 2),
  );
  expect(rows.every((r) => r.status === 'PASS')).toBeTruthy();
  await browser.close();
});
