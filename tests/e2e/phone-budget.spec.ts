/* eslint-disable @typescript-eslint/no-explicit-any */
/**
 * GX-BUDGET: FLOW…LIFE stack must hold the iPhone draw cap (146) on 5 cameras.
 * Measures draws / tris / texture memory; asserts shadows stay on; fails when over cap.
 * Shots: docs/shots/phone-budget-{scene}-{before,after}-956x440.png
 */
import { test, expect } from '@playwright/test';
import fs from 'node:fs';
import path from 'node:path';
import { launch } from './helpers/touch';
import { drawCensus } from './helpers/draw-census';
import { PHONE_DRAW_CAP } from '../../client/src/render/phone-budget-model.ts';

type Row = {
  scene: string;
  mode: 'before' | 'after';
  draws: number;
  tris: number;
  census: number;
  main: number;
  shadow: number;
  shadowsOn: boolean;
  texMB: number;
  level: number;
};

const SCENES = ['camp', 'forest', 'lake', 'river-rain', 'night'] as const;

async function boot(page: any) {
  await page.evaluate(async () => {
    const tf = (window as any).__tf;
    document.getElementById('tutSkip')?.click();
    const gate = document.getElementById('rotateGate');
    if (gate) (gate as HTMLElement).hidden = true;
    if (tf.state.quests?.scenes) tf.state.quests.scenes.length = 0;
    if (tf.state.story) tf.state.story.card = null;
    tf.state.batterySaver = false;
    tf.command({ type: 'setQuality', q: 'high' });
    const hud = document.getElementById('ui-root');
    if (hud) (hud as HTMLElement).style.visibility = 'hidden';
    for (const id of ['sun-glow', 'fire-glow', 'tf-grade']) {
      const el = document.getElementById(id);
      if (el) (el as HTMLElement).style.display = 'none';
    }
    await new Promise((r) => setTimeout(r, 400));
  });
}

async function place(page: any, scene: (typeof SCENES)[number]) {
  await page.evaluate(async (scene) => {
    const tf = (window as any).__tf;
    const s = tf.state;
    tf.camAt(null);
    s.wind = 0.4;
    const stand = (x: number, z: number, yaw: number, pitch = -0.04) => {
      s.player.position.x = x;
      s.player.position.z = z;
      s.player.position.y = tf.heightAt ? tf.heightAt(x, z) + 1 : s.player.position.y;
      s.player.yaw = yaw;
      s.player.pitch = pitch;
      tf.command({ type: 'look', yaw, pitch });
    };
    if (scene === 'camp') {
      s.weather = 'clear';
      s.timeOfDay = 0.42;
      tf.goCamp();
      tf.lookTrees();
      tf.command({ type: 'look', yaw: 0.35, pitch: -0.02 });
    } else if (scene === 'forest') {
      s.weather = 'clear';
      s.timeOfDay = 0.36;
      stand(-270, -215, -Math.PI / 2 - 0.5, 0.08);
    } else if (scene === 'lake') {
      s.weather = 'clear';
      s.timeOfDay = 0.42;
      tf.goLake?.();
      const lake = s.lake;
      stand(lake.x - 22, lake.z - 14, Math.atan2(22, 14));
    } else if (scene === 'river-rain') {
      s.weather = 'rain';
      s.wind = 0.9;
      s.timeOfDay = 0.45;
      const flow = (window as any).__tfPhoneFlow?.read?.();
      if (flow?.riverLook) tf.camAt(flow.riverLook.from, flow.riverLook.at);
      else if (flow?.rapidLook) tf.camAt(flow.rapidLook.from, flow.rapidLook.at);
      else {
        tf.goLake?.();
        const lake = s.lake;
        stand(lake.x + 40, lake.z - 30, Math.atan2(-40, 30));
      }
    } else {
      s.weather = 'clear';
      s.timeOfDay = 0.97;
      tf.goCamp();
      tf.command({ type: 'look', yaw: 3.1, pitch: -0.04 });
    }
    await new Promise((r) => setTimeout(r, 280));
  }, scene);
}

async function measure(page: any): Promise<Omit<Row, 'scene' | 'mode'>> {
  const base = await page.evaluate(() => {
    const tf = (window as any).__tf;
    const info = tf.sceneInfo();
    const mem = tf.gpuMem?.() ?? {};
    const bud = (window as any).__tfPhoneBudget?.read?.() ?? { level: 0 };
    const texBytes = Number(mem.scene?.textureBytes ?? mem.gl?.textureBytes ?? 0);
    return {
      draws: info.drawCalls as number,
      tris: info.triangles as number,
      shadowsOn: !!info.shadows,
      texMB: +(texBytes / (1024 * 1024)).toFixed(1),
      level: bud.level as number,
    };
  });
  const census = await drawCensus(page);
  return {
    ...base,
    census: census.total,
    main: census.main,
    shadow: census.shadow,
  };
}

test('phone budget: 5 cameras hold 146 draws with shadows on', async () => {
  test.setTimeout(420_000);
  const errors: string[] = [];
  const rows: Row[] = [];
  const { browser, page } = await launch({ width: 956, height: 440 }, '?gpu=1&world=2&mem=1');
  page.on('console', (m) => {
    if (/Shader Error|program not valid/.test(m.text())) errors.push(m.text().slice(0, 240));
  });
  await boot(page);

  for (const scene of SCENES) {
    // BEFORE — budget forced off (full FLOW…LIFE stack).
    await page.evaluate(() => {
      (window as any).__tfPhoneBudget?.force?.('off');
      (window as any).__tfPhoneBudget?.setLevel?.(0);
    });
    await place(page, scene);
    const before = await measure(page);
    rows.push({ scene, mode: 'before', ...before });
    await page.locator('canvas').first().screenshot({
      path: `docs/shots/phone-budget-${scene}-before-956x440.png`,
    });
    console.log('GX-BUDGET before', scene, before);

    // AFTER — climb shed ladder until under cap; shadows stay on.
    await page.evaluate(async () => {
      const bud = (window as any).__tfPhoneBudget;
      const tf = (window as any).__tf;
      bud?.force?.('auto');
      for (let lv = 0; lv <= 10; lv++) {
        bud?.setLevel?.(lv);
        await new Promise((r) => requestAnimationFrame(r));
        await new Promise((r) => requestAnimationFrame(r));
        if (tf.sceneInfo().drawCalls <= 146) break;
      }
    });
    const after = await measure(page);
    rows.push({ scene, mode: 'after', ...after });
    await page.locator('canvas').first().screenshot({
      path: `docs/shots/phone-budget-${scene}-after-956x440.png`,
    });
    console.log('GX-BUDGET after', scene, after);
    expect(after.draws, `${scene} draws ≤ ${PHONE_DRAW_CAP}`).toBeLessThanOrEqual(PHONE_DRAW_CAP);
    expect(after.shadowsOn, `${scene} sun shadows stay on`).toBe(true);
  }

  await browser.close();

  const out = path.resolve('docs/perf/phone-budget-scenes.json');
  fs.mkdirSync(path.dirname(out), { recursive: true });
  fs.writeFileSync(out, JSON.stringify({ cap: PHONE_DRAW_CAP, rows, at: new Date().toISOString() }, null, 2));
  console.log('GX-BUDGET wrote', out);
  expect(errors, errors.join('\n')).toEqual([]);
});
