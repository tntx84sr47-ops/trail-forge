import { test, expect } from '@playwright/test';
import { mkdirSync, writeFileSync } from 'node:fs';
import { centerOf, launch, tap } from './helpers/touch';

/**
 * G128 (WORLD G47 ask): trade-bar footer reads «you give N · ask M» / «вы даёте N · просите M»
 * instead of «51.2 ↔ 2.7». Emulation 956x440 RU.
 */
test('G128: barter footer give/ask copy', async () => {
  test.setTimeout(300_000);
  mkdirSync('docs/shots/g128', { recursive: true });
  mkdirSync('docs/qa', { recursive: true });
  const rows: { check: string; status: string; note?: string }[] = [];
  const rec = (check: string, ok: boolean, note?: string) => {
    rows.push({ check, status: ok ? 'PASS' : 'FAIL', note });
    console.log(`${ok ? 'PASS' : 'FAIL'} ${check}${note ? ' :: ' + note : ''}`);
  };

  const { browser, page, cdp } = await launch({ width: 956, height: 440 });
  await page.evaluate(() => {
    document.getElementById('tutSkip')?.click();
    setInterval(() => document.querySelectorAll('.q1-scene,.q1-foot').forEach((e) => e.remove()), 150);
  });
  await page.waitForTimeout(400);

  // force RU
  const lang = (await page.evaluate(() => document.querySelector('[data-act="lang"]')?.textContent ?? '')).trim().toLowerCase();
  if (lang !== 'ru') {
    await tap(cdp, await centerOf(page, '[data-act="lang"]'), 70);
    await page.waitForTimeout(400);
  }

  await page.evaluate(() => {
    const tf = (window as any).__tf;
    tf.goVillageCenter('lakeside');
    const n = tf.game.state.npcs.find(
      (x: any) =>
        !x.hostile &&
        x.role !== 'child' &&
        x.role !== 'elder' &&
        x.profession !== 'child' &&
        x.profession !== 'elder' &&
        x.villageId === 'lakeside',
    );
    (window as any).__npcId = n?.id;
  });

  let opened = false;
  for (let i = 0; i < 8 && !opened; i++) {
    await page.evaluate(() => {
      const tf = (window as any).__tf;
      tf.command({ type: 'openPanel', panel: null });
      const st = tf.game.state;
      st.inventory = [
        { id: 'wood', qty: 40 },
        { id: 'stone', qty: 40 },
      ];
      const v = st.villages.find((x: any) => x.id === 'lakeside');
      if (v) for (const k of ['wood', 'stone', 'fiber', 'food', 'hide', 'tools', 'goods']) v.stock[k] = Math.max(v.stock[k] ?? 0, 80);
      const n = st.npcs.find((x: any) => x.id === (window as any).__npcId);
      if (n) {
        st.player.position.x = n.x + 1.6;
        st.player.position.z = n.z;
        st.player.position.y = tf.game.heightAt(n.x, n.z) + 1;
      }
    });
    await page.waitForTimeout(250);
    await tap(cdp, await centerOf(page, '[data-btn="action"]'), 80);
    await page.waitForTimeout(350);
    opened = await page.evaluate(() => (window as any).__tf.state.panel === 'dialog');
  }
  rec('dialog opens', opened);
  if (!opened) {
    writeFileSync('docs/qa/g128-barter-footer.json', JSON.stringify({ rows }, null, 2));
    await browser.close();
    expect(false).toBeTruthy();
    return;
  }

  await page.evaluate((s) => document.querySelector(s)?.scrollIntoView({ block: 'center' }), '.dlg-opts [data-dt="trade"]');
  await tap(cdp, await centerOf(page, '.dlg-opts [data-dt="trade"]'), 70);
  await page.waitForTimeout(500);

  await page.evaluate(() => {
    const tf = (window as any).__tf;
    tf.command({ type: 'dialogTradeSet', side: 'give', itemId: 'wood', qty: 10 });
    tf.command({ type: 'dialogTradeSet', side: 'take', itemId: 'stone', qty: 2 });
  });
  await page.waitForTimeout(400);

  const foot = await page.evaluate(() => {
    const el = document.querySelector('[data-barter-footer="1"]') as HTMLElement | null;
    return { text: el?.textContent ?? '', values: el?.dataset.barterValues ?? '' };
  });
  rec('footer visible', !!foot.text, JSON.stringify(foot));
  rec('RU give/ask wording', /вы даёте\s+\d+/.test(foot.text) && /просите\s+\d+/.test(foot.text), foot.text);
  rec('no raw ↔ decimal pair as primary', !/^\d+\.\d+\s*↔\s*\d+\.\d+$/.test(foot.text.trim()), foot.text);
  await page.screenshot({ path: 'docs/shots/g128/956x440-ru-barter-footer.png' });

  writeFileSync(
    'docs/qa/g128-barter-footer.json',
    JSON.stringify({ rows, foot, pass: rows.filter((r) => r.status === 'PASS').length }, null, 2),
  );
  expect(rows.every((r) => r.status === 'PASS')).toBeTruthy();
  await browser.close();
});
