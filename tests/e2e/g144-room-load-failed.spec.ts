import { test, expect } from '@playwright/test';
import { mkdirSync, writeFileSync } from 'node:fs';
import { chromium } from '@playwright/test';
import { APP, SWIFT } from './helpers/touch';

/** G144: Together panel shows a kept/unloaded world banner when room.loadFailed. */
test('G144: Together marks loadFailed rooms', async () => {
  test.setTimeout(120_000);
  mkdirSync('docs/shots/g144', { recursive: true });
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
    const net = tf.net;
    net.room = {
      code: 'KEEP01',
      name: 'Family',
      mode: 'family',
      host: 'host',
      worldV: 1,
      loadFailed: true,
      companions: { jacqueline: { controller: 'ai', playerId: null, firstLoginAt: null } },
      members: [{ id: 'host', name: 'Host', profile: 'adult', char: 'hero', online: true, pose: null }],
    };
    net.playerId = 'host';
    tf.command({ type: 'openPanel', panel: 'together' });
  });
  await page.waitForTimeout(700);

  const ui = await page.evaluate(() => {
    const root = document.getElementById('panel') || document.querySelector('.panel');
    const banner = document.getElementById('tf-room-load-failed');
    const text = banner?.textContent ?? root?.innerText ?? '';
    return {
      panel: (window as any).__tf.state.panel,
      hasBanner: !!banner && banner.getAttribute('data-load-failed') === '1',
      ru: /не удалось|сохранён|новом мире/i.test(text),
      text: text.slice(0, 160),
      code: document.getElementById('tgCodeBig')?.textContent ?? '',
      html: (root?.innerHTML ?? '').slice(0, 280),
    };
  });
  rec('panel together', ui.panel === 'together', String(ui.panel));
  rec('loadFailed banner visible', ui.hasBanner, ui.text);
  rec('RU copy', ui.ru, ui.text);
  rec('room code shown', ui.code === 'KEEP01', ui.code || ui.html);

  await page.screenshot({ path: 'docs/shots/g144/956x440-ru.png', fullPage: false });
  rec('screenshot', true, 'docs/shots/g144/956x440-ru.png');

  writeFileSync(
    'docs/qa/G144-LIVE-HUD-MATRIX.md',
    ['# G144 LIVE HUD MATRIX', '', '| check | status | note |', '|---|---|---|', ...rows.map((r) => `| ${r.check} | ${r.status} | ${r.note ?? ''} |`), ''].join('\n'),
  );
  await browser.close();
  expect(rows.every((r) => r.status === 'PASS')).toBe(true);
});
