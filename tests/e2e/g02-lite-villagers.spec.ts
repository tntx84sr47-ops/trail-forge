/* eslint-disable @typescript-eslint/no-explicit-any */
import { test, expect, type Page } from '@playwright/test';
import { writeFileSync } from 'node:fs';
import { launch } from './helpers/touch';

/**
 * G02 / T31B: baseline village extras (createNpcMesh, 12 calls each) vs the opt-in light rig (?litevillagers=1) on the same
 * camera, quality and time of day. SwiftShader (CPU): draw calls and triangles are exact renderer.info numbers, frame times
 * only compare the two modes with each other and say nothing about a phone GPU. Needs the T31B files on the branch:
 *   git checkout cc7f8109dc3c69fea6f49b576dae1ab4dd2fa188 -- client/src/render/gfx/villager-lite*
 */
const VP = { width: 956, height: 440 };
const MODES = [
  { id: 'base', query: '' },
  { id: 'lite', query: 'litevillagers=1' },
] as const;
const VILLAGES = ['lakeside', 'ridge', 'forest'];

type Row = Record<string, unknown>;
const rows: Row[] = [];

async function measure(page: Page, frames = 180) {
  return page.evaluate(
    (n) =>
      new Promise<{ p50: number; p95: number; mean: number; heapMB: number | null }>((res) => {
        const ms: number[] = [];
        let last = 0;
        const step = (t: number) => {
          if (last) ms.push(t - last);
          last = t;
          if (ms.length < n) requestAnimationFrame(step);
          else {
            const s = [...ms].sort((a, b) => a - b);
            const q = (p: number) => s[Math.min(s.length - 1, Math.floor(p * s.length))]!;
            res({ p50: q(0.5), p95: q(0.95), mean: ms.reduce((a, b) => a + b, 0) / ms.length, heapMB: (performance as any).memory ? (performance as any).memory.usedJSHeapSize / 1048576 : null });
          }
        };
        requestAnimationFrame(step);
      }),
    frames,
  );
}

for (const mode of MODES) {
  test(`G02 lite villagers: ${mode.id}`, async () => {
    test.setTimeout(900_000);
    const { browser, page } = await launch(VP, mode.query ? `?${mode.query}` : '');
    await page.evaluate(() => document.getElementById('tutSkip')?.click());
    await page.evaluate(() => {
      for (const b of document.querySelectorAll('button')) if (/^(Skip|Пропустить)$/.test((b.textContent ?? '').trim()) && (b as HTMLElement).offsetParent) (b as HTMLElement).click();
    });
    const ids: string[] = await page.evaluate(() => (window as any).__tf.state.villages.map((v: any) => v.id));
    for (const vid of VILLAGES.filter((v) => ids.includes(v))) {
      await page.evaluate((id) => {
        const tf = (window as any).__tf;
        const v = tf.state.villages.find((x: any) => x.id === id);
        tf.state.timeOfDay = 0.4;
        tf.state.weather = 'clear';
        tf.state.player.position.x = v.center.x + 9;
        tf.state.player.position.z = v.center.z + 9;
        tf.state.player.position.y = tf.heightAt(v.center.x + 9, v.center.z + 9) + 0.1;
        tf.command({ type: 'look', yaw: Math.atan2(-9, -9), pitch: -0.12 });
      }, vid);
      // the 135-call ceiling can legitimately hide every baseline extra in a busy village: record 0 instead of failing
      await page.waitForFunction(() => (window as any).__tfWire.probe().village.shown >= 2, null, { timeout: 40_000, polling: 500 }).catch(() => undefined);
      await page.waitForTimeout(2500);
      const p = await page.evaluate(() => (window as any).__tfWire.probe().village);
      if (mode.id === 'lite') test.skip(!p.lite, 'T31B files are not on this branch (see the checkout line in the header)');
      const cost = await page.evaluate(() => {
        const tf = (window as any).__tf;
        const g = tf.scene.children.find((c: any) => c.name === 'g6-village-life');
        const on = tf.sceneInfo();
        g.visible = false;
        const off = tf.sceneInfo();
        g.visible = true;
        return { on: on.drawCalls as number, off: off.drawCalls as number, trisOn: on.triangles as number, trisOff: off.triangles as number };
      });
      const frames = await measure(page);
      await page.screenshot({ path: `docs/shots/g02-lite-${mode.id}-${vid}-956x440.png` });
      rows.push({ mode: mode.id, village: vid, shown: p.shown, total: p.total, declaredBudgetCalls: p.calls, frameCalls: cost.on, extrasCalls: cost.on - cost.off, extrasTris: cost.trisOn - cost.trisOff, frameTris: cost.trisOn, ...frames, errors: await page.evaluate(() => (window as any).__tfWire.errors) });
      console.log(JSON.stringify(rows[rows.length - 1]));
    }
    // close-up: stand 4.5 m from the first visible extra, same for both modes (pose, feet, joints, props)
    {
      const vid = VILLAGES.find((v) => ids.includes(v))!;
      await page.evaluate((id) => {
        const tf = (window as any).__tf;
        const v = tf.state.villages.find((x: any) => x.id === id);
        tf.state.player.position.x = v.center.x + 9;
        tf.state.player.position.z = v.center.z + 9;
      }, vid);
      await page.waitForFunction(() => (window as any).__tfWire.probe().village.shown >= 1, null, { timeout: 60_000, polling: 500 });
      for (const [i, shot] of ['a', 'b'].entries()) {
        await page.evaluate((k) => {
          const tf = (window as any).__tf;
          const at = (window as any).__tfWire.probe().village.at[k] ?? (window as any).__tfWire.probe().village.at[0];
          const px = at.x + 3.2;
          const pz = at.z + 3.2;
          tf.state.player.position.x = px;
          tf.state.player.position.z = pz;
          tf.state.player.position.y = tf.heightAt(px, pz) + 0.1;
          tf.command({ type: 'look', yaw: Math.atan2(at.x - px, at.z - pz), pitch: -0.08 });
        }, i);
        await page.waitForTimeout(1500);
        await page.screenshot({ path: `docs/shots/g02-lite-${mode.id}-closeup-${shot}-956x440.png` });
      }
    }
    // dispose cycle: leaving the village and coming back must not grow geometry/texture counts
    const mem = async () => page.evaluate(() => (window as any).__tf.scene.children.find((c: any) => c.name === 'g6-village-life').children.length as number);
    const g0 = await mem();
    for (let i = 0; i < 3; i++) {
      await page.evaluate(() => {
        const tf = (window as any).__tf;
        tf.state.player.position.x = 5000;
        tf.state.player.position.z = 5000;
      });
      await expect.poll(() => page.evaluate(() => (window as any).__tfWire.probe().village.village), { timeout: 30_000 }).toBeNull();
      await page.evaluate((id) => {
        const tf = (window as any).__tf;
        const v = tf.state.villages.find((x: any) => x.id === id);
        tf.state.player.position.x = v.center.x + 9;
        tf.state.player.position.z = v.center.z + 9;
      }, VILLAGES.find((v) => ids.includes(v))!);
      await page.waitForFunction(() => (window as any).__tfWire.probe().village.village !== null, null, { timeout: 60_000 });
    }
    rows.push({ mode: mode.id, dispose: { extrasBefore: g0, extrasAfter: await mem() } });
    writeFileSync(`docs/qa/g02-lite-${mode.id}.json`, JSON.stringify(rows.filter((r) => r.mode === mode.id), null, 1));
    await browser.close();
  });
}
