/* eslint-disable @typescript-eslint/no-explicit-any */
import { test, expect } from '@playwright/test';
import { launch, tap } from './helpers/touch';

/**
 * WORLD MAP-REAL-18: the family's own builds on the ×4 close-up of both maps — foundations, walls, a door, roofs, the
 * fire, a tent, a bench, a pen and farm plots at their real size and turn, coloured by material, a worn wall paler with a
 * dashed edge; an adult's tap on a piece shows «what · material · state». 956x440 emulated touch.
 * MAP-REAL-19: a ×8 «home» step (~62 m round you) where the pieces are big; worn pieces get a pulsing red ring; the card
 * says how far and which way. MAP-REAL-20: the HUD minimap shows the camp cluster and a «🔧 N» chip. Shots: docs/shots/world-map-real-builds-{v1,v2,home}[-card]-956x440.png.
 */
function seedHomestead() {
  const tf = (window as any).__tf;
  document.getElementById('tutSkip')?.click();
  if (tf.state.story) tf.state.story.card = null;
  document.querySelectorAll('.q1-scene,.q1-foot,#storyCard,#tf-region-card,#pwaHint').forEach((e) => e.remove());
  const p = tf.state.player.position;
  const H = Math.PI / 2;
  const at = (id: string, mat: string, dx: number, dz: number, rot = 0, hp?: number) =>
    tf.state.builds.push({ uid: `t18-${tf.state.builds.length}`, id, mat, x: p.x + dx, y: p.y, z: p.z + dz, rot, ...(hp ? { hp } : {}) });
  for (const [i, j] of [[0, 0], [2, 0], [0, 2], [2, 2]]) at('foundation', 'stone', 12 + i!, 6 + j!);
  at('wall', 'wood', 12, 5, 0); at('wall', 'wood', 14, 5, 0); at('door', 'wood', 12, 9, 0); at('wall', 'wood', 14, 9, 0, 20);
  at('wall', 'stone', 11, 6, H); at('wall', 'stone', 11, 8, H); at('window', 'wood', 15, 6, H); at('wall', 'wood', 15, 8, H);
  at('roof', 'wood', 12, 6); at('roof', 'wood', 14, 6); at('roof', 'wood', 12, 8);
  at('campfire', 'stone', 5, -6); at('tent', 'wood', -9, 7, 0.4); at('workbench', 'wood', 6, -2);
  at('pen', 'wood', -16, -12); at('farm_plot', 'wood', 20, -8); at('farm_plot', 'wood', 22.2, -8); at('farm_plot', 'wood', 20, -10.2);
}
async function closeUp(q: string, steps = ['2', '4']) {
  const { browser, page, cdp } = await launch({ width: 956, height: 440 }, q);
  if (q.includes('world=2')) await page.waitForFunction(() => ((window as any).__tfRelief?.readyMs ?? -1) >= 0, null, { timeout: 180_000, polling: 250 });
  else {
    await page.evaluate(() => { // v1: stand ~60 m from the first village (at a village the opener gives way to its panel)
      const tf = (window as any).__tf;
      const v = tf.state.villages[0];
      const p = tf.state.player.position;
      p.x = v.center.x + 42; p.z = v.center.z + 42; p.y = tf.heightAt(p.x, p.z) + 0.1;
    });
    await page.waitForTimeout(1500);
  }
  await page.evaluate(seedHomestead);
  await page.waitForFunction(() => getComputedStyle(document.getElementById('mapV2Open')!).display !== 'none', null, { timeout: 30_000 });
  for (let i = 0; i < 6; i++) { // the story's chats may open over the HUD: close them and tap again
    await page.evaluate(() => document.querySelectorAll('button').forEach((b) => { if (/Skip all/.test(b.textContent ?? '')) (b as HTMLButtonElement).click(); }));
    const ob = (await page.locator('#mapV2Open').boundingBox())!;
    await tap(cdp, { x: ob.x + ob.width / 2, y: ob.y + ob.height / 2 });
    if (await page.waitForFunction(() => !(document.getElementById('mapV2') as HTMLElement).hidden, null, { timeout: 8_000 }).then(() => true, () => false)) break;
  }
  const zb = (await page.locator('#mapZoom').boundingBox())!;
  for (const z of steps) {
    await tap(cdp, { x: zb.x + zb.width / 2, y: zb.y + zb.height / 2 });
    await page.waitForFunction((zz) => document.getElementById('mapV2Canvas')!.dataset.zoom === zz, z, { timeout: 5_000 });
  }
  await page.waitForFunction(() => document.getElementById('mapV2Canvas')!.dataset.reliefWin === '1', null, { timeout: 180_000, polling: 250 });
  await page.waitForTimeout(800);
  return { browser, page, cdp };
}
async function checkAndTap(page: any, cdp: any, shot: string) {
  const st = await page.evaluate(() => (window as any).__tfMapBuilds);
  console.log('MAP-REAL-18', shot, JSON.stringify(st));
  expect(st.drawn).toBeGreaterThanOrEqual(22); // the 23 seeded pieces (a native camp piece may add some)
  expect(st.worn).toBeGreaterThanOrEqual(1);
  expect(st.roofs).toBeGreaterThanOrEqual(4);
  await page.screenshot({ path: `docs/shots/world-map-real-builds-${shot}-956x440.png` });
  const pt = await page.evaluate(() => { // the pen, in page px
    const c = document.getElementById('mapV2Canvas')!;
    const r = c.getBoundingClientRect();
    const tf = (window as any).__tf;
    const pen = tf.state.builds.find((b: any) => b.uid.startsWith('t18-') && b.id === 'pen');
    const [cx, cz, half] = c.dataset.close!.split(',').map(Number);
    const side = parseFloat(c.style.width);
    const k = side / (2 * half!);
    const s = r.width / side;
    return { uid: pen.uid, x: r.left + (pen.x - cx! + half!) * k * s, y: r.top + (pen.z - cz! + half!) * k * s };
  });
  await tap(cdp, { x: pt.x, y: pt.y });
  await page.waitForFunction((u: string) => document.getElementById('mapV2Canvas')!.dataset.buildCard === u, pt.uid, { timeout: 10_000, polling: 200 });
  await page.screenshot({ path: `docs/shots/world-map-real-builds-${shot}-card-956x440.png` });
  const text = await page.evaluate(() => document.getElementById('mapV2Canvas')!.dataset.buildCardText);
  console.log('MAP-REAL-18 card', text);
  expect(text).toMatch(/(Pen|Загон).*(Wood|Дерево).*100%/);
}

test('MAP-REAL-18: the family map (v1) close-up shows the homestead piece by piece; a tap tells what a piece is', async () => {
  test.setTimeout(420_000);
  const { browser, page, cdp } = await closeUp('?world=1&bgfast=1');
  await checkAndTap(page, cdp, 'v1');
  await browser.close();
});

test('MAP-REAL-18: the v2 world close-up shows the same homestead', async () => {
  test.setTimeout(480_000);
  const { browser, page, cdp } = await closeUp('?world=2&bgfast=1');
  await checkAndTap(page, cdp, 'v2');
  await browser.close();
});

test('MAP-REAL-19: the ×8 home step — pieces at a readable size, a red ring on the worn wall, the card says how far', async () => {
  test.setTimeout(420_000);
  const { browser, page, cdp } = await closeUp('?world=1&bgfast=1', ['2', '4', '8']);
  const info = await page.evaluate(() => {
    const c = document.getElementById('mapV2Canvas')!;
    return { close: c.dataset.close, worn: c.dataset.wornRings, st: (window as any).__tfMapBuilds, btn: document.getElementById('mapZoom')!.textContent, scale: (window as any).__tfMapScale };
  });
  console.log('MAP-REAL-19 home', JSON.stringify(info));
  expect(Number(info.close!.split(',')[2])).toBeCloseTo(31.25);
  expect(info.btn).toBe('🔍−');
  expect(info.scale.m).toBeLessThanOrEqual(25); // a short printed bar, clear of the world-switch button
  expect(Number(info.worn)).toBeGreaterThanOrEqual(1);
  expect(info.st.drawn).toBeGreaterThanOrEqual(18); // most of the camp fits the 62 m window
  await page.screenshot({ path: 'docs/shots/world-map-real-builds-home-956x440.png' });
  const pt = await page.evaluate(() => { // the worn wall, in page px
    const c = document.getElementById('mapV2Canvas')!;
    const r = c.getBoundingClientRect();
    const b = (window as any).__tf.state.builds.find((q: any) => q.uid.startsWith('t18-') && q.id === 'wall' && (q.hp ?? 100) < 40);
    const [cx, cz, half] = c.dataset.close!.split(',').map(Number);
    const side = parseFloat(c.style.width);
    const k = side / (2 * half!);
    const s = r.width / side;
    return { uid: b.uid, x: r.left + (b.x - cx! + half!) * k * s, y: r.top + (b.z - cz! + half!) * k * s };
  });
  await tap(cdp, { x: pt.x, y: pt.y });
  await page.waitForFunction((u: string) => document.getElementById('mapV2Canvas')!.dataset.buildCard === u, pt.uid, { timeout: 10_000, polling: 200 });
  await page.screenshot({ path: 'docs/shots/world-map-real-builds-home-card-956x440.png' });
  const text = await page.evaluate(() => document.getElementById('mapV2Canvas')!.dataset.buildCardText);
  console.log('MAP-REAL-19 card', text);
  expect(text).toMatch(/(Wall|Стена).*\d+%.*(needs repair|нужен ремонт).*\d+ (m|м) [↑↗→↘↓↙←↖]/);
  await browser.close();
});

test('MAP-REAL-20/21: the HUD minimap shows the camp and a «🔧 N» chip; a tap on it opens the map on the worn piece', async () => {
  test.setTimeout(300_000);
  const { browser, page, cdp } = await launch({ width: 956, height: 440 }, '?world=1&bgfast=1');
  await page.evaluate(seedHomestead);
  await page.evaluate(() => { // step 35 m west of the camp so it shows off the centre of the disc, clear of the «you» arrow
    const tf = (window as any).__tf;
    const p = tf.state.player.position;
    p.x -= 35; p.y = tf.heightAt(p.x, p.z) + 0.1; tf.state.player.yaw = 0;
  });
  await page.waitForFunction(() => Number(document.getElementById('minimap')?.dataset.camp ?? 0) >= 20, null, { timeout: 120_000, polling: 250 });
  const info = await page.evaluate(() => ({ camp: document.getElementById('minimap')!.dataset.camp, repair: document.getElementById('minimap')!.dataset.repair, mini: (window as any).__tfMiniRelief }));
  console.log('MAP-REAL-20', JSON.stringify(info));
  expect(Number(info.repair)).toBeGreaterThanOrEqual(1);
  expect(info.mini.campWorn).toBeGreaterThanOrEqual(1);
  await page.screenshot({ path: 'docs/shots/world-map-real-builds-minimap-956x440.png' });
  // MAP-REAL-21: a tap on the chip opens the map at the ×8 home step on the worn wall, its card shown
  const at = await page.evaluate(() => {
    const c = document.getElementById('minimap') as HTMLCanvasElement;
    const r = c.getBoundingClientRect();
    const [x0, y0, x1, y1] = (window as any).__tfMiniRelief.chip;
    const s = r.width / c.width;
    return { x: r.left + ((x0 + x1) / 2) * s, y: r.top + ((y0 + y1) / 2) * s };
  });
  await tap(cdp, at);
  await page.waitForFunction(() => !(document.getElementById('mapV2') as HTMLElement).hidden && document.getElementById('mapV2Canvas')!.dataset.zoom === '8', null, { timeout: 15_000, polling: 200 });
  const open = await page.evaluate(() => {
    const c = document.getElementById('mapV2Canvas')!;
    return { uid: c.dataset.repairOpen, card: c.dataset.buildCard, close: c.dataset.close, collapsed: document.getElementById('minimapWrap')!.classList.contains('collapsed'), worn: (window as any).__tf.state.builds.find((b: any) => b.uid.startsWith('t18-') && b.id === 'wall' && (b.hp ?? 100) < 40) };
  });
  console.log('MAP-REAL-21', JSON.stringify(open));
  expect(open.uid).toBe(open.worn.uid);
  expect(open.card).toBe(open.worn.uid);
  expect(open.collapsed).toBe(false); // the chip tap does not fold the minimap
  const [cx, cz] = open.close!.split(',').map(Number);
  expect(Math.hypot(cx! - open.worn.x, cz! - open.worn.z)).toBeLessThan(1);
  await page.screenshot({ path: 'docs/shots/world-map-real-builds-chip-open-956x440.png' });
  await browser.close();
});

test('MAP-REAL-22: village buildings show their state on the close-up — damage ring, growing build — and a tap card', async () => {
  test.setTimeout(480_000);
  const { browser, page, cdp } = await launch({ width: 956, height: 440 }, '?world=2&bgfast=1');
  const ids = await page.evaluate(() => {
    const tf = (window as any).__tf;
    document.getElementById('tutSkip')?.click();
    if (tf.state.story) tf.state.story.card = null;
    document.querySelectorAll('.q1-scene,.q1-foot,#storyCard,#tf-region-card,#pwaHint').forEach((e) => e.remove());
    const v = tf.state.villages.find((q: any) => q.id === 'meadow') ?? tf.state.villages[0];
    const done = v.buildings.filter((b: any) => b.stage === 'done' && !b.landmark && b.type === 'house');
    const hurt = done[0] ?? v.buildings.find((b: any) => b.stage === 'done' && !b.landmark);
    hurt.hp = Math.round(hurt.maxHp * 0.25);
    const grow = done[1] ?? v.buildings.find((b: any) => b !== hurt);
    grow.stage = 'walls'; grow.progress = 0.5;
    const p = tf.state.player.position;
    p.x = v.center.x + 20; p.z = v.center.z + 20; p.y = tf.heightAt(p.x, p.z) + 0.1;
    return { hurt: hurt.id, grow: grow.id, type: hurt.type };
  });
  await page.waitForFunction(() => ((window as any).__tfRelief?.readyMs ?? -1) >= 0, null, { timeout: 180_000, polling: 250 });
  await page.waitForFunction(() => getComputedStyle(document.getElementById('mapV2Open')!).display !== 'none', null, { timeout: 30_000 });
  for (let i = 0; i < 6; i++) {
    await page.evaluate(() => document.querySelectorAll('button').forEach((b) => { if (/Skip all/.test(b.textContent ?? '')) (b as HTMLButtonElement).click(); }));
    const ob = (await page.locator('#mapV2Open').boundingBox())!;
    await tap(cdp, { x: ob.x + ob.width / 2, y: ob.y + ob.height / 2 });
    if (await page.waitForFunction(() => !(document.getElementById('mapV2') as HTMLElement).hidden, null, { timeout: 8_000 }).then(() => true, () => false)) break;
  }
  const zb = (await page.locator('#mapZoom').boundingBox())!;
  for (const z of ['2', '4']) {
    await tap(cdp, { x: zb.x + zb.width / 2, y: zb.y + zb.height / 2 });
    await page.waitForFunction((zz) => document.getElementById('mapV2Canvas')!.dataset.zoom === zz, z, { timeout: 5_000 });
  }
  await page.waitForFunction(() => document.getElementById('mapV2Canvas')!.dataset.reliefWin === '1', null, { timeout: 180_000, polling: 250 });
  await page.waitForTimeout(800);
  const st = await page.evaluate(() => { const s = (window as any).__tfMapBuildings; return { drawn: s.drawn, building: s.building, damaged: s.damaged, hits: s.hits.length }; });
  console.log('MAP-REAL-22', JSON.stringify(st), JSON.stringify(ids));
  expect(st.damaged).toBeGreaterThanOrEqual(1);
  expect(st.building).toBeGreaterThanOrEqual(1);
  await page.screenshot({ path: 'docs/shots/world-map-real-village-state-956x440.png' });
  const pt = await page.evaluate((id: string) => {
    const c = document.getElementById('mapV2Canvas')!;
    const r = c.getBoundingClientRect();
    const h = (window as any).__tfMapBuildings.hits.find((q: any) => q.id === id);
    const s = r.width / parseFloat(c.style.width);
    return { x: r.left + h.px * s, y: r.top + h.py * s };
  }, ids.hurt);
  await tap(cdp, pt);
  await page.waitForFunction((id: string) => document.getElementById('mapV2Canvas')!.dataset.villageCard === id, ids.hurt, { timeout: 10_000, polling: 200 });
  await page.screenshot({ path: 'docs/shots/world-map-real-village-state-card-956x440.png' });
  const text = await page.evaluate(() => document.getElementById('mapV2Canvas')!.dataset.buildCardText);
  console.log('MAP-REAL-22 card', text);
  expect(text).toMatch(/(level|ур\.) \d+ · 2\d% · (needs repair|нужен ремонт)/);
  await browser.close();
});

test('MAP-REAL-23: a damaged village house lights the 🔧 chip; its tap opens the map on it; a build in progress says what it waits for', async () => {
  test.setTimeout(480_000);
  const { browser, page, cdp } = await launch({ width: 956, height: 440 }, '?world=2&bgfast=1');
  const ids = await page.evaluate(() => {
    const tf = (window as any).__tf;
    document.getElementById('tutSkip')?.click();
    if (tf.state.story) tf.state.story.card = null;
    document.querySelectorAll('.q1-scene,.q1-foot,#storyCard,#tf-region-card,#pwaHint').forEach((e) => e.remove());
    const v = tf.state.villages.find((q: any) => q.id === 'meadow') ?? tf.state.villages[0];
    const done = v.buildings.filter((b: any) => b.stage === 'done' && !b.landmark);
    const hurt = done[0];
    hurt.hp = Math.round(hurt.maxHp * 0.2);
    const grow = done[1];
    grow.stage = 'frame'; grow.progress = 0.3;
    v.project = { type: grow.type, buildingId: grow.id, need: { wood: 40, stone: 20 }, delivered: {} };
    v.stock.wood = 0; v.stock.stone = 0; // so the stage really waits for something
    const p = tf.state.player.position;
    p.x = v.center.x + 45; p.z = v.center.z + 45; p.y = tf.heightAt(p.x, p.z) + 0.1;
    return { hurt: hurt.id, grow: grow.id };
  });
  await page.waitForFunction(() => Number(document.getElementById('minimap')?.dataset.repair ?? 0) >= 1, null, { timeout: 180_000, polling: 250 });
  await page.screenshot({ path: 'docs/shots/world-map-real-village-chip-956x440.png' });
  const at = await page.evaluate(() => {
    const c = document.getElementById('minimap') as HTMLCanvasElement;
    const r = c.getBoundingClientRect();
    const [x0, y0, x1, y1] = (window as any).__tfMiniRelief.chip;
    const s = r.width / c.width;
    return { x: r.left + ((x0 + x1) / 2) * s, y: r.top + ((y0 + y1) / 2) * s };
  });
  for (let i = 0; i < 4; i++) { // a story chat may open over the HUD: close it and tap again
    await page.evaluate(() => document.querySelectorAll('button').forEach((b) => { if (/Skip all/.test(b.textContent ?? '')) (b as HTMLButtonElement).click(); }));
    await tap(cdp, at);
    if (await page.waitForFunction(() => document.getElementById('mapV2Canvas')!.dataset.zoom === '8', null, { timeout: 8_000 }).then(() => true, () => false)) break;
  }
  await page.waitForFunction((id: string) => document.getElementById('mapV2Canvas')!.dataset.villageCard === id, ids.hurt, { timeout: 15_000, polling: 200 });
  const card1 = await page.evaluate(() => document.getElementById('mapV2Canvas')!.dataset.buildCardText);
  console.log('MAP-REAL-23 chip card', card1);
  expect(card1).toMatch(/(needs repair|нужен ремонт)/);
  await page.waitForFunction(() => document.getElementById('mapV2Canvas')!.dataset.reliefWin === '1', null, { timeout: 180_000, polling: 250 });
  await page.screenshot({ path: 'docs/shots/world-map-real-village-chip-open-956x440.png' });
  const pt = await page.evaluate((id: string) => {
    const c = document.getElementById('mapV2Canvas')!;
    const r = c.getBoundingClientRect();
    const h = (window as any).__tfMapBuildings.hits.find((q: any) => q.id === id);
    if (!h) return null;
    const s = r.width / parseFloat(c.style.width);
    return { x: r.left + h.px * s, y: r.top + h.py * s };
  }, ids.grow);
  expect(pt, 'the building in progress is on the ×8 window').toBeTruthy();
  await tap(cdp, pt!);
  await page.waitForFunction((id: string) => document.getElementById('mapV2Canvas')!.dataset.villageCard === id, ids.grow, { timeout: 10_000, polling: 200 });
  await page.screenshot({ path: 'docs/shots/world-map-real-village-waits-956x440.png' });
  const card2 = await page.evaluate(() => document.getElementById('mapV2Canvas')!.dataset.buildCardText);
  console.log('MAP-REAL-23 waits card', card2);
  expect(card2).toMatch(/(building|строится) \d+% · ((waits for|ждёт) .*\d|has what it needs|всё есть)/);
  await browser.close();
});
