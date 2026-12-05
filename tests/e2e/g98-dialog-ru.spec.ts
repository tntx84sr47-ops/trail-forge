import { test, expect, chromium } from '@playwright/test';
import { mkdirSync, writeFileSync } from 'node:fs';
import { APP, SWIFT } from './helpers/touch';

/**
 * G98: RU dialog — gone «Собеседник ушёл»; live root opts Торговать/Нанять/…/До свидания.
 * Emulation 956x440 RU.
 */
test('G98: RU dialog panel copy', async () => {
  test.setTimeout(300_000);
  mkdirSync('docs/shots/g98', { recursive: true });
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

  // Empty dialog
  await page.evaluate(() => {
    const tf = (window as any).__tf;
    tf.state.dialog = null;
    tf.command({ type: 'openPanel', panel: 'dialog' });
  });
  await page.waitForTimeout(400);
  const gone = await page.evaluate(() => {
    const root = document.getElementById('panel') || document.querySelector('.panel');
    const h = root?.querySelector('h3')?.textContent ?? '';
    const p = root?.querySelector('p')?.textContent ?? '';
    return { h, p, panel: (window as any).__tf.state.panel };
  });
  rec('panel dialog (gone)', gone.panel === 'dialog');
  rec('Разговор', /Разговор/.test(gone.h), gone.h);
  rec('Собеседник ушёл', /Собеседник ушёл/.test(gone.p), gone.p);
  await page.screenshot({ path: 'docs/shots/g98/956x440-ru-dialog-gone.png' });

  // Live NPC dialog near lakeside elder
  const opened = await page.evaluate(() => {
    const tf = (window as any).__tf;
    if (typeof tf.goVillageCenter === 'function') tf.goVillageCenter('lakeside');
    const st = tf.state;
    const adult =
      st.npcs.find((n: any) => n.role === 'elder') ||
      st.npcs.find((n: any) => n.role !== 'child' && n.profession !== 'child') ||
      st.npcs[0];
    if (!adult) return null;
    st.player.position.x = adult.x;
    st.player.position.z = adult.z;
    if (typeof tf.tick === 'function') tf.tick(0.1);
    tf.command({ type: 'dialogOpen', npcId: adult.id });
    return { id: adult.id, role: adult.role, panel: st.panel, tab: st.dialog?.tab };
  });
  rec('dialogOpen npc', !!opened && opened.panel === 'dialog', JSON.stringify(opened));
  await page.waitForTimeout(600);
  const live = await page.evaluate(() => {
    const root = document.getElementById('panel') || document.querySelector('.panel');
    const h = root?.querySelector('h3')?.textContent ?? '';
    const opts = [...(root?.querySelectorAll('.dlg-opts [data-dt], .dlg-scroll [data-dt]') ?? [])].map((e) => e.textContent ?? '');
    const foot = [...(root?.querySelectorAll('.dlg-foot [data-dt], [data-dt="closed"]') ?? [])].map((e) => e.textContent ?? '');
    const all = [...(root?.querySelectorAll('[data-dt]') ?? [])].map((e) => e.textContent?.trim() ?? '').filter(Boolean);
    return { h, opts, foot, all, panel: (window as any).__tf.state.panel, text: (root?.innerText ?? '').slice(0, 400) };
  });
  rec('panel dialog live', live.panel === 'dialog');
  rec('native role RU', /[А-Яа-яЁё]/.test(live.h), live.h);
  rec('opts RU', ['Торговать', 'Нанять', 'Подарок', 'До свидания'].every((w) => live.all.some((t) => t.includes(w)) || live.text.includes(w)), live.all.join('|') || live.text.slice(0, 200));
  await page.screenshot({ path: 'docs/shots/g98/956x440-ru-dialog-root.png' });

  writeFileSync(
    'docs/qa/g98-dialog-ru.json',
    JSON.stringify({ rows, gone, opened, live, pass: rows.filter((r) => r.status === 'PASS').length, fail: rows.filter((r) => r.status === 'FAIL').length }, null, 2),
  );
  expect(rows.every((r) => r.status === 'PASS')).toBeTruthy();
  await browser.close();
});
