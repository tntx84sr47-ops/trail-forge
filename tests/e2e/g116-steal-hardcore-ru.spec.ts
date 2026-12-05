import { test, expect, chromium } from '@playwright/test';
import { mkdirSync, writeFileSync } from 'node:fs';
import { APP, SWIFT, centerOf, tap } from './helpers/touch';

/**
 * G116: RU steal sheet — badge/note «Хардкор» (not English Hardcore).
 * Emulation 956x440 RU.
 */
test('G116: RU steal Hardcore → Хардкор', async () => {
  test.setTimeout(300_000);
  mkdirSync('docs/shots/g116', { recursive: true });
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
    const g = tf.game ?? (window as any).__TF.game;
    st.familyMode = false;
    st.parental.hardcoreUnlocked = true;
    st.parental.profile = 'adult';
    if (st.players[st.activeId]) st.players[st.activeId].profile = 'adult';
    g.addPlayer('p2', { profile: 'adult', char: 'hero' });
    const sl = st.slices.p2!;
    sl.player.position.x = st.player.position.x + 1.4;
    sl.player.position.z = st.player.position.z;
    sl.player.position.y = g.heightAt(sl.player.position.x, sl.player.position.z) + 1;
    st.market.packs = {
      p2: { uid: 'K-g116', key: 'wood', qty: 8, from: 'lakeside', paid: 6, t0: st.simTime },
    };
  });
  await page.waitForTimeout(700);
  const cdp = await context.newCDPSession(page);
  rec('locale RU', (await page.evaluate(() => document.documentElement.lang)) === 'ru');

  const chip = await page
    .waitForSelector('#tf-steal-chip', { state: 'visible', timeout: 20_000 })
    .then(() => true)
    .catch(() => false);
  rec('steal chip', chip);
  if (!chip) {
    writeFileSync('docs/qa/g116-steal-hardcore-ru.json', JSON.stringify({ rows }, null, 2));
    await browser.close();
    expect(false).toBeTruthy();
    return;
  }
  await tap(cdp, await centerOf(page, '#tf-steal-chip'), 80);
  await page.waitForTimeout(400);

  const sheet = await page.evaluate(() => {
    const root = document.querySelector('#tf-steal:not([hidden])');
    const badge = root?.querySelector('.tf-steal-head span')?.textContent ?? '';
    const note = root?.querySelector('.tf-steal-note')?.textContent ?? '';
    const h = root?.querySelector('h3')?.textContent ?? '';
    return { open: !!root, badge, note, h };
  });
  rec('sheet open', sheet.open);
  rec('title Отобрать тюк', /Отобрать тюк/.test(sheet.h), sheet.h);
  rec('badge Хардкор', sheet.badge.trim() === 'Хардкор', sheet.badge);
  rec('note Только Хардкор', /Только Хардкор/.test(sheet.note) && !/\bHardcore\b/.test(sheet.note), sheet.note);
  await page.screenshot({ path: 'docs/shots/g116/956x440-ru-steal-hardcore.png' });

  writeFileSync('docs/qa/g116-steal-hardcore-ru.json', JSON.stringify({ rows, sheet }, null, 2));
  await browser.close();
  const failed = rows.filter((r) => r.status === 'FAIL');
  expect(failed, failed.map((f) => f.check).join(', ')).toHaveLength(0);
});
