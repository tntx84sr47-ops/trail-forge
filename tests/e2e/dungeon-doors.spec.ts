/* eslint-disable @typescript-eslint/no-explicit-any */
import { test, expect } from '@playwright/test';
import path from 'node:path';
import { launch, tap } from './helpers/touch';

const SHARED = '/@fs' + path.resolve('shared');

/**
 * DUNGEON-DOORS (COMBAT): each dungeon door is dressed for what waits inside (1 merged mesh per door, near the camera
 * only); on the v2 map a finished dungeon's door has a ✓, a saved checkpoint its room number, and an adult tap opens the
 * door's card. 956x440 emulated touch.
 * Shots: docs/shots/dungeon-door-<id>-956x440.png, dungeon-door-before-956x440.png (?doorart=0), dungeon-doors-map-956x440.png.
 */
const SHOTS = ['root_caves', 'old_mines', 'soot_fort', 'sunken_galleon', 'the_sink', 'moon_glade'];

async function frame(page: any, id: string, tod: number) {
  return page.evaluate(async ([id, shared, tod]: [string, string, number]) => {
    const tf = (window as any).__tf;
    const st = tf.state;
    st.timeOfDay = tod;
    const sp = (await import(/* @vite-ignore */ shared + '/combat/space-provider.ts')).spaceProvider();
    const d = sp.dungeons(st).find((x: any) => x.id === id);
    const art = (await import(/* @vite-ignore */ shared + '/combat/door-art-model.ts')).doorArt(d);
    const p = st.player.position;
    st.player.mounted = false;
    for (const h of st.horses) h.mounted = false;
    p.x = art.x + art.ox * 16; p.z = art.z + art.oz * 16; p.y = tf.game.heightAt(p.x, p.z) + 0.1;
    st.player.yaw = Math.atan2(-art.ox, -art.oz);
    const ex = art.x + art.ox * 10.5 + art.oz * 3.5;
    const ez = art.z + art.oz * 10.5 - art.ox * 3.5;
    const lx = art.x + art.ox * 2.5;
    const lz = art.z + art.oz * 2.5;
    tf.camAt([ex, tf.game.heightAt(ex, ez) + 3.4, ez], [lx, tf.game.heightAt(lx, lz) + 1.2, lz]);
    await new Promise((r) => setTimeout(r, 2200));
    return { ...(window as any).__tfB1.doorArt };
  }, [id, SHARED, tod]);
}

async function clean(page: any) {
  await page.addStyleTag({ content: '#tf-region-card{display:none!important}' });
  await page.evaluate(() => {
    const tf = (window as any).__tf;
    document.getElementById('tutSkip')?.click();
    if (tf.state.story) tf.state.story.card = null;
    tf.state.weather = 'clear';
    const keep = new Set<Element>();
    for (const c of document.querySelectorAll('canvas')) { if ((c as HTMLCanvasElement).width < 400) continue; let e: Element | null = c; while (e) { keep.add(e); e = e.parentElement; } }
    for (const e of document.querySelectorAll('body *')) if (!keep.has(e)) (e as HTMLElement).style.visibility = 'hidden';
  });
}

test('each dungeon door is dressed for its dungeon', async () => {
  test.setTimeout(420_000);
  // before: the same door with ?doorart=0
  {
    const { browser, page } = await launch({ width: 956, height: 440 }, '?world=2&doorart=0');
    await clean(page);
    const s = await frame(page, 'old_mines', 0.45);
    console.log('DD before', JSON.stringify(s));
    expect(s.off).toBe(true);
    expect(s.shown).toBe(0);
    await page.screenshot({ path: 'docs/shots/dungeon-door-before-956x440.png' });
    await browser.close();
  }
  const { browser, page } = await launch({ width: 956, height: 440 }, '?world=2');
  await clean(page);
  for (const id of SHOTS) {
    const s = await frame(page, id, id === 'moon_glade' || id === 'the_sink' ? 0.9 : 0.45);
    console.log('DD', id, JSON.stringify(s));
    expect(s.doors).toBe(8);
    expect(s.ids.split(',')).toContain(id);
    expect(s.tris).toBeGreaterThan(50);
    expect(s.tris).toBeLessThan(8000);
    await page.screenshot({ path: `docs/shots/dungeon-door-${id.replace('_', '-')}-956x440.png` });
  }
  await browser.close();
});

test('door badges and the door card on the world map', async () => {
  test.setTimeout(300_000);
  const { browser, page, cdp } = await launch({ width: 956, height: 440 }, '?world=2');
  await page.evaluate(() => {
    const tf = (window as any).__tf;
    const st = tf.state;
    document.getElementById('tutSkip')?.click();
    setInterval(() => { if (st.story) st.story.card = null; st.timeOfDay = 0.45; }, 50);
    st.combat ??= {};
    st.combat.dungeons = { ...(st.combat.dungeons ?? {}),
      root_caves: { room: 0, cp: 0, run: false, wins: 2, live: [], st: [], owed: {}, paid: {} },
      old_mines: { room: 2, cp: 2, run: false, wins: 0, live: [], st: [], owed: {}, paid: {} } };
    (window as any).__tfB1.mapDoors.cardMs = 20000;
  });
  await page.waitForFunction(() => getComputedStyle(document.getElementById('mapV2Open')!).display !== 'none', null, { timeout: 20_000 });
  const ob = (await page.locator('#mapV2Open').boundingBox())!;
  await tap(cdp, { x: ob.x + ob.width / 2, y: ob.y + ob.height / 2 });
  await page.waitForFunction(() => !(document.getElementById('mapV2') as HTMLElement).hidden, null, { timeout: 10_000 });
  await page.waitForTimeout(1200);
  const b = await page.evaluate(() => (window as any).__tfB1.mapDoors.badges as [string, string, number, number][]);
  console.log('DD badges', JSON.stringify(b));
  const by = new Map(b.map((x) => [x[0], x]));
  expect(by.get('root_caves')?.[1]).toBe('cleared');
  expect(by.get('old_mines')?.[1]).toBe('started');
  expect(b.length).toBeGreaterThanOrEqual(6);
  const m = by.get('old_mines')!;
  const pt = await page.evaluate((s: number[]) => {
    const c = document.getElementById('mapV2Canvas') as HTMLCanvasElement;
    const rr = c.getBoundingClientRect();
    const side = Math.max(200, Math.min(window.innerHeight - 28, window.innerWidth - 28));
    return { x: rr.left + (s[0] * rr.width) / side, y: rr.top + (s[1] * rr.height) / side };
  }, [m[2], m[3]]);
  await tap(cdp, pt);
  await page.waitForTimeout(800);
  const card = await page.evaluate(() => ({ id: (window as any).__tfB1.mapDoors.card, lines: (window as any).__tfB1.mapDoors.cardLines }));
  console.log('DD card', JSON.stringify(card));
  await page.screenshot({ path: 'docs/shots/dungeon-doors-map-956x440.png' });
  expect(card.id).toBe('old_mines');
  expect(card.lines.join(' | ')).toMatch(/Saved at room 3 of 5|Сохранено: комната 3 из 5/);
  await browser.close();
});
