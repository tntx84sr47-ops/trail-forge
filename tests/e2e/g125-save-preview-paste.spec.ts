import { test, expect } from '@playwright/test';
import { mkdirSync, writeFileSync } from 'node:fs';
import { launch, tap, centerOf } from './helpers/touch';

/**
 * G125: save box shows a short preview (first 60 chars + length), Copy still pastes the full code;
 * Paste save code button appears next to Load from code (WORLD L12 ask).
 */
test('G125: save code preview + Paste button', async () => {
  test.setTimeout(240_000);
  mkdirSync('docs/shots/g125', { recursive: true });
  mkdirSync('docs/qa', { recursive: true });
  const rows: { check: string; status: string; note?: string }[] = [];
  const rec = (check: string, ok: boolean, note?: string) => {
    rows.push({ check, status: ok ? 'PASS' : 'FAIL', note });
    console.log(`${ok ? 'PASS' : 'FAIL'} ${check}${note ? ' :: ' + note : ''}`);
  };

  const { browser, page, cdp } = await launch({ width: 956, height: 440 });
  await page.evaluate(() => {
    document.getElementById('tutSkip')?.click();
    (window as any).__copied = '';
    Object.defineProperty(navigator, 'clipboard', {
      configurable: true,
      value: {
        writeText: async (s: string) => void ((window as any).__copied = s),
        readText: async () => (window as any).__copied || '',
      },
    });
  });
  await page.waitForTimeout(500);

  await tap(cdp, await centerOf(page, '[data-act="menu"]'), 70);
  await page.waitForSelector('#menu [data-m="save"]');
  await page.evaluate(() => document.querySelector('#menu [data-m="save"]')!.scrollIntoView({ block: 'center' }));
  await page.waitForTimeout(300);
  await tap(cdp, await centerOf(page, '#menu [data-m="save"]'), 70);
  // Same as world-l12: Copy button proves Export save ran
  await page.waitForSelector('#menu [data-copy-save]', { timeout: 15_000 });
  await page.waitForTimeout(500);

  const preview = await page.evaluate(() => {
    const box = document.querySelector('#menu #saveBox') as HTMLElement;
    const full = (window as any).__tf.game.state.saveCode as string;
    return {
      hidden: !!box?.hidden,
      text: box?.textContent ?? '',
      fullLen: full.length,
      starts: full.slice(0, 60),
    };
  });
  rec('save box visible', !preview.hidden, JSON.stringify({ hidden: preview.hidden, len: preview.text.length }));
  rec('save code long enough', preview.fullLen > 60, String(preview.fullLen));
  rec('preview short', preview.text.length < preview.fullLen && preview.text.length < 100, preview.text);
  rec('preview starts with code', preview.text.startsWith(preview.starts), preview.text.slice(0, 70));
  rec('preview shows length', preview.text.includes(String(preview.fullLen)) && /…|\.\.\./.test(preview.text), preview.text);

  await page.evaluate(() => document.querySelector('#menu [data-copy-save]')!.scrollIntoView({ block: 'center' }));
  await tap(cdp, await centerOf(page, '#menu [data-copy-save]'), 70);
  await expect.poll(() => page.evaluate(() => ((window as any).__copied as string).length)).toBeGreaterThan(1000);
  const copyOk = await page.evaluate(() => (window as any).__copied === (window as any).__tf.game.state.saveCode);
  rec('Copy still full code', copyOk);

  const paste = (await page.locator('#menu [data-paste-save]').count()) > 0;
  rec('Paste button present', paste);

  await page.screenshot({ path: 'docs/shots/g125/956x440-save-preview.png' });
  writeFileSync('docs/qa/g125-save-preview.json', JSON.stringify({ rows, preview }, null, 2));
  await browser.close();
  const failed = rows.filter((r) => r.status === 'FAIL');
  expect(failed, failed.map((f) => f.check).join(', ')).toHaveLength(0);
});
