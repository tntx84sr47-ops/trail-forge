import { test, expect } from '@playwright/test';
import { mkdirSync, writeFileSync } from 'node:fs';
import { chromium } from '@playwright/test';
import { APP, SWIFT } from './helpers/touch';

/** G149: coins visible; near chips docked; hero plate has Lv+HP; fullscreen tip. */
test('G149: wallet + dock + hero plate + fs tip', async () => {
  test.setTimeout(120_000);
  mkdirSync('docs/shots/g149', { recursive: true });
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
      sessionStorage.removeItem('tf.fsTip');
    } catch {
      /* ignore */
    }
  });
  const page = await context.newPage();
  await page.goto(APP + '?gpu=1', { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => !!(window as any).__tf?.goCamp, null, { timeout: 90_000 });
  await page.waitForTimeout(700);

  const snap = await page.evaluate(() => {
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
    st.coins = 128;
    st.vitals.level = 9;
    st.vitals.hp = 180;
    st.vitals.maxHp = 229;
    st.vitals.stamina = 100;
    st.vitals.maxStamina = 194;
    // Force near chips visible for dock check
    const board = document.getElementById('tf-board-chip');
    const saw = document.getElementById('tf-sawmill-chip');
    const post = document.getElementById('tf-parcel-chip');
    const exch = document.getElementById('tf-exch-chip');
    for (const el of [board, saw, post, exch]) {
      if (el) {
        el.hidden = false;
        el.textContent = el.id;
      }
    }
    return true;
  });
  expect(snap).toBe(true);
  await page.waitForTimeout(500);

  const ui = await page.evaluate(() => {
    const coins = document.getElementById('tf-coins');
    const dock = document.getElementById('tf-near-dock');
    const plate = document.getElementById('tf-hero-plate');
    const vitals = document.getElementById('vitals');
    const fsTip = document.getElementById('tf-fs-tip');
    const kids = dock ? [...dock.children].map((c) => (c as HTMLElement).id) : [];
    const inDock = ['tf-parcel-chip', 'tf-board-chip', 'tf-sawmill-chip', 'tf-exch-chip'].every((id) => kids.includes(id));
    return {
      coinsText: coins?.textContent ?? '',
      coinsShown: !!coins && coins.getClientRects().length > 0,
      slim: !!vitals?.classList.contains('rust-slim'),
      plateShown: !!plate && !plate.hidden,
      plateText: plate?.textContent ?? '',
      inDock,
      dockKids: kids,
      fsTip: !!fsTip && !fsTip.hidden,
      hpHidden: !!vitals?.querySelector('.bar.hp') && getComputedStyle(vitals.querySelector('.bar.hp')!).display === 'none',
    };
  });
  rec('coins visible', ui.coinsShown && /128/.test(ui.coinsText), JSON.stringify(ui));
  rec('vitals slim', ui.slim && ui.hpHidden, JSON.stringify({ slim: ui.slim, hpHidden: ui.hpHidden }));
  rec('hero plate', ui.plateShown && /9/.test(ui.plateText), JSON.stringify({ plate: ui.plateText }));
  rec('near chips docked', ui.inDock, JSON.stringify(ui.dockKids));
  rec('fs tip', ui.fsTip, JSON.stringify({ fsTip: ui.fsTip }));

  await page.screenshot({ path: 'docs/shots/g149/956x440-ru.png', fullPage: false });
  rec('screenshot', true, 'docs/shots/g149/956x440-ru.png');

  writeFileSync(
    'docs/qa/G149-LIVE-HUD-MATRIX.md',
    ['# G149 LIVE HUD MATRIX', '', '| check | status | note |', '|---|---|---|', ...rows.map((r) => `| ${r.check} | ${r.status} | ${r.note ?? ''} |`), ''].join('\n'),
  );
  await browser.close();
  expect(rows.every((r) => r.status === 'PASS')).toBe(true);
});
