/* GFX-17 other members hold their real tool, and it shows their grade and wear; their gear shows its wear. Two clients in
   one room (needs build:server). B gets real graded instances from the server (/tf-test/give with uid, g, dur) and
   equips them with real commands (equipTool / equipUid); A sees them on B's avatar. 956x440, iPhone path (?gpu=1).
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
const PORT = 3917;
const QUERY = `?gpu=1&server=ws://127.0.0.1:${PORT}/tf-ws`;
let srv: ChildProcess;

test.beforeAll(async () => {
  srv = spawn('node', ['server/dist/tf2.mjs'], {
    env: { ...process.env, PORT: String(PORT), TF_TEST: '1', TF_DATA: mkdtempSync(join(tmpdir(), 'tf2-gfx17-')) },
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
async function closeUp(page: Page, id: string, d = 0.9, ang = Number(process.env.GFX17_ANG ?? 0.8)) {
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

test('GFX-17: A sees the tool B holds, with B\'s grade and wear; B\'s worn coat shows its wear', async () => {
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
  // The camp yard (no meadow grass within 6 m of the camp, so the axe head hanging at knee height is not hidden), B facing
  // +z, A a few metres away.
  const camp = (await ev(A0.page, `({ x: tf.state.camp.x, z: tf.state.camp.z })`)) as { x: number; z: number };
  const bx = camp.x + 4, bz = camp.z - 3;
  await api(`place?room=${code}&id=${bId}&x=${bx}&z=${bz}&yaw=0`);
  await api(`place?room=${code}&id=${aId}&x=${bx + 4}&z=${bz - 3}&yaw=0`);

  // 1) Legendary axe at full condition.
  expect(await api(`give?room=${code}&id=${bId}&item=axe&uid=gfx17-axe-l&g=4`)).toEqual({ ok: true });
  await B0.page.waitForFunction(() => (window as any).__tf.state.inventory.some((r: any) => r.uid === 'gfx17-axe-l'), null, { timeout: 30_000 });
  await ev(B0.page, `tf.command({ type: 'equipTool', uid: 'gfx17-axe-l' })`);
  await A0.page.waitForFunction((i) => (window as any).__tfRemoteHeld?.members[i]?.tool === 'axe' && (window as any).__tfRemoteHeld.members[i].metal >= 0, bId, { timeout: 30_000 });
  const legendary = (await rec(A0.page, bId))!;
  expect(legendary.socket).toBe(true);
  expect(legendary.key).toContain('axe');
  await cleanUi(A0.page);
  await hideOneOffs(A0.page);
  await closeUp(A0.page, bId);
  await A0.page.screenshot({ path: 'docs/shots/gfx17-remote-axe-legendary-956x440.png' });
  if (process.env.GFX17_PROBE) {
    const dbg = await A0.page.evaluate(async (i) => {
      const H = (window as any).__tfRemoteHeld;
      const root = H.scene.getObjectByName(`remote-${i}`);
      const sock = root.getObjectByName('hero-held-tool');
      const THREE = await import('/node_modules/.vite/deps/three.js' as any).catch(() => null);
      const chain: string[] = [];
      for (let o = sock; o; o = o.parent) chain.push(`${o.name || o.type}:${o.visible ? 1 : 0}:${o.scale.x.toFixed(2)}`);
      let size = null;
      if (THREE && sock.children[0]) { const b = new THREE.Box3().setFromObject(sock.children[0]); size = b.getSize(new THREE.Vector3()).toArray(); }
      return { where: H.where(i), root: root.position.toArray(), kids: sock.children.length, child: sock.children[0]?.name, chain, size, rp: (window as any).__tf.remotePlayers() };
    }, bId);
    console.log('PROBE', JSON.stringify(dbg));
    const meshes = await A0.page.evaluate((i) => {
      const sock = (window as any).__tfRemoteHeld.scene.getObjectByName(`remote-${i}`).getObjectByName('hero-held-tool');
      const out: string[] = [];
      sock.traverse((o: any) => { if (o.isMesh) out.push(`${o.visible ? 1 : 0}:${o.material?.visible}:${o.material?.opacity}:${o.layers.mask}`); });
      return out;
    }, bId);
    console.log('MESHES', JSON.stringify(meshes));
    const bb = await A0.page.evaluate((i) => {
      const H = (window as any).__tfRemoteHeld;
      const root = H.scene.getObjectByName(`remote-${i}`);
      const sock = root.getObjectByName('hero-held-tool');
      const e = sock.matrixWorld.elements;
      const ax = sock.children[0];
      const pts: number[][] = [];
      ax.traverse((o: any) => { if (o.isMesh) { o.geometry.computeBoundingBox(); const m = o.matrixWorld.elements; pts.push([+(m[12] - root.position.x).toFixed(2), +(m[13] - root.position.y).toFixed(2), +(m[14] - root.position.z).toFixed(2), o.geometry.type]); } });
      return { sock: [e[12] - root.position.x, e[13] - root.position.y, e[14] - root.position.z].map((v) => +v.toFixed(2)), pts, rootRot: root.rotation.toArray() };
    }, bId);
    console.log('BB', JSON.stringify(bb));
    for (const a of [0, 1.57, 3.14, 4.71, 0.8, 2.4]) {
      await closeUp(A0.page, bId, a === 0.8 || a === 2.4 ? 3 : 1.3, a);
      await A0.page.screenshot({ path: `${process.env.GFX17_PROBE}/probe-${a}.png` });
    }
  }

  // 2) A standard axe that is nearly broken, and a canvas coat worn to almost nothing.
  const max = (await ev(B0.page, `tf.state.inventory.find(r => r.uid === 'gfx17-axe-l').dur`)) as number | undefined;
  expect(await api(`give?room=${code}&id=${bId}&item=axe&uid=gfx17-axe-w&g=0&dur=1`)).toEqual({ ok: true });
  expect(await api(`give?room=${code}&id=${bId}&item=canvas_coat&uid=gfx17-coat&g=1&dur=1`)).toEqual({ ok: true });
  await B0.page.waitForFunction(() => (window as any).__tf.state.inventory.some((r: any) => r.uid === 'gfx17-coat'), null, { timeout: 30_000 });
  await ev(B0.page, `tf.command({ type: 'equipTool', uid: 'gfx17-axe-w' })`);
  await ev(B0.page, `tf.command({ type: 'equipUid', uid: 'gfx17-coat' })`);
  await A0.page.waitForFunction(([i, k]) => {
    const m = (window as any).__tfRemoteHeld?.members[i];
    return m && m.key && m.key !== k && m.gear?.chest?.color >= 0;
  }, [bId, legendary.key] as const, { timeout: 30_000 });
  const worn = (await rec(A0.page, bId))!;
  expect(worn.tool).toBe('axe');
  expect(worn.metal).not.toBe(legendary.metal);
  expect(worn.gear.chest!.key).toMatch(/^canvas_coat\|0$/);
  await closeUp(A0.page, bId);
  await A0.page.screenshot({ path: 'docs/shots/gfx17-remote-axe-worn-956x440.png' });
  await closeUp(A0.page, bId, 2.2);
  await A0.page.screenshot({ path: 'docs/shots/gfx17-remote-worn-coat-956x440.png' });

  // 3) B puts the axe away (empty hotbar slot): A sees B's hand empty.
  const empty = (await ev(B0.page, `tf.state.hotbar.findIndex(x => !x)`)) as number;
  if (empty >= 0) {
    await ev(B0.page, `tf.command({ type: 'hotbar', slot: ${empty} })`);
    await A0.page.waitForFunction((i) => (window as any).__tfRemoteHeld?.members[i]?.tool === null, bId, { timeout: 30_000 });
  }
  console.log('GFX17', JSON.stringify({ code, aId, bId, max, legendary, worn, empty }));
  await A0.browser.close();
  await B0.browser.close();
});
