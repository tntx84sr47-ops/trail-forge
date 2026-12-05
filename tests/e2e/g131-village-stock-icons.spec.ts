import { test, expect } from '@playwright/test';
import { mkdirSync, writeFileSync } from 'node:fs';
import { chromium } from '@playwright/test';
import { APP, SWIFT } from './helpers/touch';

/**
 * G131 (WORLD ask): village stock rows show item icons next to names.
 * Emulation 956x440 RU.
 */
test('G131: village stock icons', async () => {
  test.setTimeout(180_000);
  mkdirSync('docs/shots/g131', { recursive: true });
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
  await page.waitForTimeout(1000);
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
    const v = st.villages[0];
    st.selectedVillageId = v.id;
    st.player.position.x = v.center.x;
    st.player.position.z = v.center.z;
    st.player.position.y = tf.game.heightAt(v.center.x, v.center.z) + 1;
    tf.command({ type: 'openPanel', panel: 'village' });
  });
  await page.waitForTimeout(600);

  const info = await page.evaluate(() => {
    const stocks = [...document.querySelectorAll('.v-stock')].map((el) => {
      const ico = el.querySelector('.v-stock-ico');
      const span = el.querySelector('span') as HTMLElement | null;
      return {
        vk: span?.dataset.vk ?? '',
        name: span?.textContent ?? '',
        hasIco: !!(ico && ((ico.querySelector('img') || ico.textContent || '').toString().length > 0)),
      };
    });
    return { open: (window as any).__tf.state.panel, stocks };
  });
  rec('village panel open', info.open === 'village', String(info.open));
  rec('stock rows present', info.stocks.length >= 6, String(info.stocks.length));
  rec('wood row has icon', !!info.stocks.find((s) => s.vk === 'wood' && s.hasIco), JSON.stringify(info.stocks.find((s) => s.vk === 'wood')));
  rec('RU wood name', /дерев/i.test(info.stocks.find((s) => s.vk === 'wood')?.name ?? ''), info.stocks.find((s) => s.vk === 'wood')?.name);
  await page.screenshot({ path: 'docs/shots/g131/956x440-ru-village-stock.png' });

  writeFileSync('docs/qa/g131-village-stock-icons.json', JSON.stringify({ rows, info }, null, 2));
  expect(rows.every((r) => r.status === 'PASS')).toBeTruthy();
  await browser.close();
});
