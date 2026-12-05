import { test, expect, chromium } from '@playwright/test';
import { mkdirSync, writeFileSync } from 'node:fs';
import { APP, SWIFT, centerOf, tap } from './helpers/touch';

/**
 * G130 (WORLD ask): RU locale must not keep the EN default nick «Trailhand» on the plate.
 * Cold boot RU → Следопыт; live lang tap → Trailhand ↔ Следопыт. Emulation 956x440.
 */
test('G130: RU default nick Следопыт + live lang flip', async () => {
  test.setTimeout(180_000);
  mkdirSync('docs/shots/g130', { recursive: true });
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
  const cdp = await context.newCDPSession(page);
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

  const boot = await page.evaluate(() => ({
    nick: (window as any).__tf.state.nickname,
    lang: document.documentElement.lang,
  }));
  rec('cold boot locale RU', boot.lang === 'ru', JSON.stringify(boot));
  rec('cold boot nick Следопыт', boot.nick === 'Следопыт', boot.nick);
  await page.screenshot({ path: 'docs/shots/g130/956x440-ru-nick.png' });

  await tap(cdp, await centerOf(page, '[data-act="lang"]'), 70); // → EN
  await page.waitForTimeout(400);
  const en = await page.evaluate(() => (window as any).__tf.state.nickname);
  rec('EN flip → Trailhand', en === 'Trailhand', String(en));
  await page.screenshot({ path: 'docs/shots/g130/956x440-en-nick.png' });

  await tap(cdp, await centerOf(page, '[data-act="lang"]'), 70); // → RU
  await page.waitForTimeout(400);
  const back = await page.evaluate(() => (window as any).__tf.state.nickname);
  rec('RU flip back → Следопыт', back === 'Следопыт', String(back));

  writeFileSync(
    'docs/qa/g130-ru-nick.json',
    JSON.stringify({ rows, boot, en, back, pass: rows.filter((r) => r.status === 'PASS').length }, null, 2),
  );
  expect(rows.every((r) => r.status === 'PASS')).toBeTruthy();
  await browser.close();
});
