import { test, expect, chromium } from '@playwright/test';
import { mkdirSync, writeFileSync } from 'node:fs';
import { APP, SWIFT } from './helpers/touch';

/**
 * G69: RU build panel — «Постройки целиком» / access «Кто может пользоваться» / «Только я|Семья|Все».
 * Emulation 956x440 RU. Own crate nearby so #w1-access shows.
 */
test('G69: RU build kits and access copy', async () => {
  test.setTimeout(300_000);
  mkdirSync('docs/shots/g69', { recursive: true });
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

  await page.evaluate(() => {
    const tf = (window as any).__tf;
    const st = tf.state;
    const p = st.player.position;
    for (const id of ['wood', 'stone', 'plank', 'rope', 'fiber', 'scrap', 'iron', 'brick', 'clay', 'hide']) {
      st.inventory.push({ id, qty: 200 });
    }
    st.builds = (st.builds || []).filter((b: any) => b.uid !== 'g69crate');
    st.builds.push({
      uid: 'g69crate',
      id: 'crate',
      mat: 'wood',
      x: p.x + 1.0,
      y: p.y,
      z: p.z,
      rot: 0,
      owner: st.activeId,
      access: 'family',
      store: { slots: [] },
    });
    tf.command({ type: 'openPanel', panel: 'build' });
  });
  await page.waitForTimeout(900);

  const kits = await page.evaluate(() => {
    const box = document.getElementById('w1-kits');
    const h = box?.querySelector('h4')?.textContent ?? '';
    const logH = [...(box?.querySelectorAll('h4') ?? [])].map((e) => e.textContent ?? '');
    const note = box?.querySelector('.w1-note')?.textContent ?? '';
    const pcs = box?.querySelector('[data-w1-kit] small')?.textContent ?? '';
    const empty = box?.querySelector('.w1-log .none')?.textContent ?? '';
    return { h, logH, note, pcs, empty };
  });
  rec('Постройки целиком', /Постройки целиком/.test(kits.h), kits.h);
  rec('Кто что делал', kits.logH.some((t) => /Кто что делал/.test(t ?? '')), kits.logH.join('|'));
  rec('Выберите набор', /ыберите (деталь или )?набор/.test(kits.note), kits.note);
  rec('дет.', /дет\./.test(kits.pcs), kits.pcs);
  rec('Пока ничего', /Пока ничего/.test(kits.empty), kits.empty);

  const access = await page.evaluate(() => {
    const box = document.getElementById('w1-access');
    if (!box || box.hidden) return { shown: false, head: '', owner: '', btns: [] as string[] };
    const head = box.querySelector('.w1-acc-head b')?.textContent ?? '';
    const owner = box.querySelector('.w1-acc-head small')?.textContent ?? '';
    const btns = [...box.querySelectorAll('[data-w1-acc]')].map((e) => e.textContent?.trim() ?? '');
    return { shown: true, head, owner, btns };
  });
  rec('access shown', access.shown);
  rec('Кто может пользоваться', /Кто может пользоваться/.test(access.head), access.head);
  rec('Владелец', /Владелец/.test(access.owner), access.owner);
  rec('Только я', access.btns.some((t) => /Только я/.test(t)), access.btns.join('|'));
  rec('Семья', access.btns.some((t) => /Семья/.test(t)), access.btns.join('|'));
  rec('Все', access.btns.some((t) => /Все/.test(t)), access.btns.join('|'));
  await page.screenshot({ path: 'docs/shots/g69/956x440-ru-build.png' });

  writeFileSync(
    'docs/qa/g69-build-ru.json',
    JSON.stringify({ rows, pass: rows.filter((r) => r.status === 'PASS').length, fail: rows.filter((r) => r.status === 'FAIL').length }, null, 2),
  );
  expect(rows.every((r) => r.status === 'PASS')).toBeTruthy();
  await browser.close();
});
