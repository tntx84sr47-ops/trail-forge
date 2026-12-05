import { test, expect, chromium } from '@playwright/test';
import { mkdirSync, writeFileSync } from 'node:fs';
import { APP, SWIFT } from './helpers/touch';

/**
 * G85: RU science + report panels — «Наука тропы» nodes; «Сообщить о проблеме» actions.
 * Emulation 956x440 RU.
 */
test('G85: RU science and report panel copy', async () => {
  test.setTimeout(300_000);
  mkdirSync('docs/shots/g85', { recursive: true });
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

  await page.evaluate(() => (window as any).__tf.command({ type: 'openPanel', panel: 'science' }));
  await page.waitForTimeout(500);
  const sci = await page.evaluate(() => {
    const root = document.getElementById('panel') || document.querySelector('.panel');
    const h = root?.querySelector('h3')?.textContent ?? '';
    const btns = [...(root?.querySelectorAll('[data-sci]') ?? [])].map((e) => e.textContent?.trim() ?? '');
    const cyr = btns.filter((t) => /[А-Яа-яЁё]/.test(t)).length;
    return { h, n: btns.length, cyr, sample: btns.slice(0, 3) };
  });
  rec('Наука тропы', /Наука тропы/.test(sci.h), sci.h);
  rec('science nodes', sci.n >= 3, String(sci.n));
  rec('science RU labels', sci.cyr >= 2, sci.sample.join('|'));
  await page.screenshot({ path: 'docs/shots/g85/956x440-ru-science.png' });

  await page.evaluate(() => (window as any).__tf.command({ type: 'openPanel', panel: 'report' }));
  await page.waitForTimeout(500);
  const rep = await page.evaluate(() => {
    const root = document.getElementById('panel') || document.querySelector('.panel');
    const h = root?.querySelector('h3')?.textContent ?? '';
    const hint = root?.querySelector('.hint')?.textContent ?? '';
    const copy = root?.querySelector('[data-r="copy"]')?.textContent ?? '';
    const log = root?.querySelector('[data-r="log"]')?.textContent ?? '';
    const shot = root?.querySelector('[data-r="shot"]')?.textContent ?? '';
    return { h, hint, copy, log, shot };
  });
  rec('Сообщить о проблеме', /Сообщить о проблеме/.test(rep.h), rep.h);
  rec('report hint', /Вставьте код|чат разработчику/.test(rep.hint), rep.hint);
  rec('Скопировать код', /Скопировать код/.test(rep.copy), rep.copy);
  rec('Скопировать лог', /Скопировать лог/.test(rep.log), rep.log);
  rec('Сохранить скриншот', /Сохранить скриншот/.test(rep.shot), rep.shot);
  await page.screenshot({ path: 'docs/shots/g85/956x440-ru-report.png' });

  writeFileSync(
    'docs/qa/g85-science-report-ru.json',
    JSON.stringify({ rows, sci, rep, pass: rows.filter((r) => r.status === 'PASS').length, fail: rows.filter((r) => r.status === 'FAIL').length }, null, 2),
  );
  expect(rows.every((r) => r.status === 'PASS')).toBeTruthy();
  await browser.close();
});
