import { test, expect, chromium } from '@playwright/test';
import { mkdirSync, writeFileSync } from 'node:fs';
import { APP, SWIFT } from './helpers/touch';

/**
 * G91: RU hero — «Ваш персонаж» / Пол·Рост / Мужчина|Женщина / «Готово».
 * Emulation 956x440 RU.
 */
test('G91: RU hero panel copy', async () => {
  test.setTimeout(300_000);
  mkdirSync('docs/shots/g91', { recursive: true });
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

  await page.evaluate(() => (window as any).__tf.command({ type: 'openPanel', panel: 'hero' }));
  await page.waitForTimeout(500);
  const hero = await page.evaluate(() => {
    const root = document.getElementById('panel') || document.querySelector('.panel');
    const h = root?.querySelector('h3')?.textContent ?? '';
    const labels = [...(root?.querySelectorAll('.hp-row label') ?? [])].map((e) => e.textContent ?? '');
    const gender = [...(root?.querySelectorAll('[data-hk="gender"]') ?? [])].map((e) => e.textContent ?? '');
    const done = root?.querySelector('[data-hdone]')?.textContent ?? '';
    return { h, labels, gender, done, panel: (window as any).__tf.state.panel };
  });
  rec('panel hero', hero.panel === 'hero');
  rec('Ваш персонаж', /Ваш персонаж/.test(hero.h), hero.h);
  rec('Пол', hero.labels.some((t) => /Пол/.test(t)), hero.labels.join('|'));
  rec('Рост', hero.labels.some((t) => /Рост/.test(t)), hero.labels.join('|'));
  rec('Телосложение', hero.labels.some((t) => /Телосложение/.test(t)), hero.labels.join('|'));
  rec('Мужчина/Женщина', hero.gender.some((t) => /Мужчина/.test(t)) && hero.gender.some((t) => /Женщина/.test(t)), hero.gender.join('|'));
  rec('Готово', /Готово/.test(hero.done), hero.done);
  await page.screenshot({ path: 'docs/shots/g91/956x440-ru-hero.png' });

  writeFileSync(
    'docs/qa/g91-hero-ru.json',
    JSON.stringify({ rows, hero, pass: rows.filter((r) => r.status === 'PASS').length, fail: rows.filter((r) => r.status === 'FAIL').length }, null, 2),
  );
  expect(rows.every((r) => r.status === 'PASS')).toBeTruthy();
  await browser.close();
});
