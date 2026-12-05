import { test, expect, chromium } from '@playwright/test';
import { mkdirSync, writeFileSync } from 'node:fs';
import { APP, SWIFT, centerOf, tap } from './helpers/touch';

/**
 * G86: RU whatsnew + album + help — «Что нового» / «Альбом» / help.body.
 * Emulation 956x440 RU.
 */
test('G86: RU whatsnew album help copy', async () => {
  test.setTimeout(300_000);
  mkdirSync('docs/shots/g86', { recursive: true });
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

  await page.evaluate(() => (window as any).__tf.command({ type: 'openPanel', panel: 'whatsnew' }));
  await page.waitForTimeout(500);
  const wn = await page.evaluate(() => {
    const root = document.getElementById('panel') || document.querySelector('.panel');
    const h = root?.querySelector('h3')?.textContent ?? '';
    const items = [...(root?.querySelectorAll('.wn li') ?? [])].map((e) => e.textContent ?? '');
    const cyr = items.filter((t) => /[А-Яа-яЁё]/.test(t)).length;
    return { h, n: items.length, cyr, sample: items[0] ?? '' };
  });
  rec('Что нового', /Что нового/.test(wn.h), wn.h);
  rec('changelog RU lines', wn.n === 0 || wn.cyr >= 1, `${wn.cyr}/${wn.n} ${wn.sample.slice(0, 60)}`);
  await page.screenshot({ path: 'docs/shots/g86/956x440-ru-whatsnew.png' });

  await page.evaluate(() => (window as any).__tf.command({ type: 'openPanel', panel: 'album' }));
  await page.waitForTimeout(400);
  const album = await page.evaluate(() => {
    const root = document.getElementById('panel') || document.querySelector('.panel');
    const h = root?.querySelector('h3')?.textContent ?? '';
    const cells = root?.querySelectorAll('.cell').length ?? 0;
    return { h, cells };
  });
  rec('Альбом', /Альбом/.test(album.h), album.h);
  rec('album cells', album.cells >= 1, String(album.cells));
  await page.screenshot({ path: 'docs/shots/g86/956x440-ru-album.png' });

  // Help lives in pause menu #helpBox
  await page.evaluate(() => (window as any).__tf.command({ type: 'openPanel', panel: 'pause' }));
  await page.waitForTimeout(400);
  await tap(cdp, await centerOf(page, '[data-m="help"]'), 80);
  await page.waitForTimeout(400);
  const help = await page.evaluate(() => {
    const box = document.getElementById('helpBox') as HTMLElement | null;
    const text = box?.innerText ?? '';
    const visible = !!box && !box.hidden && getComputedStyle(box).display !== 'none';
    return { shown: visible || /Отлов/.test(text), text: text.slice(0, 200) };
  });
  rec('help shown', help.shown, help.text.slice(0, 40));
  rec('help.body RU', /Отлов|дротик|Семейный режим/.test(help.text), help.text);
  await page.screenshot({ path: 'docs/shots/g86/956x440-ru-help.png' });

  writeFileSync(
    'docs/qa/g86-whatsnew-album-ru.json',
    JSON.stringify({ rows, wn, album, help, pass: rows.filter((r) => r.status === 'PASS').length, fail: rows.filter((r) => r.status === 'FAIL').length }, null, 2),
  );
  expect(rows.every((r) => r.status === 'PASS')).toBeTruthy();
  await browser.close();
});
