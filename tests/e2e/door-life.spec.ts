/* eslint-disable @typescript-eslint/no-explicit-any */
import { test, expect } from '@playwright/test';
import path from 'node:path';
import { launch, tap } from './helpers/touch';

const SHARED = '/@fs' + path.resolve('shared');

/**
 * DOOR-LIFE (COMBAT): the torches at a dungeon door burn while a run is on inside (embers + smoke), a cleared door has
 * wildflowers (and its torches lit at night); the kid map's prints match the species (hooves, boots, paws).
 * Shots: docs/shots/door-life-run-dusk-956x440.png, door-life-cleared-956x440.png, door-life-kid-prints-956x440.png.
 */
async function frame(page: any, id: string, tod: number, rec: any) {
  return page.evaluate(async ([id, shared, tod, rec]: [string, string, number, any]) => {
    const tf = (window as any).__tf;
    const st = tf.state;
    (window as any).__dlTod = tod;
    (window as any).__dlRec = rec;
    if (!(window as any).__dlTick) (window as any).__dlTick = setInterval(() => {
      st.timeOfDay = (window as any).__dlTod;
      st.combat ??= {};
      st.combat.dungeons ??= {};
      const r = (window as any).__dlRec;
      st.combat.dungeons[(window as any).__dlId] = { room: 0, cp: 0, live: [], st: [], owed: {}, paid: {}, ...r };
    }, 30);
    (window as any).__dlId = id;
    const sp = (await import(/* @vite-ignore */ shared + '/combat/space-provider.ts')).spaceProvider();
    const d = sp.dungeons(st).find((x: any) => x.id === id);
    const art = (await import(/* @vite-ignore */ shared + '/combat/door-art-model.ts')).doorArt(d);
    const p = st.player.position;
    st.player.mounted = false;
    for (const h of st.horses) h.mounted = false;
    p.x = art.x + art.ox * 16; p.z = art.z + art.oz * 16; p.y = tf.game.heightAt(p.x, p.z) + 0.1;
    st.player.yaw = Math.atan2(-art.ox, -art.oz);
    const ex = art.x + art.ox * 8 + art.oz * 2.5;
    const ez = art.z + art.oz * 8 - art.ox * 2.5;
    const lx = art.x + art.ox * 1.5;
    const lz = art.z + art.oz * 1.5;
    tf.camAt([ex, tf.game.heightAt(ex, ez) + 2.6, ez], [lx, tf.game.heightAt(lx, lz) + 1.4, lz]);
    await new Promise((r) => setTimeout(r, 2500));
    const s = (window as any).__tfB1.doorArt;
    return { torches: s.torches[id], lit: s.lit, flowers: s.flowers, embers: s.embers };
  }, [id, SHARED, tod, rec]);
}

test('door torches burn during a run; a cleared door has flowers', async () => {
  test.setTimeout(300_000);
  const { browser, page } = await launch({ width: 956, height: 440 }, '?world=2');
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
  const cold = await frame(page, 'old_mines', 0.45, { run: false, wins: 0 });
  console.log('DL cold', JSON.stringify(cold));
  expect(cold.torches).toBe('off');
  expect(cold.lit).toBe(0);
  const run = await frame(page, 'old_mines', 0.8, { run: true, room: 1, wins: 0 });
  console.log('DL run', JSON.stringify(run));
  await page.screenshot({ path: 'docs/shots/door-life-run-dusk-956x440.png' });
  expect(run.torches).toBe('run');
  expect(run.lit).toBe(2);
  expect(run.embers).toBeGreaterThan(0);
  const won = await frame(page, 'root_caves', 0.45, { run: false, wins: 1 });
  console.log('DL cleared', JSON.stringify(won));
  await page.screenshot({ path: 'docs/shots/door-life-cleared-956x440.png' });
  expect(won.flowers).toBe(1);
  expect(won.torches).toBe('off');
  const night = await frame(page, 'root_caves', 0.93, { run: false, wins: 1 });
  console.log('DL welcome', JSON.stringify(night));
  expect(night.torches).toBe('welcome');
  expect(night.lit).toBe(2);
  await browser.close();
});

test('the kid map prints match the species', async () => {
  test.setTimeout(300_000);
  const { browser, page, cdp } = await launch({ width: 956, height: 440 }, '?world=2');
  const ok = await page.evaluate(async () => {
    const tf = (window as any).__tf;
    const st = tf.state;
    document.getElementById('tutSkip')?.click();
    setInterval(() => { if (st.story) st.story.card = null; st.timeOfDay = 0.45; }, 50);
    tf.command({ type: 'setChildMode', on: true });
    await new Promise((r) => setTimeout(r, 2500));
    const qa = (window as any).__tfB1.bossMarks.qa;
    const p = st.player.position;
    const a = qa.layMob('touched_boar', p.x + 130, p.z + 60, 1);
    const b = qa.layMob('artel_thug', p.x - 120, p.z - 140, 2);
    const c = qa.layMob('touched_wolf', p.x + 40, p.z - 170, 0);
    await new Promise((r) => setTimeout(r, 900));
    return a && b && c;
  });
  expect(ok).toBe(true);
  await page.waitForFunction(() => getComputedStyle(document.getElementById('mapV2Open')!).display !== 'none', null, { timeout: 20_000 });
  const ob = (await page.locator('#mapV2Open').boundingBox())!;
  await tap(cdp, { x: ob.x + ob.width / 2, y: ob.y + ob.height / 2 });
  await page.waitForFunction(() => !(document.getElementById('mapV2') as HTMLElement).hidden, null, { timeout: 10_000 });
  await page.waitForTimeout(1200);
  const prints = await page.evaluate(() => (window as any).__tfB1.mapLairs.prints as string[]);
  console.log('DL prints', JSON.stringify(prints));
  await page.screenshot({ path: 'docs/shots/door-life-kid-prints-956x440.png' });
  expect(prints).toContain('hoof');
  expect(prints).toContain('boot');
  expect(prints).toContain('paw');
  await browser.close();
});
