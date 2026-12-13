/* eslint-disable @typescript-eslint/no-explicit-any */
import { test, expect } from '@playwright/test';
import { launch } from './helpers/touch';

/**
 * Real village, phone path (?gpu=1), 956x440.
 * SHOT=before uses the primitive villagers (?npchuman=0). SHOT=after uses the MakeHuman bodies.
 * Three beats: idle, walk, talk, of the nearest person in Lakeside.
 */
const SHOT = process.env.SHOT ?? 'after';

test('village: realistic villagers idle, walk, talk on the phone path', async () => {
  test.setTimeout(240_000);
  const query = SHOT === 'before' ? '?gpu=1&npchuman=0' : '?gpu=1';
  const { browser, page } = await launch({ width: 956, height: 440 }, query);
  await page.evaluate(() => {
    const tf = (window as any).__tf;
    document.getElementById('tutSkip')?.click();
    if (tf.state.quests?.scenes) tf.state.quests.scenes.length = 0;
    if (tf.state.story) tf.state.story.card = null;
    tf.command({ type: 'setQuality', q: 'high' });
    tf.state.timeOfDay = 0.42;
    tf.state.weather = 'clear';
    tf.goVillageCenter('lakeside');
  });
  await page.waitForTimeout(2000);
  if (SHOT !== 'before') {
    await page.waitForFunction(() => (window as any).__tfNpcHuman?.ready > 0, null, { timeout: 60_000 });
    await page.waitForTimeout(1500);
  }
  const place = async (anim: string) => page.evaluate(async (clip) => {
    const tf = (window as any).__tf;
    const p = tf.state.player.position;
    const people = tf.state.npcs.filter((x: any) => !x.hostile);
    const n = people.slice().sort((a: any, b: any) => Math.hypot(a.x - p.x, a.z - p.z) - Math.hypot(b.x - p.x, b.z - p.z))[0];
    if (!n) return null;
    for (const x of people) {
      x.anim = x.id === n.id ? clip : 'idle';
      x.taskKind = 'idle';
      x.cargo = null;
      x.tx = x.x;
      x.tz = x.z;
      x.jobT = 999;
    }
    const px = n.x + Math.sin(n.yaw) * 4.2 + Math.cos(n.yaw) * 1.6;
    const pz = n.z + Math.cos(n.yaw) * 4.2 - Math.sin(n.yaw) * 1.6;
    p.x = px;
    p.z = pz;
    p.y = tf.heightAt(px, pz) + 1;
    tf.command({ type: 'look', yaw: Math.atan2(n.x - px, n.z - pz), pitch: -0.08 });
    tf.scene?.traverse?.((o: any) => {
      if (o.name === 'char-hero' || o.name === 'char-hero-adult' || o.name === 'char-jacqueline' || o.name === 'char-adam') o.visible = false;
    });
    const st = document.getElementById('npc-human-shot') ?? document.createElement('style');
    st.id = 'npc-human-shot';
    st.textContent = '#hud,#panel,.tf-toast,#toasts,#storyCard,.story-card,#tf-horse,#tf-mount{visibility:hidden!important}';
    document.head.appendChild(st);
    await new Promise((r) => setTimeout(r, 1200));
    const info = tf.renderer?.info;
    const boxes: any[] = [];
    const scene = tf.scene;
    const xf = (e: number[], x: number, y: number, z: number) => [
      e[0] * x + e[4] * y + e[8] * z + e[12],
      e[1] * x + e[5] * y + e[9] * z + e[13],
      e[2] * x + e[6] * y + e[10] * z + e[14],
    ];
    scene?.traverse?.((o: any) => {
      if (o.name !== 'npc-human') return;
      o.updateWorldMatrix(true, true);
      const acc = { min: [1e9, 1e9, 1e9], max: [-1e9, -1e9, -1e9], verts: 0 };
      o.traverse((ch: any) => {
        const pos = ch.geometry?.attributes?.position;
        if (!ch.isMesh || !pos) return;
        const e = ch.matrixWorld.elements as number[];
        for (let i = 0; i < pos.count; i += 80) {
          const w = xf(e, pos.getX(i), pos.getY(i), pos.getZ(i));
          for (let k = 0; k < 3; k++) { acc.min[k] = Math.min(acc.min[k], w[k]); acc.max[k] = Math.max(acc.max[k], w[k]); }
          acc.verts++;
        }
      });
      const size = acc.max.map((v: number, k: number) => v - acc.min[k]);
      boxes.push({ size: size.map((v: number) => +v.toFixed(2)), at: acc.min.map((v: number) => +v.toFixed(1)) });
    });
    return {
      id: n.id,
      role: n.role,
      gender: n.gender,
      d: Math.hypot(n.x - p.x, n.z - p.z),
      human: (window as any).__tfNpcHuman ?? null,
      calls: info?.render?.calls ?? null,
      tris: info?.render?.triangles ?? null,
      humans: boxes.slice(0, 4),
    };
  }, anim);

  const idle = await place('idle');
  expect(idle).not.toBeNull();
  await page.screenshot({ path: `docs/shots/npc-human-village-idle-${SHOT}-956x440.png` });
  const walk = await place('walk');
  await page.screenshot({ path: `docs/shots/npc-human-village-walk-${SHOT}-956x440.png` });
  const talk = await place('talk');
  await page.screenshot({ path: `docs/shots/npc-human-village-talk-${SHOT}-956x440.png` });
  console.log(JSON.stringify({ shot: SHOT, idle, walk, talk }));
  if (SHOT !== 'before') {
    expect(idle!.human?.ready).toBeGreaterThan(0);
    expect((idle!.human?.lod0 ?? 0) + (idle!.human?.lod1 ?? 0)).toBeGreaterThan(0);
  }
  await browser.close();
});
