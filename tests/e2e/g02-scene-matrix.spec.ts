/* eslint-disable @typescript-eslint/no-explicit-any */
import { test } from '@playwright/test';
import { mkdirSync, writeFileSync } from 'node:fs';
import { launch } from './helpers/touch';

/**
 * G02: render-cost matrix of the real client on main (no opt-in flags), 956x440, quality low, same camera rule per scene.
 * Scenes: camp, forest, shore, village, rain, night, boss. Draw calls, triangles, geometries and textures are exact
 * renderer.info numbers; frame times are SwiftShader (CPU) and only compare scenes with each other, not a phone GPU.
 * Top offenders: every top-level scene child is hidden in turn and the call/triangle delta is recorded.
 * Output: docs/qa/g02-scene-matrix.json and docs/shots/g02-scene-<id>-956x440.png.
 */
const VP = { width: 956, height: 440 };
const FRAMES = Number(process.env.G02_FRAMES ?? 40);

async function measure(page: any, frames: number) {
  return page.evaluate(
    (n: number) =>
      new Promise<{ p50: number; p95: number; mean: number; heapMB: number | null; frames: number }>((res) => {
        const ms: number[] = [];
        let last = 0;
        const step = (t: number) => {
          if (last) ms.push(t - last);
          last = t;
          if (ms.length < n) requestAnimationFrame(step);
          else {
            const s = [...ms].sort((a, b) => a - b);
            const q = (p: number) => s[Math.min(s.length - 1, Math.floor(p * s.length))]!;
            res({ p50: q(0.5), p95: q(0.95), mean: ms.reduce((a, b) => a + b, 0) / ms.length, heapMB: (performance as any).memory ? (performance as any).memory.usedJSHeapSize / 1048576 : null, frames: ms.length });
          }
        };
        requestAnimationFrame(step);
      }),
    frames,
  );
}

type Scene = { id: string; weather: 'clear' | 'rain' | 'storm'; tod: number; place: string };
const SCENES: Scene[] = [
  { id: 'camp', weather: 'clear', tod: 0.4, place: 'camp' },
  { id: 'forest', weather: 'clear', tod: 0.4, place: 'forest' },
  { id: 'shore', weather: 'clear', tod: 0.4, place: 'shore' },
  { id: 'village', weather: 'clear', tod: 0.4, place: 'village' },
  { id: 'rain', weather: 'rain', tod: 0.4, place: 'camp' },
  { id: 'night', weather: 'clear', tod: 0.03, place: 'camp' },
  { id: 'rain-night', weather: 'rain', tod: 0.03, place: 'camp' },
  { id: 'boss', weather: 'clear', tod: 0.5, place: 'boss' },
];

test('G02: scene cost matrix on the real client', async () => {
  test.setTimeout(3_000_000);
  const { browser, page } = await launch(VP);
  await page.evaluate(() => {
    document.getElementById('tutSkip')?.click();
    for (const b of document.querySelectorAll('button')) if (/^(Skip|Пропустить)$/.test((b.textContent ?? '').trim()) && (b as HTMLElement).offsetParent) (b as HTMLElement).click();
  });
  mkdirSync('docs/shots', { recursive: true });
  const rows: any[] = [];
  for (const sc of SCENES) {
    await page.evaluate((sc: Scene) => {
      const tf = (window as any).__tf;
      const st = tf.state;
      const toward = (ax: number, az: number, bx: number, bz: number) => Math.atan2(bx - ax, bz - az);
      let px = st.camp.x, pz = st.camp.z, yaw = 0;
      if (sc.place === 'camp') {
        const h = toward(st.camp.x, st.camp.z, st.lake.x, st.lake.z);
        px = st.camp.x + Math.sin(h) * 12; pz = st.camp.z + Math.cos(h) * 12; yaw = h + Math.PI;
      }
      if (sc.place === 'forest') {
        const cell = new Map<string, any>();
        for (const r of st.resources) {
          if (r.kind !== 'tree' || r.hp <= 0) continue;
          const d = Math.hypot(r.x - st.camp.x, r.z - st.camp.z);
          if (d > 160 || d < 25) continue;
          const k = `${Math.floor(r.x / 30)},${Math.floor(r.z / 30)}`;
          const c = cell.get(k) ?? { n: 0, x: 0, z: 0 };
          c.n++; c.x += r.x; c.z += r.z;
          cell.set(k, c);
        }
        let best = { n: 0, x: st.camp.x + 40, z: st.camp.z + 40 };
        for (const c of cell.values()) if (c.n > best.n) best = { n: c.n, x: c.x / c.n, z: c.z / c.n };
        px = best.x - (best.x - st.camp.x) * 0.3; pz = best.z - (best.z - st.camp.z) * 0.3;
        yaw = toward(st.camp.x, st.camp.z, best.x, best.z);
      } else if (sc.place === 'shore') {
        const h = toward(st.camp.x, st.camp.z, st.lake.x, st.lake.z);
        px = st.lake.x - Math.sin(h) * 86; pz = st.lake.z - Math.cos(h) * 86; yaw = h;
      } else if (sc.place === 'village') {
        const v = st.villages[0].center;
        px = v.x + 9; pz = v.z + 9; yaw = Math.atan2(-9, -9);
      } else if (sc.place === 'boss') {
        px = 735 - 12; pz = 470; yaw = Math.PI / 2;
      }
      if (st.combat) st.combat.bosses.length = 0;
      st.player.position.x = px; st.player.position.z = pz; st.player.position.y = tf.heightAt(px, pz) + 0.1;
      tf.command({ type: 'look', yaw, pitch: -0.12 });
      if (st.quests?.scenes) st.quests.scenes.length = 0;
      if (st.story) st.story.card = null;
      st.vitals.hp = st.vitals.maxHp;
      clearInterval((window as any).__pin);
      (window as any).__pin = setInterval(() => { st.weather = sc.weather; st.timeOfDay = sc.tod; }, 100);
      st.weather = sc.weather; st.timeOfDay = sc.tod;
    }, sc);
    if (sc.place === 'boss') {
      await page.waitForFunction(() => ((window as any).__tf.state.combat?.bosses ?? []).length > 0, null, { timeout: 40_000, polling: 500 }).catch(() => undefined);
      await page.evaluate(() => {
        const tf = (window as any).__tf;
        const b = tf.state.combat?.bosses?.[0];
        if (!b) return;
        const p = tf.state.player.position;
        p.x = b.x - 12; p.z = b.z; p.y = tf.heightAt(p.x, p.z) + 0.1;
        tf.command({ type: 'look', yaw: Math.PI / 2, pitch: -0.25 });
      });
    }
    await page.waitForTimeout(6000);
    const frames = await measure(page, FRAMES);
    const info = await page.evaluate(() => {
      const tf = (window as any).__tf;
      const base = tf.sceneInfo();
      const groups: { name: string; type: string; calls: number; tris: number }[] = [];
      for (const c of tf.scene.children) {
        if (!c.visible) continue;
        c.visible = false;
        const off = tf.sceneInfo();
        c.visible = true;
        const calls = base.drawCalls - off.drawCalls;
        if (calls > 0 || base.triangles - off.triangles > 0) groups.push({ name: c.name || c.type, type: c.type, calls, tris: base.triangles - off.triangles });
      }
      const byCalls = [...groups].sort((a, b) => b.calls - a.calls).slice(0, 5);
      groups.sort((a, b) => b.tris - a.tris);
      return { base, groups: groups.slice(0, 5), byCalls, bosses: (tf.state.combat?.bosses ?? []).map((b: any) => b.id), mem: tf.gpuMem?.() ?? null };
    });
    await page.screenshot({ path: `docs/shots/g02-scene-${sc.id}-956x440.png` });
    const row = { id: sc.id, weather: sc.weather, tod: sc.tod, calls: info.base.drawCalls, tris: info.base.triangles, geometries: info.base.geometries, textures: info.base.textures, rain: info.base.rain, shadows: info.base.shadows, bosses: info.bosses, top5ByTris: info.groups, top5ByCalls: info.byCalls, mem: info.mem, ...frames };
    rows.push(row);
    console.log(JSON.stringify({ ...row, mem: undefined }));
    writeFileSync('docs/qa/g02-scene-matrix.json', JSON.stringify({ renderer: 'SwiftShader', physicalPhone: false, quality: 'low', frames: FRAMES, rows }, null, 2));
  }
  await browser.close();
});
