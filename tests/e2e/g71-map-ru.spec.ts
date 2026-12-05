import { test, expect, chromium } from '@playwright/test';
import { mkdirSync, writeFileSync } from 'node:fs';
import { APP, SWIFT, centerOf, tap } from './helpers/touch';

/**
 * G71: RU world map v2 — opener aria «Карта мира», title «Карта мира», canvas lang=ru.
 * Emulation 956x440 RU with ?world=2.
 */
test('G71: RU world map title and opener', async () => {
  test.setTimeout(300_000);
  mkdirSync('docs/shots/g71', { recursive: true });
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
  await page.goto(APP + '?gpu=1&world=2', { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => !!(window as any).__tf?.goCamp, null, { timeout: 90_000 });
  await page.waitForTimeout(1500);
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
    st.panel = null;
  });
  await page.addStyleTag({ content: '#q1-scene{display:none!important}' });
  const cdp = await context.newCDPSession(page);
  await page.waitForTimeout(800);
  rec('locale RU', (await page.evaluate(() => document.documentElement.lang)) === 'ru');
  rec('worldV 2', (await page.evaluate(() => (window as any).__tf.state.worldV)) === 2);

  // Wait for map opener over minimap
  await page.waitForFunction(() => {
    const o = document.getElementById('mapV2Open') as HTMLElement | null;
    return !!o && o.style.display === 'block';
  }, null, { timeout: 20_000 }).catch(() => null);

  const aria = await page.evaluate(() => document.getElementById('mapV2Open')?.getAttribute('aria-label') ?? '');
  rec('opener Карта мира', /Карта мира/.test(aria), aria);

  const openTarget = (await page.$('#mapV2Open')) ? '#mapV2Open' : '#minimapWrap';
  await tap(cdp, await centerOf(page, openTarget), 80);
  await page.waitForTimeout(1500);

  const map = await page.evaluate(() => {
    const root = document.getElementById('mapV2') as HTMLElement | null;
    const open = !!(root && !root.hidden);
    const texts = [...(root?.children ?? [])]
      .filter((e) => e.tagName !== 'CANVAS' && e.tagName !== 'BUTTON')
      .map((e) => (e as HTMLElement).textContent?.trim() ?? '');
    const title = texts.find((t) => /Карта|World/i.test(t)) ?? texts[0] ?? '';
    const lang = (document.getElementById('mapV2Canvas') as HTMLCanvasElement | null)?.dataset.lang ?? '';
    return { open, title, texts, lang };
  });
  rec('map open', map.open, map.title);
  rec('Карта мира title', /Карта мира/.test(map.title), map.title);
  rec('canvas lang ru', map.lang === 'ru', map.lang);
  await page.screenshot({ path: 'docs/shots/g71/956x440-ru-map.png' });

  if (map.open) {
    await tap(cdp, await centerOf(page, '#mapV2Close'), 70);
    await page.waitForTimeout(300);
  }

  writeFileSync(
    'docs/qa/g71-map-ru.json',
    JSON.stringify({ rows, map, pass: rows.filter((r) => r.status === 'PASS').length, fail: rows.filter((r) => r.status === 'FAIL').length }, null, 2),
  );
  expect(rows.every((r) => r.status === 'PASS')).toBeTruthy();
  await browser.close();
});
