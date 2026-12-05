import { test, expect, chromium } from '@playwright/test';
import { mkdirSync, writeFileSync } from 'node:fs';
import { APP, SWIFT } from './helpers/touch';

/**
 * G93: RU village + travel — население/мораль/еда; «Указатель» / «Идти» / locked copy.
 * Emulation 956x440 RU.
 */
test('G93: RU village and travel panel copy', async () => {
  test.setTimeout(300_000);
  mkdirSync('docs/shots/g93', { recursive: true });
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
    if (st.villages?.[0]) st.selectedVillageId = st.villages[0].id;
    // Discover camp only so travel shows locked + go rows
    st.discovered = ['camp'];
  });
  await page.waitForTimeout(400);
  rec('locale RU', (await page.evaluate(() => document.documentElement.lang)) === 'ru');

  await page.evaluate(() => (window as any).__tf.command({ type: 'openPanel', panel: 'village' }));
  await page.waitForTimeout(500);
  const village = await page.evaluate(() => {
    const root = document.getElementById('panel') || document.querySelector('.panel');
    const h = root?.querySelector('h3')?.textContent ?? '';
    const body = root?.innerText ?? '';
    const deliver = root?.querySelector('[data-vd]')?.textContent ?? '';
    const gift = root?.querySelector('[data-vg]')?.textContent ?? '';
    return { h, body: body.slice(0, 500), deliver, gift, panel: (window as any).__tf.state.panel };
  });
  rec('panel village', village.panel === 'village');
  rec('village stats RU', /население|Нет деревни/.test(village.body) && (/мораль|еда|угроз/.test(village.body) || /Нет деревни/.test(village.body)), village.body.slice(0, 200));
  rec('Стройка/Отношения/Журнал', /Стройка|Нет деревни/.test(village.body) && (/Отношения|Журнал|Нет деревни/.test(village.body)), village.body.slice(0, 200));
  rec('deliver/gift RU', /доставить дерево|Нет деревни/.test(village.body) || /доставить/.test(village.deliver), `${village.deliver}|${village.gift}`);
  await page.screenshot({ path: 'docs/shots/g93/956x440-ru-village.png' });

  await page.evaluate(() => (window as any).__tf.command({ type: 'openPanel', panel: 'travel' }));
  await page.waitForTimeout(500);
  const travel = await page.evaluate(() => {
    const root = document.getElementById('panel') || document.querySelector('.panel');
    const h = root?.querySelector('h3')?.textContent ?? '';
    const go = [...(root?.querySelectorAll('[data-travel] i') ?? [])].map((e) => e.textContent ?? '');
    const locked = [...(root?.querySelectorAll('.travel-row.locked span') ?? [])].map((e) => e.textContent ?? '');
    const rowsTxt = [...(root?.querySelectorAll('.travel-row') ?? [])].map((e) => e.textContent ?? '');
    return { h, go, locked, rowsTxt, panel: (window as any).__tf.state.panel };
  });
  rec('panel travel', travel.panel === 'travel');
  rec('Указатель', /Указатель/.test(travel.h), travel.h);
  rec('Идти or locked RU', travel.go.some((t) => /Идти/.test(t)) || travel.locked.some((t) => /Ещё не были|дойдите/.test(t)), JSON.stringify({ go: travel.go, locked: travel.locked }));
  rec('unit м', travel.rowsTxt.some((t) => /\d+\s*м/.test(t)) || travel.locked.length > 0, travel.rowsTxt.slice(0, 3).join('|'));
  await page.screenshot({ path: 'docs/shots/g93/956x440-ru-travel.png' });

  writeFileSync(
    'docs/qa/g93-village-travel-ru.json',
    JSON.stringify({ rows, village, travel, pass: rows.filter((r) => r.status === 'PASS').length, fail: rows.filter((r) => r.status === 'FAIL').length }, null, 2),
  );
  expect(rows.every((r) => r.status === 'PASS')).toBeTruthy();
  await browser.close();
});
