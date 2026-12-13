import { test, expect, chromium } from '@playwright/test';
import path from 'node:path';
import { APP, SWIFT, centerOf, launch, tap } from './helpers/touch';

type Tf = {
  command: (c: unknown) => void;
  state: Record<string, any>;
  goCamp: () => void;
  sceneInfo: () => Record<string, any>;
};
declare global {
  interface Window {
    __tf: Tf;
  }
}

const PORT = { width: 390, height: 844 };
const shot = (name: string) => path.resolve(`docs/shots/R9-${name}.png`);

test('R9.1: loading picture is shown first, then fades away; title/menu use painted backgrounds', async () => {
  test.setTimeout(180_000);
  const browser = await chromium.launch({ headless: true, args: SWIFT });
  const ctx = await browser.newContext({ viewport: PORT, hasTouch: true, isMobile: true });
  const page = await ctx.newPage();
  await page.addInitScript(() => {
    (window as unknown as { __tfHoldBoot: boolean }).__tfHoldBoot = true;
    const st = document.createElement('style');
    st.textContent = '#rotateGate{display:none !important}';
    document.addEventListener('DOMContentLoaded', () => document.head.append(st));
  });
  await page.goto(APP + '?gpu=1', { waitUntil: 'commit' });
  await page.waitForSelector('#boot', { timeout: 20_000 });
  const bg = await page.evaluate(() => getComputedStyle(document.getElementById('boot')!).backgroundImage);
  expect(bg).toMatch(/assets\/screens\/loading_(lake_sunset|camp_night|forest_dawn)\.jpg/);
  await page.waitForTimeout(300);
  await page.screenshot({ path: shot('loading-port') });
  await page.evaluate(() => ((window as unknown as { __tfHoldBoot: boolean }).__tfHoldBoot = false));
  await page.waitForFunction(() => !document.getElementById('boot'), null, { timeout: 120_000 });

  await page.waitForFunction(() => !!(window as unknown as { __tf?: { goCamp?: unknown } }).__tf?.goCamp, null, { timeout: 60_000 });
  const cdp = await ctx.newCDPSession(page);
  await page.evaluate(() => {
    document.getElementById('hud')?.classList.remove('portrait-blocked');
    window.__tf.goCamp();
  });
  const menuBtn = await centerOf(page, '[data-act="menu"]');
  await tap(cdp, menuBtn);
  await page.waitForSelector('.menu.paused', { timeout: 30_000 });
  const paused = await page.evaluate(() => getComputedStyle(document.querySelector('.menu')!).backgroundImage);
  expect(paused).toContain('menu_background.jpg');
  await page.waitForTimeout(800);
  await page.screenshot({ path: shot('menu-port') });

  await page.evaluate(() => window.__tf.command({ type: 'openPanel', panel: 'menu' }));
  await page.waitForSelector('.menu.title', { timeout: 30_000 });
  const title = await page.evaluate(() => getComputedStyle(document.querySelector('.menu')!).backgroundImage);
  expect(title).toContain('title_background.jpg');
  await page.waitForTimeout(800);
  await page.screenshot({ path: shot('title-port') });
  await page.setViewportSize({ width: 844, height: 390 });
  await page.waitForTimeout(800);
  await page.screenshot({ path: shot('title-land') });
  await page.evaluate(() => window.__tf.command({ type: 'openPanel', panel: 'pause' }));
  await page.waitForSelector('.menu.paused', { timeout: 30_000 });
  await page.waitForTimeout(800);
  await page.screenshot({ path: shot('menu-land') });
  await browser.close();
});

test('R9.2: painted sky blends by time of day and weather (GPU path, 390x844)', async () => {
  test.setTimeout(300_000);
  const { browser, page } = await launch(PORT, '?gpu=1');
  await page.evaluate(() => {
    window.__tf.command({ type: 'setQuality', q: 'high' });
    for (const id of ['hud', 'tutorial', 'tfThought']) {
      const el = document.getElementById(id);
      if (el) el.style.display = 'none';
    }
    window.__tf.goCamp();
    window.__tf.state.weather = 'clear';
  });
  // ==== LIVEOPS ==== E2E-RED-DIG: the five sky panoramas load in the background (8–12 s here on SwiftShader); the
  // cases below check the blend, not the load time, so wait for them first.
  await page.waitForFunction(() => window.__tf.sceneInfo().skyPanorama === true, null, { timeout: 40_000 }); // ==== LIVEOPS ====
  const cases: [string, number, string, number][] = [
    ['sky-noon', 0.45, 'clear', -0.5],
    ['sky-sunset', 0.72, 'clear', -0.5],
    ['sky-dawn', 0.28, 'clear', -0.5],
    ['sky-night', 0.97, 'clear', -0.5],
    ['sky-storm', 0.45, 'storm', -0.5],
  ];
  for (const [name, tod, weather, pitch] of cases) {
    await page.evaluate(
      ([t, w, p]) => {
        window.__tf.command({ type: 'setQuality', q: 'high' });
        window.__tf.state.timeOfDay = t;
        window.__tf.state.weather = w;
        window.__tf.command({ type: 'look', yaw: 3.1, pitch: p });
      },
      [tod, weather, pitch] as [number, string, number],
    );
    await page.waitForTimeout(weather === 'storm' ? 9000 : 5000);
    const info = await page.evaluate(() => window.__tf.sceneInfo());
    expect(info.skyPanorama, `${name}: painted sky active`).toBe(true);
    await page.screenshot({ path: shot(name + '-port') });
  }
  await browser.close();
});

test('R9.3: real taps on a tree and a craft queue play the painted effect ribbons (<=40 live), contact sheet 390x844', async () => {
  test.setTimeout(240_000);
  const { browser, page, cdp } = await launch(PORT, '?gpu=1');
  // ==== LIVEOPS ==== E2E-RED-DIG: in portrait (blocked by the rotate gate in the game) the prologue card and quest pin cover Action and the
  // QA button (12-06) covers craft; both came after R9. Hidden here, as b1-dungeon hides the card.
  await page.addStyleTag({ content: '.q1-scene,.q1-pin,#qaBtn{display:none!important}' }); // ==== LIVEOPS ====
  await page.evaluate(() => {
    const tf = (window as any).__tf;
    tf.command({ type: 'openPanel', panel: null });
    const st = tf.game.state;
    const tree = st.resources.find((r: any) => r.kind === 'tree' && r.hp > 0);
    st.player.position.x = tree.x + 1.2;
    st.player.position.z = tree.z;
    st.player.yaw = Math.atan2(tree.x - st.player.position.x, tree.z - st.player.position.z);
    st.hotbar = ['axe', 'pick', 'sickle', null, null, null];
    st.hotbarIndex = 0;
  });
  await page.waitForFunction(() => (window as any).__tf.fxStats().strips.ready, null, { timeout: 30_000 });
  const btn = await centerOf(page, '[data-btn="action"]');
  for (let i = 0; i < 3; i++) {
    await tap(cdp, btn, 1600); // ==== LIVEOPS ==== E2E-RED-DIG: gathering is a hold now (work ends 0.35 s after release; a hit lands at the cycle end)
    await page.waitForTimeout(900);
  }
  let fx = await page.evaluate(() => (window as any).__tf.fxStats().strips);
  expect(fx.byName.wood_chips, 'wood chips ribbon on tree hits').toBeGreaterThanOrEqual(1);
  expect(fx.byName.leaves_chop, 'leaves ribbon on tree hits').toBeGreaterThanOrEqual(1);

  await page.evaluate(() => {
    const tf = (window as any).__tf;
    const st = tf.game.state;
    st.inventory = [{ id: 'wood', qty: 6 }];
    tf.command({ type: 'craftQueue', recipeId: 'craft_plank', qty: 2 });
  });
  await page.waitForFunction(() => (window as any).__tf.fxStats().strips.byName.craft_golden_burst >= 1, null, { timeout: 40_000 });
  fx = await page.evaluate(() => (window as any).__tf.fxStats().strips);
  expect(fx.byName.craft_sparks, 'sparks on craft strokes').toBeGreaterThanOrEqual(1);

  // contact sheet: every ribbon in front of the camera, and the 40-sprite cap
  const peak = await page.evaluate(async () => {
    const tf = (window as any).__tf;
    tf.goCamp();
    for (const id of ['tutorial', 'tfThought']) document.getElementById(id)?.style.setProperty('display', 'none');
    await new Promise((r) => setTimeout(r, 1500));
    const p = tf.game.state.player.position;
    const names = ['craft_sparks', 'craft_golden_burst', 'footstep_dust', 'water_splash', 'wood_chips', 'leaves_chop', 'stone_chips', 'level_up_ring', 'scare_lines', 'capture_success', 'dart_hit'];
    for (let n = 0; n < 60; n++) {
      const a = (n / 60) * Math.PI * 2;
      tf.spawnStrip(names[n % names.length], p.x + Math.cos(a) * 2.5, p.y + 1 + (n % 4) * 0.4, p.z + Math.sin(a) * 2.5);
      await new Promise((r) => setTimeout(r, 70));
    }
    return tf.fxStats().strips.active as number;
  });
  expect(peak).toBeLessThanOrEqual(40);
  await page.screenshot({ path: shot('fx-port') });
  await browser.close();
});

test('R9.4: placeable recipes show the painted building (card + tile), the queue shows the half-built frame, build menu has pictures (390x844)', async () => {
  test.setTimeout(240_000);
  const { browser, page, cdp } = await launch(PORT, '?gpu=1');
  // ==== LIVEOPS ==== E2E-RED-DIG: in portrait (blocked by the rotate gate in the game) the prologue card and quest pin cover Action and the
  // QA button (12-06) covers craft; both came after R9. Hidden here, as b1-dungeon hides the card.
  await page.addStyleTag({ content: '.q1-scene,.q1-pin,#qaBtn{display:none!important}' }); // ==== LIVEOPS ====
  await page.evaluate(() => {
    const tf = (window as any).__tf;
    const st = tf.game.state;
    st.inventory = [
      { id: 'wood', qty: 99 },
      { id: 'stone', qty: 99 },
      { id: 'plank', qty: 99 },
      { id: 'fiber', qty: 99 },
      { id: 'rope', qty: 20 },
      { id: 'brick', qty: 40 },
      { id: 'ingot', qty: 20 },
      { id: 'scrap', qty: 20 },
      { id: 'leather', qty: 10 },
    ];
    tf.command({ type: 'openPanel', panel: null });
    for (const id of ['tutorial', 'tfThought']) document.getElementById(id)?.style.setProperty('display', 'none');
  });
  await page.waitForTimeout(600);
  await tap(cdp, await centerOf(page, '[data-act="craft"]'));
  await page.waitForSelector('.craft-sheet .cs-tile', { timeout: 30_000 });
  await page.evaluate(() => document.querySelector('[data-ctab="build"]')?.scrollIntoView({ block: 'center', inline: 'center' })); // ==== LIVEOPS ==== E2E-RED-DIG: the tab row scrolls at 390 px; «build» starts off-screen
  await page.waitForTimeout(200); // ==== LIVEOPS ====
  await tap(cdp, await centerOf(page, '[data-ctab="build"]'));
  await page.waitForSelector('.craft-sheet .cs-tile .bpic', { timeout: 10_000 });
  await page.evaluate(() => (window as any).__tf.game.state.unlockedRecipes.push('craft_cabin', 'craft_furnace', 'craft_workbench_2'));
  await page.waitForTimeout(500);
  const rid = await page.evaluate(() => {
    const tile = [...document.querySelectorAll<HTMLElement>('.craft-sheet .cs-tile')].find((t) => t.querySelector('.bpic'));
    return tile?.dataset.rid ?? null;
  });
  expect(rid, 'a building tile with a painted picture').not.toBeNull();
  await tap(cdp, await centerOf(page, `[data-rid="${rid}"]`));
  await page.waitForSelector('.cs-hero .cs-hpic');
  await page.waitForTimeout(900);
  const hero = await page.evaluate(() => {
    const im = document.querySelector('.cs-hero .cs-hpic') as HTMLImageElement;
    return { ok: im.complete && im.naturalWidth > 100, src: im.src, icon: !!document.querySelector('.cs-hero span')?.textContent };
  });
  expect(hero.ok, hero.src).toBe(true);
  expect(hero.src).toMatch(/painted\/buildings\/[a-z_0-9]+\.png$/);
  await page.screenshot({ path: shot('craft-building-port') });

  await page.evaluate(() => (window as any).__tf.command({ type: 'craftQueue', recipeId: 'craft_workbench', qty: 1 }));
  await page.waitForFunction(() => (window as any).__tf.game.state.craftQueue.length === 0, null, { timeout: 40_000 });
  // ==== LIVEOPS ==== E2E-RED-DIG: a crafted building now waits as a ghost to be placed (build.craftRefund); place the
  // workbench (the furnace's station) and reopen the craft sheet, as a player would.
  await page.evaluate(() => { const tf = (window as any).__tf; tf.command({ type: 'buildPlace' }); tf.command({ type: 'openPanel', panel: 'craft' }); }); // ==== LIVEOPS ====
  await page.waitForTimeout(500); // ==== LIVEOPS ====
  await page.evaluate(() => (window as any).__tf.command({ type: 'craftQueue', recipeId: 'craft_furnace', qty: 1 }));
  expect(await page.evaluate(() => (window as any).__tf.game.state.craftQueue.map((j: any) => j.recipeId))).toContain('craft_furnace');
  await page.waitForSelector('.cs-job.active .cs-jpic.wip', { timeout: 10_000 });
  const wip = await page.evaluate(() => (document.querySelector('.cs-job.active .cs-jpic') as HTMLImageElement).src);
  expect(wip).toContain('furnace_wip.png');
  await page.screenshot({ path: shot('craft-wip-port') });

  await page.evaluate(() => (window as any).__tf.command({ type: 'openPanel', panel: 'build' }));
  await page.waitForSelector('#panel .bd-pic', { timeout: 10_000 });
  await page.waitForTimeout(800);
  expect(await page.locator('#panel .bd-pic').count()).toBeGreaterThanOrEqual(5);
  await page.screenshot({ path: shot('build-menu-port') });
  await browser.close();
});

test('R9.5: UI kit skin (slots, bars with icons, orbs, stick, toast, tabs, menu frame) at 390x844 and 844x390', async () => {
  test.setTimeout(240_000);
  const { browser, page } = await launch(PORT, '?gpu=1');
  await page.evaluate(() => {
    document.getElementById('hud')?.classList.remove('portrait-blocked');
    window.__tf.goCamp();
  });
  await page.waitForSelector('#hud .bar.hp .gi', { state: 'attached', timeout: 30_000 }); // ==== LIVEOPS ==== E2E-RED-DIG: the HP bar hides while full (hide-full); hp is set to 55 below
  await page.evaluate(() => {
    const v = (window as any).__tf.game.state.vitals;
    v.hp = 55;
    v.stamina = 40;
    v.thirst = 70;
  });
  await page.waitForTimeout(1500);
  const info = await page.evaluate(() => {
    const root = getComputedStyle(document.documentElement);
    const vars = ['--u2-slot-empty', '--u2-bar-frame-hp', '--u2-modal-frame', '--u2-toggle-on'].map((n) => root.getPropertyValue(n));
    const icons = ['hp', 'sta', 'thi', 'xp', 'labor'].map((c) => !!document.querySelector(`#hud .bar.${c} .bar-label .gi`));
    const air = !!document.querySelector('#hud .bar.air .bar-label .gi');
    const bg = (sel: string) => getComputedStyle(document.querySelector(sel)!).backgroundImage;
    return { vars, icons, air, hb: bg('.hb'), orb: bg('.orb'), knob: bg('.knob'), fill: bg('#hpFill'), barH: document.querySelector('.bar.hp')!.getBoundingClientRect().height, slim: !!document.querySelector('#vitals.rust-slim') };
  });
  for (const v of info.vars) expect(v).toMatch(/assets\/ui2\/[a-z_]+\.png/);
  expect(info.icons).toEqual([true, true, true, true, true]);
  expect(info.air).toBe(true);
  expect(info.hb).toContain('slot_');
  expect(info.orb).toContain('action_button_round');
  expect(info.knob).toContain('joystick_knob');
  expect(info.fill).toContain('bar_fill_hp');
  if (!info.slim) expect(info.barH).toBeGreaterThanOrEqual(14); // ==== LIVEOPS ==== E2E-RED-DIG: G149 hero plate carries HP/STA (#vitals.rust-slim hides these bars)
  await page.screenshot({ path: shot('ui-hud-low-port') });
  await page.evaluate(() => window.__tf.command({ type: 'openPanel', panel: 'craft' }));
  await page.waitForTimeout(1200);
  await page.screenshot({ path: shot('ui-craft-port') });
  await page.evaluate(() => window.__tf.command({ type: 'openPanel', panel: null }));
  await page.waitForFunction(() => !(document.querySelector('.craft-sheet') as HTMLElement | null)?.offsetParent, null, { timeout: 20_000 });
  await page.evaluate(() => {
    const st = document.getElementById('toastStack')!;
    st.innerHTML = '<div class="toast-item">Planks crafted: +2</div><div class="toast-item">Jacqueline joined the camp</div>';
  });
  await page.waitForTimeout(600);
  await page.screenshot({ path: shot('ui-hud-port') });
  await page.setViewportSize({ width: 844, height: 390 });
  await page.waitForTimeout(1200);
  await page.screenshot({ path: shot('ui-hud-land') });
  await page.evaluate(() => window.__tf.command({ type: 'openPanel', panel: 'pause' }));
  await page.waitForSelector('.menu-card', { timeout: 20_000 });
  await page.waitForTimeout(1000);
  await page.screenshot({ path: shot('ui-menu-land') });
  await browser.close();
});

test('FPS: ?fps=1 shows a big readable counter with 10 s avg/min; absent without the flag', async () => {
  test.setTimeout(120_000);
  const off = await launch(PORT, '?gpu=1');
  expect(await off.page.locator('#fpsBig').evaluate((e) => (e as HTMLElement).hidden)).toBe(true);
  await off.browser.close();
  const { browser, page } = await launch(PORT, '?gpu=1&fps=1');
  await page.evaluate(() => {
    document.getElementById('hud')?.classList.remove('portrait-blocked');
    window.__tf.goCamp();
  });
  await page.waitForFunction(() => ((window as any).__tfFps?.().samples ?? 0) >= 3, null, { timeout: 60_000 });
  const rep = await page.evaluate(() => (window as any).__tfFps());
  // SwiftShader runs this scene at about 1 fps, so a whole second can round to 0; the counter only has to work
  expect(Number.isFinite(rep.avgAll) && rep.avgAll >= 0 && Number.isFinite(rep.now)).toBe(true);
  const box = await page.locator('#fpsBig').boundingBox();
  expect(box && box.width > 90 && box.height > 40).toBe(true);
  expect(box!.x + box!.width).toBeLessThanOrEqual(390);
  await page.screenshot({ path: shot('fps-port') });
  console.log('fps report (SwiftShader, not a phone):', JSON.stringify(rep));
  await browser.close();
});
