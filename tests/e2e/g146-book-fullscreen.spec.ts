import { test, expect } from '@playwright/test';
import { mkdirSync, writeFileSync } from 'node:fs';
import { chromium } from '@playwright/test';
import { APP, SWIFT, centerOf, tap } from './helpers/touch';

/**
 * G146: exchange book sheet fits the phone viewport (Safari chrome), Hub box reachable;
 * fullscreen control is present.
 */
test('G146: book sheet fits short phone + fullscreen control', async () => {
  test.setTimeout(180_000);
  mkdirSync('docs/shots/g146', { recursive: true });
  mkdirSync('docs/qa', { recursive: true });
  const rows: { check: string; status: string; note?: string }[] = [];
  const rec = (check: string, ok: boolean, note?: string) => {
    rows.push({ check, status: ok ? 'PASS' : 'FAIL', note });
    console.log(`${ok ? 'PASS' : 'FAIL'} ${check}${note ? ' :: ' + note : ''}`);
  };

  // Short landscape = Safari tabs + URL bar eating height (owner iPhone shot)
  const browser = await chromium.launch({ headless: true, args: SWIFT });
  const context = await browser.newContext({ viewport: { width: 844, height: 360 }, hasTouch: true, isMobile: true });
  await context.addInitScript(() => {
    try {
      localStorage.setItem('tf.locale', 'ru');
    } catch {
      /* ignore */
    }
  });
  const page = await context.newPage();
  await page.goto(APP + '?gpu=1', { waitUntil: 'domcontentloaded' });
  await page.evaluate(() => localStorage.setItem('tf.uiTier', 'full')); // ITEMS I-A2: this spec checks the FULL exchange (touch emulation is LITE by default)
  await page.waitForFunction(() => !!(window as any).__tf?.goCamp, null, { timeout: 90_000 });
  await page.waitForTimeout(700);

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
    const v = st.villages[0];
    st.player.position.x = v.center.x;
    st.player.position.z = v.center.z;
    st.player.position.y = tf.game.heightAt(v.center.x, v.center.z) + 1;
    st.coins = 200;
    st.inventory = [{ id: 'wood', qty: 30 }];
  });
  await page.waitForTimeout(500);

  const fs = await page.evaluate(() => {
    const btn = document.querySelector('[data-act="fs"]') as HTMLButtonElement | null;
    return { present: !!btn, label: btn?.getAttribute('aria-label') || btn?.title || '' };
  });
  rec('fullscreen button', fs.present, fs.label);

  const chipOk = await page
    .waitForSelector('#tf-book-chip', { state: 'visible', timeout: 30_000 })
    .then(() => true)
    .catch(() => false);
  rec('book chip', chipOk);
  if (!chipOk) {
    writeFileSync('docs/qa/G146-LIVE-HUD-MATRIX.md', '# fail\n');
    await browser.close();
    expect(false).toBe(true);
    return;
  }

  const cdp = await context.newCDPSession(page);
  await tap(cdp, await centerOf(page, '#tf-book-chip'), 80);
  await page.waitForTimeout(500);

  const fit = await page.evaluate(() => {
    const sheet = document.getElementById('tf-book');
    if (!sheet || sheet.hidden) return { ok: false, reason: 'no sheet' };
    const r = sheet.getBoundingClientRect();
    const H = window.innerHeight;
    const W = window.innerWidth;
    const topOk = r.top >= -1;
    const botOk = r.bottom <= H + 1;
    const leftOk = r.left >= -2;
    const rightOk = r.right <= W + 2;
    const scroll = sheet.querySelector('.tf-book-scroll') as HTMLElement | null;
    if (scroll) scroll.scrollTop = scroll.scrollHeight;
    const hub = [...sheet.querySelectorAll('h4')].find((h) => /Ящик хаба|Hub box/i.test(h.textContent || ''));
    const hubR = hub?.getBoundingClientRect();
    const hubVisible = !!hubR && hubR.top < H && hubR.bottom > 0;
    return {
      ok: topOk && botOk && leftOk && rightOk,
      topOk,
      botOk,
      leftOk,
      rightOk,
      rect: { top: Math.round(r.top), bottom: Math.round(r.bottom), h: Math.round(r.height), vh: H },
      hubVisible,
      scrollH: scroll?.scrollHeight ?? 0,
      clientH: scroll?.clientHeight ?? 0,
    };
  });
  rec('sheet inside viewport', !!fit.ok, JSON.stringify(fit.rect));
  rec('Hub box reachable (scroll)', !!fit.hubVisible, JSON.stringify({ hubVisible: fit.hubVisible, scrollH: fit.scrollH, clientH: fit.clientH }));

  await page.screenshot({ path: 'docs/shots/g146/844x360-ru-book.png', fullPage: false });
  rec('screenshot', true, 'docs/shots/g146/844x360-ru-book.png');

  writeFileSync(
    'docs/qa/G146-LIVE-HUD-MATRIX.md',
    ['# G146 LIVE HUD MATRIX', '', '| check | status | note |', '|---|---|---|', ...rows.map((r) => `| ${r.check} | ${r.status} | ${r.note ?? ''} |`), ''].join('\n'),
  );
  await browser.close();
  expect(rows.every((r) => r.status === 'PASS')).toBe(true);
});
