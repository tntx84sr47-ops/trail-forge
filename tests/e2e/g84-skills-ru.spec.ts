import { test, expect, chromium } from '@playwright/test';
import { mkdirSync, writeFileSync } from 'node:fs';
import { APP, SWIFT } from './helpers/touch';

/**
 * G84: RU skills panel — «Навыки» / branches / «Забрать все очки назад».
 * Emulation 956x440 RU.
 */
test('G84: RU skills panel copy', async () => {
  test.setTimeout(300_000);
  mkdirSync('docs/shots/g84', { recursive: true });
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

  await page.evaluate(() => (window as any).__tf.command({ type: 'openPanel', panel: 'skills' }));
  await page.waitForTimeout(500);

  const panel = await page.evaluate(() => {
    const root = document.getElementById('panel') || document.querySelector('.panel');
    const h = root?.querySelector('h3')?.textContent ?? '';
    const points = root?.querySelector('.skill-points')?.textContent ?? '';
    const branches = [...(root?.querySelectorAll('.skill-card b') ?? [])].map((e) => e.textContent ?? '');
    const reset = root?.querySelector('.skill-reset')?.textContent ?? '';
    const fam = root?.querySelector('.skill-family b')?.textContent ?? '';
    return { h, points, branches, reset, fam, panel: (window as any).__tf.state.panel };
  });
  rec('panel skills', panel.panel === 'skills');
  rec('Навыки title', /Навыки/.test(panel.h), panel.h);
  rec('Свободных очков', /Свободных очков/.test(panel.points), panel.points);
  rec('Строитель', panel.branches.some((t) => /Строитель/.test(t)), panel.branches.join('|'));
  rec('Следопыт', panel.branches.some((t) => /Следопыт/.test(t)), panel.branches.join('|'));
  rec('Торговец', panel.branches.some((t) => /Торговец/.test(t)), panel.branches.join('|'));
  rec('Фермер', panel.branches.some((t) => /Фермер/.test(t)), panel.branches.join('|'));
  rec('Бонусы семьи', /Бонусы семьи/.test(panel.fam), panel.fam);
  rec('Забрать все очки', /Забрать все очки/.test(panel.reset), panel.reset);
  await page.screenshot({ path: 'docs/shots/g84/956x440-ru-skills.png' });

  writeFileSync(
    'docs/qa/g84-skills-ru.json',
    JSON.stringify({ rows, panel, pass: rows.filter((r) => r.status === 'PASS').length, fail: rows.filter((r) => r.status === 'FAIL').length }, null, 2),
  );
  expect(rows.every((r) => r.status === 'PASS')).toBeTruthy();
  await browser.close();
});
