import { test, expect } from '@playwright/test';
import { mkdirSync, writeFileSync } from 'node:fs';
import { chromium } from '@playwright/test';
import { APP, SWIFT } from './helpers/touch';

/** G145: Build panel shows how-to-place tip (OWNER-UX kit-bar discoverability). */
test('G145: Build panel kit tip', async () => {
  test.setTimeout(120_000);
  mkdirSync('docs/shots/g145', { recursive: true });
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
      sessionStorage.removeItem('tf.kitbarTip');
    } catch {
      /* ignore */
    }
  });
  const page = await context.newPage();
  await page.goto(APP + '?gpu=1', { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => !!(window as any).__tf?.goCamp, null, { timeout: 90_000 });
  await page.waitForTimeout(600);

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
    st.inventory.push({ id: 'wood', qty: 80 }, { id: 'stone', qty: 80 }, { id: 'fiber', qty: 40 });
    tf.command({ type: 'openPanel', panel: 'build' });
  });
  await page.waitForTimeout(800);

  const panel = await page.evaluate(() => {
    const tip = document.getElementById('tf-build-tip');
    const text = tip?.textContent ?? '';
    const kits = document.querySelectorAll('[data-w1-kit]').length;
    return {
      panel: (window as any).__tf.state.panel,
      hasTip: !!tip && tip.getAttribute('data-g145') === '1',
      ru: /Как строить|Поставить|Подтвердить/i.test(text),
      text: text.slice(0, 160),
      kits,
    };
  });
  rec('panel build', panel.panel === 'build', String(panel.panel));
  rec('tip visible', panel.hasTip, panel.text);
  rec('RU how-to', panel.ru, panel.text);
  rec('kit buttons', panel.kits >= 3, String(panel.kits));

  // Arm first kit and close panel — kit-bar tip should appear once
  const bar = await page.evaluate(() => {
    const btn = document.querySelector('[data-w1-kit]') as HTMLElement | null;
    btn?.click();
    const tf = (window as any).__tf;
    tf.command({ type: 'openPanel', panel: null });
    return true;
  });
  await page.waitForTimeout(700);
  const kitbar = await page.evaluate(() => {
    const tip = document.getElementById('tf-kitbar-tip');
    const bar = document.getElementById('w1-kitbar');
    return {
      barVisible: !!bar && !bar.hidden,
      tipVisible: !!tip && !tip.hidden && tip.getAttribute('data-g145') === '1',
      tipText: tip?.textContent?.slice(0, 120) ?? '',
    };
  });
  rec('kit bar after close', kitbar.barVisible || kitbar.tipVisible, JSON.stringify({ ...kitbar, armed: bar }));
  if (kitbar.tipVisible) rec('kitbar tip RU', /Зелёный|Поставить|Подтвердить/i.test(kitbar.tipText), kitbar.tipText);

  await page.screenshot({ path: 'docs/shots/g145/956x440-ru.png', fullPage: false });
  rec('screenshot', true, 'docs/shots/g145/956x440-ru.png');

  writeFileSync(
    'docs/qa/G145-LIVE-HUD-MATRIX.md',
    ['# G145 LIVE HUD MATRIX', '', '| check | status | note |', '|---|---|---|', ...rows.map((r) => `| ${r.check} | ${r.status} | ${r.note ?? ''} |`), ''].join('\n'),
  );
  await browser.close();
  expect(rows.every((r) => r.status === 'PASS')).toBe(true);
});
