/* GFX-59 other family members in the weather (+ GFX-60 their breath in the cold): B's own gear weather (rain soaks, mud, snow, frost on the held tool) on
   B's avatar, as A sees it. Two clients in one room (needs build:server). Step 2 steps the real model (rain via the QA weather,
   B's model soaks from B's replicated body); steps 3-4 set B's model state (full soaking takes minutes). 956x440, ?gpu=1.
   SwiftShader: not an iPhone FPS claim. */
import { test, expect, type Page } from '@playwright/test';
import { spawn, type ChildProcess } from 'node:child_process';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { launch } from './helpers/touch';
import { closeTogether } from './helpers/exchange';
import { cleanUi, hideOneOffs } from './helpers/look';

/* eslint-disable @typescript-eslint/no-explicit-any */
const PORT = 3959;
const QUERY = `?gpu=1&server=ws://127.0.0.1:${PORT}/tf-ws`;
let srv: ChildProcess;

test.beforeAll(async () => {
  srv = spawn('node', ['server/dist/tf2.mjs'], {
    env: { ...process.env, PORT: String(PORT), TF_TEST: '1', TF_DATA: mkdtempSync(join(tmpdir(), 'tf2-gfx59-')) },
    stdio: 'ignore',
  });
  await new Promise((r) => setTimeout(r, 1500));
});
test.afterAll(() => srv.kill());

const api = async (path: string): Promise<any> => (await fetch(`http://127.0.0.1:${PORT}/tf-test/${path}`)).json();
const ev0 = (page: Page, expr: string) => page.evaluate(`(() => { const tf = window.__tf; return ${expr}; })()`);
/** Retries once the page settles when a first-load reload (the dev server's dep optimizer) destroys the context. */
async function ev(page: Page, expr: string): Promise<unknown> {
  for (let k = 0; ; k++) {
    try {
      return await ev0(page, expr);
    } catch (e) {
      if (k >= 3 || !/Execution context was destroyed/.test(String(e))) throw e;
      await page.waitForFunction(() => !!(window as any).__tf?.net, null, { timeout: 120_000 });
    }
  }
}

async function unblock(page: Page) {
  await page.waitForFunction(() => !!(window as any).__tf?.online, null, { timeout: 120_000 });
  await page.evaluate(() => {
    const gate = document.getElementById('rotateGate');
    if (gate) (gate as HTMLElement).hidden = true;
    document.getElementById('hud')?.classList.remove('portrait-blocked');
    (window as any).__tf.command({ type: 'setQuality', q: 'high' });
    (document.getElementById('tutSkip') as HTMLButtonElement | null)?.click();
    const st = (window as any).__tf.state;
    if (st.quests?.scenes) st.quests.scenes.length = 0;
    if (st.story) st.story.card = null;
  });
  await closeTogether(page);
}

type Rec = { tool: string | null; key: string; metal: number; socket: boolean; gear: Record<string, { key: string; color: number }> };
const rec = (page: Page, id: string) => page.evaluate((i) => (window as any).__tfRemoteHeld?.members[i] ?? null, id) as Promise<Rec | null>;

/** Close-up of B's held tool on A's screen, from B's front-right. */
async function closeUp(page: Page, id: string, d = 0.9, ang = 1.57) {
  const ok = await page.evaluate(([i, dd, a]) => {
    const w = (window as any).__tfRemoteHeld.where(i);
    if (!w) return false;
    const h = w.yaw + a;
    (window as any).__tf.camAt([w.x + Math.sin(h) * dd, w.y + 0.45, w.z + Math.cos(h) * dd], [w.x, w.y - 0.05, w.z]);
    return true;
  }, [id, d, ang] as const);
  expect(ok).toBe(true);
  await page.waitForTimeout(600);
}


const FIG_D = 2.1, FIG_A = 3.14;
type W = { wet: number; low: number; mud: number; snow: number; bootSnow: number; rime: number; sheltered: boolean; fire: boolean; puffs: number };
const weatherOf = (page: Page, id: string) => page.evaluate((i) => (window as any).__tfRemoteHeld?.members[i]?.weather ?? null, id) as Promise<W | null>;
/** Sets B's model state on A's screen (soaking takes ~40 s, mud ~80 m of walking, see tests/gfx-gear-weather). */
const setModel = (page: Page, id: string, v: Partial<W>) => page.evaluate(([i, vv]) => Object.assign((window as any).__tfRemoteHeld.weathers.get(i).w, vv), [id, v] as const);

/** Whole-figure shot of B on A's screen: aimed at B's chest (the axe hangs at the hip), HUD hidden for the look. */
async function figure(page: Page, id: string, d: number, ang: number) {
  const ok = await page.evaluate(([i, dd, a]) => {
    const w = (window as any).__tfRemoteHeld.where(i);
    if (!w) return false;
    const h = w.yaw + a;
    const ty = w.y + 0.5;
    (window as any).__tf.camAt([w.x + Math.sin(h) * dd, ty + 0.25, w.z + Math.cos(h) * dd], [w.x, ty, w.z]);
    return true;
  }, [id, d, ang] as const);
  expect(ok).toBe(true);
  await page.waitForTimeout(700);
}

test('GFX-59: A sees B soak in the rain, get muddy and snowed on — B\'s own gear weather on B\'s avatar', async () => {
  test.setTimeout(600_000);
  const A0 = await launch({ width: 956, height: 440 }, QUERY);
  const B0 = await launch({ width: 956, height: 440 }, QUERY);
  await ev(A0.page, `tf.net.createRoom('family')`);
  const code = (await (await A0.page.waitForFunction(() => (window as any).__tf?.net?.room?.code, null, { timeout: 60_000 })).jsonValue()) as string;
  await ev(B0.page, `tf.net.joinRoom(${JSON.stringify(code)})`);
  for (const p of [A0.page, B0.page]) {
    await p.waitForFunction(() => (window as any).__tf?.online?.stats?.snaps > 0, null, { timeout: 150_000 });
    await unblock(p);
  }
  await A0.page.waitForFunction(() => (window as any).__tf.net.room?.members.length === 2, null, { timeout: 30_000 });
  const aId = (await ev(A0.page, 'tf.net.playerId')) as string;
  const bId = (await ev(B0.page, 'tf.net.playerId')) as string;
  const camp = (await ev(A0.page, `({ x: tf.state.camp.x, z: tf.state.camp.z })`)) as { x: number; z: number };
  const bx = camp.x + 9, bz = camp.z - 9;
  await api(`place?room=${code}&id=${bId}&x=${bx}&z=${bz}&yaw=0`);
  await api(`place?room=${code}&id=${aId}&x=${bx + 14}&z=${bz + 10}&yaw=0`);
  // B: a good axe in the hand and a canvas coat, field hat and boots (real server instances, real equip commands)
  for (const [item, uid] of [['axe', 'g59-axe'], ['canvas_coat', 'g59-coat'], ['field_hat', 'g59-hat'], ['trail_boots', 'g59-boots']]) {
    expect(await api(`give?room=${code}&id=${bId}&item=${item}&uid=${uid}&g=2`)).toEqual({ ok: true });
  }
  await B0.page.waitForFunction(() => (window as any).__tf.state.inventory.some((r: any) => r.uid === 'g59-boots'), null, { timeout: 30_000 });
  await ev(B0.page, `tf.command({ type: 'equipTool', uid: 'g59-axe' })`);
  for (const u of ['g59-coat', 'g59-hat', 'g59-boots']) await ev(B0.page, `tf.command({ type: 'equipUid', uid: '${u}' })`);
  await A0.page.waitForFunction((i) => {
    const m = (window as any).__tfRemoteHeld?.members[i];
    return m?.tool === 'axe' && m.gear?.chest?.color >= 0 && !!m.weather;
  }, bId, { timeout: 60_000 });
  await cleanUi(A0.page);
  await hideOneOffs(A0.page);
  await A0.page.addStyleTag({ content: '#tf-hero-plate,#hud{display:none!important}' });
  if (process.env.GFX59_PROBE) {
    for (const [d, a] of [[2, 0], [2, 0.8], [2, 1.57], [2, 2.4], [2, 3.14], [2, 4], [2, 4.71], [2, 5.5]]) {
      await figure(A0.page, bId, d, a);
      await A0.page.screenshot({ path: `${process.env.GFX59_PROBE}/probe-${d}-${a}.png` });
    }
  }

  // 1) Dry: B's weather starts dry in clear weather.
  await A0.page.evaluate(() => { (window as any).__tfRemoteHeld.qaWeather = 'clear'; });
  await setModel(A0.page, bId, { wet: 0, low: 0, mud: 0, snow: 0, bootSnow: 0, rime: 0, ground: 0 } as any);
  await A0.page.waitForTimeout(1200);
  const dry = (await rec(A0.page, bId))!;
  expect((await weatherOf(A0.page, bId))!.wet).toBeLessThan(0.05);
  await figure(A0.page, bId, FIG_D, FIG_A);
  await A0.page.screenshot({ path: 'docs/shots/gfx59-remote-dry-956x440.png' });

  // 2) Real path: it rains on A's screen (the QA weather: in a room the world weather is the server's), and B's own outfit soaks on A's screen, from B's own model.
  await A0.page.evaluate(() => { (window as any).__tfRemoteHeld.qaWeather = 'rain'; });
  await A0.page.waitForFunction((i) => ((window as any).__tfRemoteHeld?.members[i]?.weather?.wet ?? 0) > 0.15, bId, { timeout: 120_000 });
  await A0.page.waitForFunction(([i, k]) => (window as any).__tfRemoteHeld?.members[i]?.gear?.chest?.key !== k, [bId, dry.gear.chest!.key] as const, { timeout: 30_000 });
  const rained = (await rec(A0.page, bId))!;
  expect(rained.gear.chest!.color).not.toBe(dry.gear.chest!.color); // the wet coat is darker
  expect(rained.key).not.toBe(dry.key); // the axe in B's hand is wet too

  // 3) Soaked and muddy (model state set: full soaking takes minutes), then snowed on with frost on the axe.
  await setModel(A0.page, bId, { wet: 1, low: 1, mud: 0.9 });
  await A0.page.waitForFunction(([i, k]) => (window as any).__tfRemoteHeld?.members[i]?.gear?.feet?.key !== k, [bId, rained.gear.feet?.key ?? ''] as const, { timeout: 30_000 });
  await A0.page.waitForTimeout(500);
  const soaked = (await rec(A0.page, bId))!;
  await figure(A0.page, bId, FIG_D, FIG_A);
  await A0.page.screenshot({ path: 'docs/shots/gfx59-remote-soaked-956x440.png' });
  await A0.page.evaluate(() => { (window as any).__tfRemoteHeld.qaWeather = 'clear'; });
  await setModel(A0.page, bId, { wet: 0.2, low: 0.3, mud: 0, snow: 1, bootSnow: 1, rime: 1 });
  await A0.page.waitForFunction(([i, k]) => (window as any).__tfRemoteHeld?.members[i]?.gear?.chest?.key !== k, [bId, soaked.gear.chest!.key] as const, { timeout: 30_000 });
  await A0.page.waitForTimeout(500);
  const snowed = (await rec(A0.page, bId))!;
  expect(snowed.gear.chest!.key).toMatch(/s\d/);
  expect(snowed.key).toMatch(/r\d/); // frost on the axe in B's hand
  await figure(A0.page, bId, FIG_D, FIG_A);
  await A0.page.screenshot({ path: 'docs/shots/gfx59-remote-snowed-956x440.png' });
  // 4) GFX-60: frosty air at B (the snowline pinned 25 m above B, as gfx-folk-breath does): B breathes white puffs on A's screen.
  await A0.page.evaluate((i) => {
    const w = window as any;
    const p = w.__tf.state.slices[i].player.position;
    w.__tfSnow.force(w.__tf.heightAt(p.x, p.z) + 25);
  }, bId);
  const before = (await A0.page.evaluate((i) => (window as any).__tfFolkBreath?.by[`remote:${i}`] ?? 0, bId)) as number;
  await A0.page.evaluate(() => (window as any).__tfFolkBreath.qaNow());
  await A0.page.waitForFunction(([i, n]) => ((window as any).__tfFolkBreath?.by[`remote:${i}`] ?? 0) > n, [bId, before] as const, { timeout: 60_000 });
  await figure(A0.page, bId, 1.6, 3.14);
  await A0.page.evaluate(() => (window as any).__tfFolkBreath.qaNow());
  await A0.page.waitForTimeout(250);
  await A0.page.screenshot({ path: 'docs/shots/gfx60-remote-breath-956x440.png' });
  const breath = (await A0.page.evaluate(() => JSON.parse(JSON.stringify((window as any).__tfFolkBreath)))) as { cold: number; by: Record<string, number>; h: Record<string, number> };
  expect(breath.cold).toBeGreaterThanOrEqual(0.45);
  expect(breath.by[`remote:${bId}`]).toBeGreaterThan(before);
  console.log('GFX60', JSON.stringify({ cold: breath.cold, by: breath.by, h: breath.h }));
  console.log('GFX59', JSON.stringify({ dry: dry.gear, rained: rained.gear, soaked: soaked.gear, snowed: snowed.gear, w: await weatherOf(A0.page, bId) }));
  await A0.browser.close();
  await B0.browser.close();
});
