import { test, expect, chromium } from '@playwright/test';
import { mkdirSync, writeFileSync, readFileSync } from 'node:fs';
import { APP, SWIFT } from './helpers/touch';

/**
 * G121: toast RU sweep via `__tfToastLog` (WORLD ask). Live toasts from real commands
 * + preview of every toast.* key in ru.json — no English word of 3+ letters (same allow-list as world-ru-sweep).
 */
const ALLOWED = /^(PIN|HP|RU|EN|OK|FPS|III|II|IV|PvP|dev|LP)$/;
const latin = (s: string) =>
  (s.replace(/\{[^}]*\}/g, '').match(/\b[A-Za-z]{3,}\b/g) ?? []).filter((w) => !ALLOWED.test(w));

test('G121: RU toast log + toast.* preview has no English words', async () => {
  test.setTimeout(300_000);
  mkdirSync('docs/shots/g121', { recursive: true });
  mkdirSync('docs/qa', { recursive: true });
  const rows: { check: string; status: string; note?: string }[] = [];
  const rec = (check: string, ok: boolean, note?: string) => {
    rows.push({ check, status: ok ? 'PASS' : 'FAIL', note });
    console.log(`${ok ? 'PASS' : 'FAIL'} ${check}${note ? ' :: ' + note : ''}`);
  };

  const toastKeys = Object.keys(JSON.parse(readFileSync('client/src/i18n/ru.json', 'utf8')) as Record<string, string>).filter(
    (k) => k.startsWith('toast.') && !k.endsWith('.kid'),
  );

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
  await page.waitForFunction(() => !!(window as any).__tfToastLog, null, { timeout: 15_000 });
  rec('locale RU', (await page.evaluate(() => document.documentElement.lang)) === 'ru');
  rec('__tfToastLog mounted', true);

  // Live toasts from real commands
  await page.evaluate(() => (window as any).__tfToastLog.clear());
  const live = await page.evaluate(() => {
    const tf = (window as any).__tf;
    const st = tf.state;
    const [a, b] = st.villages;
    st.player.position.x = a.center.x;
    st.player.position.z = a.center.z;
    st.player.position.y = tf.game.heightAt(a.center.x, a.center.z) + 1;
    st.coins = 200;
    st.inventory = [{ id: 'wood', qty: 40 }];
    tf.command({ type: 'frPost', from: a.id, dest: b.id, item: 'wood', qty: 30, pay: 12, col: 0, txId: 'g121-fr-1' });
    const id = st.market?.fr?.jobs?.[0]?.id;
    if (id) tf.command({ type: 'frCancel', id, txId: 'g121-fr-2' });
    // bag full
    st.inventory = Array.from({ length: 40 }, (_, i) => ({ id: 'wood', qty: 1, uid: `g121-${i}` }));
    tf.command({ type: 'gatherDrop', id: 'nope' });
    // family-safe refuse
    st.familyMode = true;
    st.childMode = false;
    st.hotbar = ['sling', null, null, null, null];
    st.hotbarIndex = 0;
    tf.command({ type: 'fire' });
    return { jobs: st.market?.fr?.jobs?.length ?? -1 };
  });
  await page.waitForTimeout(900);
  const entries = await page.evaluate(() => (window as any).__tfToastLog.entries.map((e: { text: string; src: string }) => e));
  rec('live toast entries', entries.length >= 1, JSON.stringify({ live, n: entries.length, sample: entries.slice(0, 6) }));
  const liveBad = entries.flatMap((e: { text: string }) => latin(e.text).map((w) => `${w} «${e.text.slice(0, 60)}»`));
  rec('live toasts no English', liveBad.length === 0, liveBad.slice(0, 8).join('; '));

  // Preview every toast.* key through live i18n
  const previewBad = await page.evaluate((keys: string[]) => {
    const api = (window as any).__tfToastLog;
    const bad: string[] = [];
    for (const k of keys) {
      const text = api.preview(k);
      if (!text || text === k) {
        bad.push(`missing:${k}`);
        continue;
      }
      const words = (text.replace(/\{[^}]*\}/g, '').match(/\b[A-Za-z]{3,}\b/g) ?? []).filter(
        (w: string) => !/^(PIN|HP|RU|EN|OK|FPS|III|II|IV|PvP|dev|LP)$/.test(w),
      );
      if (words.length) bad.push(`${k}: ${words.join(',')} «${text.slice(0, 50)}»`);
    }
    return { n: keys.length, bad };
  }, toastKeys);
  rec(`preview ${previewBad.n} toast.* keys`, previewBad.bad.length === 0, previewBad.bad.slice(0, 10).join(' | '));

  await page.screenshot({ path: 'docs/shots/g121/956x440-ru-toast-log.png' });
  writeFileSync(
    'docs/qa/g121-toast-ru-sweep.json',
    JSON.stringify({ rows, entries, previewBad: previewBad.bad.slice(0, 20), toastKeys: toastKeys.length }, null, 2),
  );
  await browser.close();
  const failed = rows.filter((r) => r.status === 'FAIL');
  expect(failed, failed.map((f) => `${f.check}: ${f.note}`).join('\n')).toHaveLength(0);
});
