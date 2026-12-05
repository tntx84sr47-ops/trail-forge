import { test, expect, chromium } from '@playwright/test';
import { mkdirSync, writeFileSync } from 'node:fs';
import { APP, SWIFT } from './helpers/touch';

/**
 * G87: RU phrase chat — «Чат» / «Ник» / RU phrase buttons.
 * Emulation 956x440 RU.
 */
test('G87: RU chat panel phrases', async () => {
  test.setTimeout(300_000);
  mkdirSync('docs/shots/g87', { recursive: true });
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
  await page.waitForTimeout(400);
  rec('locale RU', (await page.evaluate(() => document.documentElement.lang)) === 'ru');

  await page.evaluate(() => (window as any).__tf.command({ type: 'openPanel', panel: 'chat' }));
  await page.waitForTimeout(500);

  const chat = await page.evaluate(() => {
    const root = document.getElementById('panel') || document.querySelector('.panel');
    const h = root?.querySelector('h3')?.textContent ?? '';
    const nickLb = root?.querySelector('label')?.textContent ?? '';
    const phrases = [...(root?.querySelectorAll('.phrases [data-ph]') ?? [])].map((e) => e.textContent?.trim() ?? '');
    const cyr = phrases.filter((t) => /[А-Яа-яЁё]/.test(t)).length;
    const nicks = [...(root?.querySelectorAll('#nick option') ?? [])].map((e) => e.textContent?.trim() ?? '');
    const nickCyr = nicks.filter((t) => /[А-Яа-яЁё]/.test(t)).length;
    return { h, nickLb, phrases: phrases.slice(0, 8), cyr, phraseN: phrases.length, nickCyr, nickN: nicks.length, panel: (window as any).__tf.state.panel };
  });
  rec('panel chat', chat.panel === 'chat');
  rec('Чат', /Чат/.test(chat.h), chat.h);
  rec('Ник', /Ник/.test(chat.nickLb), chat.nickLb);
  rec('phrases present', chat.phraseN >= 3, String(chat.phraseN));
  rec('phrases RU', chat.cyr >= 2, chat.phrases.join('|'));
  rec('nicks RU', chat.nickN === 0 || chat.nickCyr >= 1, `${chat.nickCyr}/${chat.nickN}`);
  await page.screenshot({ path: 'docs/shots/g87/956x440-ru-chat.png' });

  writeFileSync(
    'docs/qa/g87-chat-ru.json',
    JSON.stringify({ rows, chat, pass: rows.filter((r) => r.status === 'PASS').length, fail: rows.filter((r) => r.status === 'FAIL').length }, null, 2),
  );
  expect(rows.every((r) => r.status === 'PASS')).toBeTruthy();
  await browser.close();
});
