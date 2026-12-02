import { test, expect } from '@playwright/test';
import path from 'node:path';
import { launch } from './helpers/touch';

type Tf = {
  command: (c: unknown) => void;
  state: Record<string, any>;
  goCamp: () => void;
  goVillage?: (id?: string) => void;
  lookTrees: () => void;
  tick: (dt: number) => void;
  sceneInfo: () => { drawCalls: number; triangles?: number };
};
declare global {
  interface Window {
    __tf: Tf;
  }
}

const SCENES: { id: string; run: () => void }[] = [
  {
    id: 'camp',
    run: () => {
      const tf = window.__tf;
      tf.state.timeOfDay = 0.42;
      tf.state.weather = 'clear';
      tf.goCamp();
      tf.lookTrees();
      tf.command({ type: 'look', yaw: 3.1, pitch: 0.06 });
    },
  },
  {
    id: 'forest',
    run: () => {
      const tf = window.__tf;
      tf.state.timeOfDay = 0.36;
      tf.state.weather = 'clear';
      tf.lookTrees();
      tf.command({ type: 'look', yaw: 1.05, pitch: 0.12 });
    },
  },
  {
    id: 'lake',
    run: () => {
      const tf = window.__tf;
      const s = tf.state;
      s.timeOfDay = 0.42;
      s.weather = 'clear';
      s.player.position.x = s.lake.x - 84;
      s.player.position.z = s.lake.z + 30;
      s.player.yaw = Math.atan2(84, -30);
      s.player.pitch = 0.04;
    },
  },
  {
    id: 'village',
    run: () => {
      const tf = window.__tf;
      tf.state.timeOfDay = 0.4;
      tf.state.weather = 'clear';
      tf.goVillage?.('meadow');
      tf.command({ type: 'look', yaw: 0.2, pitch: 0.06 });
    },
  },
  {
    id: 'sunset',
    run: () => {
      const tf = window.__tf;
      tf.goCamp();
      tf.state.timeOfDay = 0.68;
      tf.state.weather = 'clear';
      tf.command({ type: 'look', yaw: -0.6, pitch: 0.1 });
    },
  },
  {
    id: 'night',
    run: () => {
      const tf = window.__tf;
      tf.goCamp();
      tf.state.timeOfDay = 0.97;
      tf.state.weather = 'clear';
      const s = tf.state;
      const fx = s.camp.x + 2.6;
      const fz = s.camp.z - 1.4;
      const len = Math.hypot(2.6, -1.4);
      const dx = 2.6 / len;
      const dz = -1.4 / len;
      s.player.position.x = fx + dx * 4.5;
      s.player.position.z = fz + dz * 4.5;
      s.player.yaw = Math.atan2(-dx, -dz);
      s.player.pitch = -0.1;
    },
  },
];

test('ART-TARGET: six GPU-path shots', async () => {
  test.setTimeout(240_000);
  const { browser, page } = await launch({ width: 844, height: 390 }, '?gpu=1');
  await page.evaluate(() => {
    window.__tf.command({ type: 'setQuality', q: 'high' });
    for (const id of ['hud', 'tutorial', 'tfThought']) {
      const el = document.getElementById(id);
      if (el) el.style.display = 'none';
    }
  });
  await page.waitForTimeout(2500);
  const draws: Record<string, number> = {};
  for (const sc of SCENES) {
    await page.evaluate(`(${sc.run.toString()})()`);
    await page.waitForTimeout(3500);
    const info = await page.evaluate(() => window.__tf.sceneInfo());
    console.log('ART', sc.id, JSON.stringify(info));
    draws[sc.id] = info.drawCalls;
    await page.screenshot({ path: path.resolve(`docs/shots/ART-${sc.id}-land.png`) });
  }
  console.log("DRAWS", JSON.stringify(draws));
  await browser.close();
});
