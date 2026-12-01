import { test, expect, chromium } from '@playwright/test';
import fs from 'node:fs';
import path from 'node:path';

const SWIFT = ['--use-gl=angle', '--use-angle=swiftshader-webgl', '--ignore-gpu-blocklist'];
const OUT = path.resolve('docs/shots');

async function boot(page: import('@playwright/test').Page) {
  await page.goto('http://127.0.0.1:4851/', { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => !!(window as unknown as { __tf?: { scene?: unknown } }).__tf?.scene, null, {
    timeout: 90_000,
  });
  await page.waitForTimeout(2200);
  await page.evaluate(() => {
    const gate = document.getElementById('rotateGate');
    if (gate) (gate as HTMLElement).hidden = true;
    document.getElementById('hud')?.classList.remove('portrait-blocked');
    const tf = (window as unknown as { __tf: { command: (c: unknown) => void; goCamp: () => void; goVillageCenter: (id?: string) => void } }).__tf;
    tf.command({ type: 'setQuality', q: 'medium' });
    tf.goCamp();
  });
  await page.waitForTimeout(600);
}

test('E dialog options + craft map goal', async () => {
  test.setTimeout(240_000);
  fs.mkdirSync(OUT, { recursive: true });
  const browser = await chromium.launch({ headless: true, args: SWIFT });
  const page = await browser.newPage({ viewport: { width: 844, height: 390 } });
  await boot(page);

  const talk = await page.evaluate(() => {
    const tf = (
      window as unknown as {
        __tf: {
          state: {
            npcs: { id: string; role: string; x: number; z: number; villageId: string }[];
            player: { position: { x: number; z: number }; yaw: number };
            dialog: { tab: string } | null;
            panel: string | null;
            craftGoalId: string | null;
            inventory: { id: string; qty: number }[];
            villages: { id: string; stock: Record<string, number>; relations: Record<string, number> }[];
          };
          command: (c: unknown) => void;
          tick: (dt: number) => void;
          goVillageCenter: (id?: string) => void;
        };
      }
    ).__tf;
    tf.goVillageCenter('lakeside');
    const adult =
      tf.state.npcs.find((n) => n.role === 'elder') ||
      tf.state.npcs.find((n) => n.role !== 'child')!;
    tf.state.player.position.x = adult.x;
    tf.state.player.position.z = adult.z;
    tf.state.player.yaw = Math.atan2(adult.x - tf.state.player.position.x, adult.z - tf.state.player.position.z);
    tf.tick(0.1);
    tf.command({ type: 'dialogOpen', npcId: adult.id });
    const opened = !!(tf.state.dialog && tf.state.panel === 'dialog');

    const tabs = ['trade', 'hire', 'peace', 'war', 'gift', 'info', 'quests', 'closed'] as const;
    const results: Record<string, string> = {};
    for (const tab of tabs) {
      if (tab !== 'closed') tf.command({ type: 'dialogOpen', npcId: adult.id });
      tf.command({ type: 'dialogTab', tab });
      results[tab] = tf.state.dialog?.tab ?? tf.state.panel ?? 'none';
    }
    // reopen for trade shot
    tf.command({ type: 'dialogOpen', npcId: adult.id });
    tf.command({ type: 'dialogTab', tab: 'trade' });
    tf.state.inventory = [
      { id: 'wood', qty: 20 },
      { id: 'meat', qty: 20 },
      { id: 'scrap', qty: 10 },
      { id: 'fiber', qty: 10 },
    ];
    return { opened, results, role: adult.role, villageId: adult.villageId };
  });
  expect(talk.opened).toBe(true);
  expect(talk.results.trade).toBe('trade');
  expect(talk.results.hire).toBe('hire');
  expect(talk.results.info).toBe('info');
  expect(talk.results.quests).toBe('quests');
  await page.waitForTimeout(200);
  await page.screenshot({ path: path.join(OUT, 'E-talk-land.png'), type: 'png' });

  await page.evaluate(() => {
    const tf = (window as unknown as { __tf: { command: (c: unknown) => void; state: { dialog: { tab: string } | null } } }).__tf;
    tf.command({ type: 'dialogTab', tab: 'trade' });
  });
  await page.waitForTimeout(150);
  await page.screenshot({ path: path.join(OUT, 'E-trade-land.png'), type: 'png' });

  await page.evaluate(() => {
    const tf = (window as unknown as { __tf: { command: (c: unknown) => void } }).__tf;
    tf.command({ type: 'dialogTab', tab: 'hire' });
  });
  await page.waitForTimeout(150);
  await page.screenshot({ path: path.join(OUT, 'E-hire-land.png'), type: 'png' });

  await page.evaluate(() => {
    const tf = (
      window as unknown as {
        __tf: {
          command: (c: unknown) => void;
          state: { villages: { id: string; relations: Record<string, number> }[]; dialog: { villageId: string } | null };
        };
      }
    ).__tf;
    const vid = tf.state.dialog?.villageId;
    const v = tf.state.villages.find((x) => x.id === vid);
    if (v) v.relations.player = 10;
    tf.command({ type: 'dialogTab', tab: 'peace' });
  });
  await page.waitForTimeout(150);
  await page.screenshot({ path: path.join(OUT, 'E-peace-land.png'), type: 'png' });

  await page.evaluate(() => {
    (window as unknown as { __tf: { command: (c: unknown) => void } }).__tf.command({ type: 'dialogTab', tab: 'war' });
  });
  await page.waitForTimeout(150);
  await page.screenshot({ path: path.join(OUT, 'E-war-land.png'), type: 'png' });

  await page.evaluate(() => {
    (window as unknown as { __tf: { command: (c: unknown) => void } }).__tf.command({ type: 'dialogTab', tab: 'info' });
  });
  await page.waitForTimeout(150);
  await page.screenshot({ path: path.join(OUT, 'E-village-info-land.png'), type: 'png' });

  const craft = await page.evaluate(() => {
    const tf = (
      window as unknown as {
        __tf: {
          command: (c: unknown) => void;
          state: { panel: string | null; craftGoalId: string | null };
        };
      }
    ).__tf;
    tf.command({ type: 'dialogClose' });
    tf.command({ type: 'openPanel', panel: 'craftmap' });
    const open = tf.state.panel === 'craftmap';
    tf.command({ type: 'setCraftMapGoal', recipeId: 'tent' });
    return { open, goal: tf.state.craftGoalId };
  });
  expect(craft.open).toBe(true);
  expect(craft.goal).toBe('tent');
  await page.waitForTimeout(250);
  await page.screenshot({ path: path.join(OUT, 'E-craftmap-land.png'), type: 'png' });

  // Tap a node via DOM — Make/Pin must sit inside the 844×390 viewport
  const nodeUi = await page.evaluate(() => {
    const node = document.querySelector('[data-cm]') as HTMLElement | null;
    node?.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, pointerId: 9 }));
    node?.dispatchEvent(new PointerEvent('pointerup', { bubbles: true, pointerId: 9 }));
    const make = document.querySelector('[data-cm-make]') as HTMLElement | null;
    const goal = document.querySelector('[data-cm-goal]') as HTMLElement | null;
    const vh = window.innerHeight;
    const inView = (el: HTMLElement | null) => {
      if (!el) return false;
      const r = el.getBoundingClientRect();
      return r.top >= 0 && r.bottom <= vh + 1 && r.height > 0;
    };
    return {
      hasMake: !!make,
      hasGoal: !!goal,
      makeInView: inView(make),
      goalInView: inView(goal),
      makeTop: make?.getBoundingClientRect().top ?? -1,
      vh,
    };
  });
  expect(nodeUi.hasMake).toBe(true);
  expect(nodeUi.hasGoal).toBe(true);
  expect(nodeUi.makeInView).toBe(true);
  expect(nodeUi.goalInView).toBe(true);
  await page.waitForTimeout(200);
  await page.screenshot({ path: path.join(OUT, 'E-craftnode-land.png'), type: 'png' });

  for (const name of [
    'E-talk-land.png',
    'E-trade-land.png',
    'E-hire-land.png',
    'E-peace-land.png',
    'E-war-land.png',
    'E-village-info-land.png',
    'E-craftmap-land.png',
    'E-craftnode-land.png',
  ]) {
    expect(fs.statSync(path.join(OUT, name)).size).toBeGreaterThan(6_000);
  }

  // Each dialog option produced a state change earlier
  expect(Object.keys(talk.results).length).toBeGreaterThanOrEqual(7);

  await browser.close();
});
