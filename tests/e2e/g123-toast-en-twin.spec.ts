import { test, expect, chromium } from '@playwright/test';
import { mkdirSync, writeFileSync, readFileSync } from 'node:fs';
import { APP, SWIFT } from './helpers/touch';

/**
 * G123: EN twin of the toast preview gate — every toast.* key in EN must resolve
 * (no raw key echo) and must not contain Cyrillic letters.
 */
const cyr = (s: string) => s.match(/[\u0400-\u04FF]{2,}/g) ?? [];

test('G123: EN toast.* preview — no raw keys, no Cyrillic', async () => {
  test.setTimeout(300_000);
  mkdirSync('docs/shots/g123', { recursive: true });
  mkdirSync('docs/qa', { recursive: true });
  const rows: { check: string; status: string; note?: string }[] = [];
  const rec = (check: string, ok: boolean, note?: string) => {
    rows.push({ check, status: ok ? 'PASS' : 'FAIL', note });
    console.log(`${ok ? 'PASS' : 'FAIL'} ${check}${note ? ' :: ' + note : ''}`);
  };

  const toastKeys = Object.keys(JSON.parse(readFileSync('client/src/i18n/en.json', 'utf8')) as Record<string, string>).filter(
    (k) => k.startsWith('toast.') && !k.endsWith('.kid'),
  );

  const browser = await chromium.launch({ headless: true, args: SWIFT });
  const context = await browser.newContext({ viewport: { width: 956, height: 440 }, hasTouch: true, isMobile: true });
  await context.addInitScript(() => {
    try {
      localStorage.setItem('tf.locale', 'en');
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
    const tf = (window as any).__tf;
    tf.command({ type: 'setQuality', q: 'low' });
    tf.goCamp();
    document.getElementById('tutSkip')?.click();
    if (tf.state.quests?.scenes) tf.state.quests.scenes.length = 0;
    if (tf.state.story) tf.state.story.card = null;
  });
  await page.waitForFunction(() => !!(window as any).__tfToastLog, null, { timeout: 15_000 });
  rec('locale EN', (await page.evaluate(() => document.documentElement.lang)) === 'en');

  const preview = await page.evaluate((keys: string[]) => {
    const api = (window as any).__tfToastLog;
    const missing: string[] = [];
    const cyrillic: string[] = [];
    for (const k of keys) {
      const text = api.preview(k) as string;
      if (!text || text === k) missing.push(k);
      else if (/[\u0400-\u04FF]{2,}/.test(text)) cyrillic.push(`${k}: ${text.slice(0, 40)}`);
    }
    return { n: keys.length, missing, cyrillic };
  }, toastKeys);

  rec(`preview ${preview.n} toast.* keys`, preview.missing.length === 0, preview.missing.slice(0, 8).join(', '));
  rec('no Cyrillic in EN toasts', preview.cyrillic.length === 0, preview.cyrillic.slice(0, 8).join(' | '));

  // Live: family-safe toast in EN lands in the log
  await page.evaluate(() => {
    (window as any).__tfToastLog.clear();
    const tf = (window as any).__tf;
    const st = tf.state;
    st.familyMode = true;
    st.hotbar = ['axe', null, null, null, null]; // COMBAT RANGED-1: the sling is allowed in Family now; the axe still gets the family-safe toast
    st.hotbarIndex = 0;
    tf.command({ type: 'fire' });
  });
  await page.waitForTimeout(700);
  const entries = await page.evaluate(() => (window as any).__tfToastLog.entries.map((e: { text: string }) => e.text));
  const joined = entries.join('\n');
  rec('live EN toast logged', entries.length >= 1, joined.slice(0, 120));
  rec('live EN toast no Cyrillic', cyr(joined).length === 0, joined.slice(0, 80));

  await page.screenshot({ path: 'docs/shots/g123/956x440-en-toast-twin.png' });
  writeFileSync('docs/qa/g123-toast-en-twin.json', JSON.stringify({ rows, preview, entries }, null, 2));
  await browser.close();
  const failed = rows.filter((r) => r.status === 'FAIL');
  expect(failed, failed.map((f) => `${f.check}: ${f.note}`).join('\n')).toHaveLength(0);
});
