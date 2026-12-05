import { test, expect } from '@playwright/test';
import { mkdirSync, writeFileSync } from 'node:fs';
import { chromium } from '@playwright/test';
import { APP, SWIFT } from './helpers/touch';

/**
 * G136: village panel shows prod.earn wages (ITEMS E08b ask).
 * Emulation 956x440 RU — browser evidence, not a physical phone.
 */
test('G136: village wages from prod.earn', async () => {
  test.setTimeout(180_000);
  mkdirSync('docs/shots/g136', { recursive: true });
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

  const seeded = await page.evaluate(() => {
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
    const npc = st.npcs.find((n: any) => n.villageId === v.id && n.profession === 'lumberjack')
      ?? st.npcs.find((n: any) => n.villageId === v.id);
    if (!npc) return { ok: false, reason: 'no npc' };
    st.market = st.market || {};
    st.market.prod = st.market.prod || { seq: 0, t: st.simTime, jobs: [], box: {} };
    st.market.prod.earn = { ...(st.market.prod.earn || {}), [npc.id]: 7 };
    tf.command({ type: 'openPanel', panel: 'village' });
    return { ok: true, id: npc.id, profession: npc.profession, village: v.id };
  });
  rec('seeded earn', !!seeded.ok, JSON.stringify(seeded));
  await page.waitForTimeout(700);

  const info = await page.evaluate(() => {
    const h = document.querySelector('.v-wages-h') as HTMLElement | null;
    const row = document.querySelector('.v-wages-row') as HTMLElement | null;
    return {
      panel: (window as any).__tf.state.panel,
      title: h?.textContent ?? '',
      count: h?.dataset.vwages ?? '',
      row: row
        ? { id: row.dataset.wid, prof: row.dataset.wprof, coins: row.dataset.wcoins, text: row.textContent }
        : null,
    };
  });
  rec('village open', info.panel === 'village', String(info.panel));
  rec('wages header RU', /Зарплат/i.test(info.title), info.title);
  rec('has wage row', !!info.row && info.row.coins === '7', JSON.stringify(info.row));
  rec('RU profession', /лесоруб|строитель|носильщик|фермер|охотник|каменщик|собиратель|торговец|стражник/i.test(info.row?.text ?? ''), info.row?.text);

  await page.screenshot({ path: 'docs/shots/g136/956x440-ru-village-wages.png' });
  writeFileSync('docs/qa/g136-village-wages.json', JSON.stringify({ rows, info, seeded }, null, 2));
  await browser.close();
  const failed = rows.filter((r) => r.status === 'FAIL');
  expect(failed, failed.map((f) => f.check).join(', ')).toHaveLength(0);
});
