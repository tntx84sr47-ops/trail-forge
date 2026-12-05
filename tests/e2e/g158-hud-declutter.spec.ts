import { test, expect } from '@playwright/test';
import { mkdirSync, writeFileSync } from 'node:fs';
import { chromium } from '@playwright/test';
import { APP, SWIFT } from './helpers/touch';

/**
 * G158: play-mode declutter — gear strip only in Bag; panel hides mount/dock/plate/FPS;
 * chat dock live in play.
 */
test('G158: play chrome declutter + chat dock + bag gear', async () => {
  test.setTimeout(150_000);
  mkdirSync('docs/shots/g158', { recursive: true });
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
  await page.waitForTimeout(600);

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
    st.panel = null;
    st.chatLog = [
      { from: 'Следопыт', text: 'Лагерь чистый', t: Date.now() - 3000 },
      { from: 'Марта', text: 'Возьми топор', t: Date.now() - 2000 },
      { from: 'Адам', text: 'Скакун рядом', t: Date.now() - 1000 },
    ];
    st.inventory.push({ id: 'trail_boots', qty: 1, g: 1, dur: 100, uid: 'e2e158_boots' });
    delete st.equipment.feet;
  });
  await page.waitForTimeout(500);

  const play = await page.evaluate(() => {
    const gear = document.getElementById('tf-gear');
    const dock = document.getElementById('tf-chat-dock');
    const fps = document.querySelector('.fps-chip') as HTMLElement | null;
    const fpsVis = fps ? getComputedStyle(fps).display !== 'none' : false;
    return {
      gearHidden: !gear || gear.hidden || getComputedStyle(gear).display === 'none',
      dockShown: !!dock && !dock.hidden,
      dockText: (dock?.textContent ?? '').slice(0, 80),
      fpsHidden: !fpsVis,
      panelOpen: document.getElementById('hud')?.classList.contains('panel-open') ?? false,
    };
  });
  rec('gear hidden in play', play.gearHidden, JSON.stringify(play));
  rec('chat dock in play', play.dockShown && /Марта|Адам|Чат/.test(play.dockText), play.dockText);
  rec('fps hidden without ?perf', play.fpsHidden, JSON.stringify({ fpsHidden: play.fpsHidden }));

  await page.screenshot({ path: 'docs/shots/g158/play-declutter.png', fullPage: false });
  rec('play screenshot', true, 'docs/shots/g158/play-declutter.png');

  await page.evaluate(() => {
    (window as any).__tf.command({ type: 'openPanel', panel: 'inventory' });
  });
  await page.waitForTimeout(500);

  const bag = await page.evaluate(() => {
    const gear = document.getElementById('tf-gear');
    const dock = document.getElementById('tf-chat-dock');
    const plate = document.getElementById('tf-hero-plate');
    const horse = document.getElementById('tf-horse-aa');
    const near = document.getElementById('tf-near-dock');
    const hud = document.getElementById('hud');
    const gearVis = !!gear && !gear.hidden && getComputedStyle(gear).visibility !== 'hidden';
    const dockVis = dock && !dock.hidden ? getComputedStyle(dock).visibility !== 'hidden' : false;
    const plateVis = plate && !plate.hidden ? getComputedStyle(plate).visibility !== 'hidden' : false;
    const horseVis = horse && !horse.hidden ? getComputedStyle(horse).visibility !== 'hidden' : false;
    const nearVis = near ? getComputedStyle(near).visibility !== 'hidden' : false;
    return {
      panelOpen: !!hud?.classList.contains('panel-open'),
      gearShown: gearVis,
      feet: !!gear?.querySelector('[data-slot="feet"]'),
      dockHidden: !dockVis,
      plateHidden: !plateVis,
      horseHidden: !horseVis,
      nearHidden: !nearVis,
    };
  });
  rec('bag opens panel-open', bag.panelOpen, JSON.stringify(bag));
  rec('gear strip in bag', bag.gearShown && bag.feet, JSON.stringify(bag));
  rec('dock/plate/horse/near hidden under bag', bag.dockHidden && bag.plateHidden && bag.horseHidden && bag.nearHidden, JSON.stringify(bag));

  await page.evaluate(() => {
    (document.querySelector('#tf-gear [data-slot="feet"]') as HTMLElement | null)?.click();
  });
  await page.waitForTimeout(250);
  await page.evaluate(() => {
    (document.querySelector('#tf-gear-sheet [data-wear]') as HTMLElement | null)?.click();
  });
  await page.waitForTimeout(250);
  const worn = await page.evaluate(() => (window as any).__tf.state.equipment?.feet);
  rec('equip from bag strip', worn === 'trail_boots', String(worn));

  await page.screenshot({ path: 'docs/shots/g158/bag-gear.png', fullPage: false });
  rec('bag screenshot', true, 'docs/shots/g158/bag-gear.png');

  writeFileSync(
    'docs/qa/G158-LIVE-HUD-MATRIX.md',
    ['# G158 LIVE HUD MATRIX', '', '| check | status | note |', '|---|---|---|', ...rows.map((r) => `| ${r.check} | ${r.status} | ${r.note ?? ''} |`), ''].join('\n'),
  );

  await browser.close();
  expect(rows.filter((r) => r.status === 'FAIL')).toEqual([]);
});
