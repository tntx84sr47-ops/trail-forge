/* eslint-disable @typescript-eslint/no-explicit-any */
import { test, expect } from '@playwright/test';
import { launch } from './helpers/touch';

/**
 * Phone path, 956x440, first person so the hero does not cover the villager.
 * SHOT=before is the flat MakeHuman colour. SHOT=after is the scanned skin, linen and leather.
 */
const SHOT = process.env.SHOT ?? 'after';

test('village surfaces: idle, talk, and rain on the phone path', async () => {
  test.setTimeout(240_000);
  const query = SHOT === 'before' ? '?gpu=1&npcsurface=0' : '?gpu=1';
  const { browser, page } = await launch({ width: 956, height: 440 }, query);
  await page.evaluate(() => {
    const tf = (window as any).__tf;
    document.getElementById('tutSkip')?.click();
    if (tf.state.quests?.scenes) tf.state.quests.scenes.length = 0;
    if (tf.state.story) tf.state.story.card = null;
    tf.command({ type: 'setQuality', q: 'high' });
    tf.command({ type: 'setCameraMode', mode: 'first' });
    tf.state.timeOfDay = 0.42;
    tf.state.weather = 'clear';
    tf.goVillageCenter('lakeside');
  });
  await page.waitForFunction(() => (window as any).__tfNpcHuman?.ready > 0, null, { timeout: 60_000 });
  await page.waitForTimeout(1200);

  const place = (mode: string) => page.evaluate(async (beat) => {
    const tf = (window as any).__tf;
    const p = tf.state.player.position;
    const people = tf.state.npcs.filter((x: any) => !x.hostile);
    const n = people.slice().sort((a: any, b: any) => Math.hypot(a.x - p.x, a.z - p.z) - Math.hypot(b.x - p.x, b.z - p.z))[0];
    if (!n) return null;
    const rain = beat === 'rain';
    tf.state.weather = rain ? 'rain' : 'clear';
    tf.state.timeOfDay = rain ? 0.5 : beat === 'sleep' ? 0.95 : 0.42;
    const partner = people.find((x: any) => x.id !== n.id);
    for (const x of people) {
      x.anim = beat === 'talk' && x.id === n.id ? 'talk' : 'idle';
      x.taskKind = 'idle';
      x.cargo = null;
      x.jobT = 999;
      if (x.id === n.id) continue;
      const beside = beat === 'pair' && x === partner;
      x.x = beside ? n.x + 1.3 : n.x + 14;
      x.z = beside ? n.z + 0.2 : n.z + 14;
      x.tx = x.x;
      x.tz = x.z;
      if (beside) x.yaw = Math.atan2(n.x - x.x, n.z - x.z);
    }
    const home = people.map((x: any) => ({ id: x.id, x: x.x, z: x.z, yaw: x.yaw, anim: x.anim }));
    const dist = beat === 'talk' || beat === 'sleep' ? 1.7 : 2.2;
    // Stand in front of the body (group yaw, three.js +Z) and a little to the side.
    const front = () => {
      const px = n.x + Math.sin(n.yaw) * dist + Math.cos(n.yaw) * 0.45;
      const pz = n.z + Math.cos(n.yaw) * dist - Math.sin(n.yaw) * 0.45;
      p.x = px;
      p.z = pz;
      p.y = tf.heightAt(px, pz);
      tf.state.cameraMode = 'first';
      tf.command({ type: 'look', yaw: Math.atan2(n.x - px, n.z - pz), pitch: -0.06 });
    };
    const pin = () => {
      for (const h of home) {
        const x = people.find((q: any) => q.id === h.id);
        if (!x) continue;
        x.x = h.x; x.z = h.z; x.yaw = h.yaw; x.anim = h.anim;
        x.tx = h.x; x.tz = h.z; x.jobT = 999; x.taskKind = 'idle';
      }
      front();
      tf.scene?.traverse?.((o: any) => {
        if (typeof o.name === 'string' && o.name.startsWith('char-')) o.visible = false;
      });
    };
    pin();
    const timer = setInterval(pin, 50);
    const st = document.getElementById('npc-human-shot') ?? document.createElement('style');
    st.id = 'npc-human-shot';
    st.textContent = '#hud,#panel,.tf-toast,#toasts,#storyCard,.story-card,#tf-horse,#tf-mount{visibility:hidden!important}';
    document.head.appendChild(st);
    await new Promise((r) => setTimeout(r, 1400));
    clearInterval(timer);
    pin();
    let meshes = 0;
    let tris = 0;
    const mats: string[] = [];
    tf.scene?.traverse?.((o: any) => {
      if (o.name !== 'npc-human' || !o.visible) return;
      o.traverse((ch: any) => {
        if (!ch.isMesh || !ch.visible) return;
        meshes++;
        const idx = ch.geometry?.index;
        tris += idx ? idx.count / 3 : (ch.geometry?.attributes?.position?.count ?? 0) / 3;
        const m = Array.isArray(ch.material) ? ch.material[0] : ch.material;
        if (mats.length < 8) mats.push(`${m?.name}:${m?.map?.image?.width ?? 0}`);
      });
    });
    const cost = tf.frameCost?.() ?? null;
    return {
      id: n.id,
      human: (window as any).__tfNpcHuman ?? null,
      npcMeshes: meshes,
      npcTris: Math.round(tris),
      mats,
      calls: cost?.calls ?? null,
      tris: cost?.triangles ?? null,
    };
  }, mode);

  const idle = await place('idle');
  expect(idle).not.toBeNull();
  await page.screenshot({ path: `docs/shots/npc-day-idle-${SHOT}-956x440.png` });
  const talk = await place('talk');
  await page.screenshot({ path: `docs/shots/npc-day-talk-${SHOT}-956x440.png` });
  const rain = await place('rain');
  await page.screenshot({ path: `docs/shots/npc-day-rain-${SHOT}-956x440.png` });
  const pair = await place('pair');
  await page.screenshot({ path: `docs/shots/npc-day-pair-${SHOT}-956x440.png` });
  const sleep = await place('sleep');
  await page.screenshot({ path: `docs/shots/npc-day-sleep-${SHOT}-956x440.png` });
  console.log(JSON.stringify({ shot: SHOT, idle, talk, rain, pair, sleep }));
  expect(idle!.human?.ready).toBeGreaterThan(0);
  expect(idle!.npcTris).toBeGreaterThan(1000);
  const bound = (idle!.mats as string[]).some((s) => s.startsWith('H_Skin:1024'));
  expect(bound).toBe(SHOT !== 'before');
  await browser.close();
});
