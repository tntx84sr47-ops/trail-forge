/* GFX-11 other players' trade packs, two clients in one room (needs build:server). B buys a real trade pack on the server
   (packBuy); A sees the GFX-10 pack crate on B's avatar (remote rig gear-bag); on cancel it goes. 956x440, iPhone path
   (?gpu=1). SwiftShader: not an iPhone FPS claim. */
import { test, expect, type Page } from '@playwright/test';
import { spawn, type ChildProcess } from 'node:child_process';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { launch } from './helpers/touch';
import { closeTogether } from './helpers/exchange';
import { cleanUi, freeView } from './helpers/look';

/* eslint-disable @typescript-eslint/no-explicit-any */
const PORT = 3911;
const QUERY = `?gpu=1&server=ws://127.0.0.1:${PORT}/tf-ws`;
let srv: ChildProcess;

test.beforeAll(async () => {
  srv = spawn('node', ['server/dist/tf2.mjs'], {
    env: { ...process.env, PORT: String(PORT), TF_TEST: '1', TF_DATA: mkdtempSync(join(tmpdir(), 'tf2-gfx11-')) },
    stdio: 'ignore',
  });
  await new Promise((r) => setTimeout(r, 1500));
});
test.afterAll(() => srv.kill());

const api = async (path: string): Promise<any> => (await fetch(`http://127.0.0.1:${PORT}/tf-test/${path}`)).json();
const ev = (page: Page, expr: string) => page.evaluate(`(() => { const tf = window.__tf; return ${expr}; })()`);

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

test('GFX-11: A sees the trade pack on B; it goes when B cancels the haul', async () => {
  test.setTimeout(600_000);
  const A0 = await launch({ width: 956, height: 440 }, QUERY);
  const B0 = await launch({ width: 956, height: 440 }, QUERY);
  await ev(A0.page, `tf.net.createRoom('family')`);
  await A0.page.waitForFunction(() => (window as any).__tf.net.room?.code, null, { timeout: 30_000 });
  const code = (await ev(A0.page, 'tf.net.room.code')) as string;
  await ev(B0.page, `tf.net.joinRoom(${JSON.stringify(code)})`);
  for (const p of [A0.page, B0.page]) {
    await p.waitForFunction(() => (window as any).__tf?.online?.stats?.snaps > 0, null, { timeout: 150_000 });
    await unblock(p);
  }
  await A0.page.waitForFunction(() => (window as any).__tf.net.room?.members.length === 2, null, { timeout: 30_000 });
  const aId = (await ev(A0.page, 'tf.net.playerId')) as string;
  const bId = (await ev(B0.page, 'tf.net.playerId')) as string;
  const vs = (await ev(A0.page, `tf.state.villages.map(v => ({ id: v.id, x: v.center.x, z: v.center.z }))`)) as { id: string; x: number; z: number }[];
  // From the first village to the farthest one (≥ PACK_MIN_DIST), both funded.
  const from = vs[0]!;
  const to = vs.slice(1).sort((a, b) => Math.hypot(b.x - from.x, b.z - from.z) - Math.hypot(a.x - from.x, a.z - from.z))[0]!;
  await api(`stock?room=${code}&village=${from.id}&key=wood&n=80`);
  await api(`stock?room=${code}&village=${to.id}&key=coins&n=500`);
  await api(`place?room=${code}&id=${bId}&x=${from.x}&z=${from.z}&yaw=0`);
  await api(`place?room=${code}&id=${aId}&x=${from.x - 4}&z=${from.z - 1}&yaw=0`);
  await B0.page.waitForTimeout(1500);
  await ev(B0.page, `tf.command({ type: 'packBuy', villageId: ${JSON.stringify(from.id)}, key: 'wood', to: ${JSON.stringify(to.id)}, txId: 'gfx11-buy' })`);
  await A0.page.waitForFunction((id) => !!(window as any).__tf.state.market?.packs?.[id], bId, { timeout: 30_000 });
  await A0.page.waitForFunction((id) => (window as any).__tfRemotePacks?.carriers().includes(id), bId, { timeout: 30_000 });
  const carriers = (await A0.page.evaluate(() => (window as any).__tfRemotePacks.carriers())) as string[];
  // Walk B to open ground beside the village (the hearth's lean-to stands at the centre), A a few metres behind; then look
  // at B from behind and aside on A's screen, from the free direction (eye farthest from every building).
  await api(`place?room=${code}&id=${bId}&x=${from.x + 10}&z=${from.z + 6}&yaw=0`);
  await api(`place?room=${code}&id=${aId}&x=${from.x + 10}&z=${from.z + 2}&yaw=0`);
  await A0.page.waitForTimeout(2500);
  const bPos = (await A0.page.evaluate((id) => (window as any).__tf.remotePlayers().find((r: any) => r.id === id), bId)) as { x: number; y: number; z: number };
  await cleanUi(A0.page);
  await freeView(A0.page, bPos, 3, 1.7, 0.9);
  await A0.page.waitForTimeout(700);
  await A0.page.screenshot({ path: 'docs/shots/gfx11-remote-pack-956x440.png' });
  // GFX-62: B's own weather (GFX-59 model set on A's screen: snowing over takes minutes): snow on the tops of B's pack
  await A0.page.evaluate((id) => {
    const rh = (window as any).__tfRemoteHeld;
    rh.qaWeather = 'clear';
    Object.assign(rh.weathers.get(id).w, { wet: 0.3, low: 0.3, snow: 1 });
  }, bId);
  await A0.page.waitForFunction((id) => ((window as any).__tfRemotePacks?.weather[id]?.snowed ?? 0) > 0, bId, { timeout: 30_000 });
  const packWeather = (await A0.page.evaluate((id) => (window as any).__tfRemotePacks.weather[id], bId)) as { key: string; snowed: number };
  expect(packWeather.key).toMatch(/s\d/);
  await A0.page.addStyleTag({ content: '#hud,#tf-hero-plate{display:none!important}' });
  await freeView(A0.page, bPos, 1.5, 2.4, 1.1);
  await A0.page.waitForTimeout(700);
  await A0.page.screenshot({ path: 'docs/shots/gfx62-remote-pack-snow-956x440.png' });
  await A0.page.evaluate(() => { (window as any).__tfRemoteHeld.qaWeather = null; });
  expect(carriers).toContain(bId);
  // B abandons the haul: the crate leaves B's avatar on A's screen.
  await ev(B0.page, `tf.command({ type: 'packCancel', txId: 'gfx11-cancel' })`);
  await A0.page.waitForFunction((id) => !(window as any).__tf.state.market?.packs?.[id], bId, { timeout: 30_000 });
  await A0.page.waitForTimeout(800);
  const after = (await A0.page.evaluate(() => (window as any).__tfRemotePacks.carriers())) as string[];
  expect(after).not.toContain(bId);
  console.log('GFX11', JSON.stringify({ code, aId, bId, from: from.id, to: to.id, carriers, after }));
  await A0.browser.close();
  await B0.browser.close();
});
