import { test, expect, chromium } from '@playwright/test';
import { mkdirSync, writeFileSync } from 'node:fs';
import { APP, SWIFT, centerOf, tap } from './helpers/touch';

/**
 * G70: RU quest HUD — scene «Дальше»/«Пропустить»; pin «Гл.» + «м».
 * Emulation 956x440 RU. Queues real scene id `pro_arrive`; activates ch3 for pin.
 */
test('G70: RU quest scene and pin copy', async () => {
  test.setTimeout(300_000);
  mkdirSync('docs/shots/g70', { recursive: true });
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
    if (tf.state.story) tf.state.story.card = null;
  });
  const cdp = await context.newCDPSession(page);
  await page.waitForTimeout(400);
  rec('locale RU', (await page.evaluate(() => document.documentElement.lang)) === 'ru');

  await page.evaluate(() => {
    const tf = (window as any).__tf;
    const st = tf.state;
    st.panel = null;
    st.quests = st.quests || { v: 1, done: {}, active: {}, flags: {}, claimed: {}, scenes: [] };
    st.quests.done = { ...(st.quests.done || {}), prologue: 1, ch1_bridge: 1, ch2_net: 1 };
    st.quests.active = { ch3_shrine: { step: 'enter', count: 0, since: st.simTime || 0 } };
    st.quests.scenes = ['pro_arrive'];
    st.panel = null;
    if (!st.players[st.activeId]) {
      st.players[st.activeId] = { id: st.activeId, profile: 'adult', char: 'hero', online: true, host: true };
    } else {
      st.players[st.activeId].online = true;
    }
  });
  await page.waitForTimeout(900);

  const scene = await page.evaluate(() => {
    const card = document.getElementById('q1-scene') as HTMLElement | null;
    if (!card || card.hidden) return { open: false, next: '', skip: '', text: '', who: '' };
    return {
      open: true,
      next: card.querySelector('.q1-next')?.textContent ?? '',
      skip: card.querySelector('[data-q1="skip"]')?.textContent ?? '',
      text: card.querySelector('.q1-text')?.textContent ?? '',
      who: card.querySelector('.q1-who b')?.textContent ?? '',
    };
  });
  rec('scene open', scene.open, scene.text.slice(0, 60));
  if (scene.open) {
    rec('Дальше', /Дальше|^\d+\/\d+$/.test(scene.next), scene.next); // LEAD D-1: a subtitle shows its line counter instead of 'Дальше'
    rec('Пропустить', /Пропустить/.test(scene.skip), scene.skip);
    rec('RU dialog', /[А-Яа-яЁё]/.test(scene.text), scene.text.slice(0, 80));
    await page.screenshot({ path: 'docs/shots/g70/956x440-ru-scene.png' });

    // Skip through so pin can show (panel/scene blocks pin)
    for (let i = 0; i < 8; i++) {
      const open = await page.evaluate(() => {
        const card = document.getElementById('q1-scene') as HTMLElement | null;
        return !!(card && !card.hidden);
      });
      if (!open) break;
      const skip = await page.$('#q1-scene [data-q1="skip"]');
      if (skip) {
        await tap(cdp, await centerOf(page, '#q1-scene [data-q1="skip"]'), 70);
      } else {
        await page.evaluate(() => (document.querySelector('#q1-scene .q1-next') as HTMLElement | null)?.click());
      }
      await page.waitForTimeout(250);
    }
    // drain queue if still holding
    await page.evaluate(() => {
      const st = (window as any).__tf.state;
      st.quests.scenes = [];
      st.panel = null;
      if (st.story) st.story.card = null;
      const card = document.getElementById('q1-scene');
      if (card) card.hidden = true;
    });
    await page.waitForTimeout(700);
  }

  // Ensure pin prerequisites after scene dismiss
  await page.evaluate(() => {
    const st = (window as any).__tf.state;
    st.panel = null;
    st.quests.scenes = [];
    st.quests.active = { ch3_shrine: { step: 'enter', count: 0, since: st.simTime || 0 } };
    delete st.quests.done.ch3_shrine;
  });
  await page.waitForTimeout(800);

  const pin = await page.evaluate(() => {
    const el = document.getElementById('q1-pin') as HTMLElement | null;
    if (!el || el.hidden) return { shown: false, text: '', dist: '', panel: (window as any).__tf.state.panel };
    return {
      shown: true,
      text: el.querySelector('.q1-pin-text')?.textContent ?? '',
      dist: el.querySelector('.q1-pin-dist')?.textContent ?? '',
      panel: (window as any).__tf.state.panel,
    };
  });
  rec('pin shown', pin.shown, `${pin.text.slice(0, 80)} panel=${pin.panel}`);
  if (pin.shown) {
    rec('Гл.', /Гл\./.test(pin.text), pin.text.slice(0, 100));
    rec('м dist', pin.dist === '' || /\d+\s*м/.test(pin.dist), pin.dist || '(no target dist)');
  }
  await page.screenshot({ path: 'docs/shots/g70/956x440-ru-pin.png' });

  // Banner: activate next chapter
  await page.evaluate(() => {
    const st = (window as any).__tf.state;
    st.quests.done = { ...st.quests.done, ch3_shrine: 1 };
    delete st.quests.active.ch3_shrine;
    st.quests.active = { ch4_thorn: { step: 'arrive', count: 0, since: st.simTime || 0 } };
  });
  await page.waitForTimeout(500);
  const banner = await page.evaluate(() => {
    const b = document.getElementById('q1-banner') as HTMLElement | null;
    if (!b || b.hidden) return { shown: false, text: '' };
    return { shown: true, text: b.textContent ?? '' };
  });
  if (banner.shown) {
    rec('banner Глава/новая', /Глава|новая глава|глава пройдена/.test(banner.text), banner.text);
  } else {
    rec('banner optional', true, 'no banner this tick');
  }

  writeFileSync(
    'docs/qa/g70-quest-pin-ru.json',
    JSON.stringify({ rows, pass: rows.filter((r) => r.status === 'PASS').length, fail: rows.filter((r) => r.status === 'FAIL').length }, null, 2),
  );
  expect(rows.every((r) => r.status === 'PASS')).toBeTruthy();
  await browser.close();
});
