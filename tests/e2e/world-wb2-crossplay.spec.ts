/* eslint-disable @typescript-eslint/no-explicit-any */
/**
 * WORLD W-B2 cross-play proof: one live room on the real Node room server (server/dist/tf2.mjs, npm run build:server),
 * the web client (956x440 emulated touch, not an iPhone) creates it, the Godot pilot (godot/, Godot 4.5+) joins it
 * through docs/WIRE.md, walks forward 2 s with room commands, and each side screenshots the other player.
 *
 * Needs GODOT=/path/to/Godot_v4.5.x binary and xvfb-run (Linux) — skipped without them (CI has neither).
 * Shots: docs/shots/world-wb2-web-956x440.png, docs/shots/world-wb2-godot-1920x1080.png.
 */
import { test, expect } from '@playwright/test';
import { spawn, execFileSync, type ChildProcess } from 'node:child_process';
import { existsSync, mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { launch } from './helpers/touch';

const GODOT = process.env.GODOT ?? '';
const PORT = 3894;
const QUERY = `?gpu=1&server=ws://127.0.0.1:${PORT}/tf-ws`;
let srv: ChildProcess | null = null;

test.beforeAll(async () => {
  if (!GODOT || !existsSync(GODOT)) return;
  srv = spawn('node', ['server/dist/tf2.mjs'], {
    env: { ...process.env, PORT: String(PORT), TF_TEST: '1', TF_DATA: mkdtempSync(join(tmpdir(), 'tf2-wb2-')) },
    stdio: 'ignore',
  });
  await new Promise((r) => setTimeout(r, 1500));
});
test.afterAll(() => srv?.kill());

test('W-B2: web and Godot in one live room see each other; Godot walks by room commands', async () => {
  test.skip(!GODOT || !existsSync(GODOT), 'set GODOT=/path/to/godot (4.5+) to run the cross-play proof');
  test.setTimeout(600_000);
  const { browser, page } = await launch({ width: 956, height: 440 }, QUERY);
  await page.waitForFunction(() => !!(window as any).__tf?.online, null, { timeout: 120_000 });
  await page.evaluate(() => {
    const gate = document.getElementById('rotateGate');
    if (gate) (gate as HTMLElement).hidden = true;
    document.getElementById('hud')?.classList.remove('portrait-blocked');
    (document.getElementById('tutSkip') as HTMLButtonElement | null)?.click();
    const st = (window as any).__tf.state;
    st.parental.profile = 'adult';
    if (st.quests?.scenes) st.quests.scenes.length = 0;
    if (st.story) st.story.card = null;
    (window as any).__tf.net.createRoom('family');
  });
  await page.waitForFunction(() => (window as any).__tf.net.room?.code, null, { timeout: 30_000 });
  const room = await page.evaluate(() => {
    const n = (window as any).__tf.net;
    return { code: n.room.code, seed: n.room.seed, worldV: n.room.worldV ?? 1, me: n.playerId };
  });
  console.log('W-B2 room', JSON.stringify(room));

  // the Godot client needs this room's world: export it from shared/ (same seed → same terrain, trees, villages)
  const out = mkdtempSync(join(tmpdir(), 'tf-godot-world-'));
  execFileSync('npx', ['tsx', 'scripts/godot-export.mts', String(room.seed), String(room.worldV), out], { stdio: 'inherit' });
  const godotShot = resolve('docs/shots/world-wb2-godot-1920x1080.png');
  const godotOut: string[] = [];
  const gd = spawn(
    'xvfb-run',
    ['-a', '-s', '-screen 0 1920x1080x24', GODOT, '--rendering-driver', 'opengl3', '--path', 'godot', '--',
      `--server=ws://127.0.0.1:${PORT}/tf-ws`, `--join=${room.code}`, `--world=${out}/world-v${room.worldV}-s${room.seed}`,
      '--name=Godot', '--face=other', '--walk=2', `--shot=${godotShot}`, '--frames=70'],
    { stdio: ['ignore', 'pipe', 'pipe'] },
  );
  gd.stdout!.on('data', (d) => godotOut.push(String(d)));
  const godotDone = new Promise<number>((r) => gd.on('exit', (c) => r(c ?? -1)));

  // web: the Godot member shows up online with a pose
  await page.waitForFunction(
    () => (window as any).__tf.net.room?.members?.some((m: any) => m.name === 'Godot' && m.online && m.pose),
    null,
    { timeout: 180_000, polling: 250 },
  );
  const pose0 = await page.evaluate(() => (window as any).__tf.net.room.members.find((m: any) => m.name === 'Godot').pose);
  // wait for its 2 s walk towards us (sent as `move` commands, run by the server) to show in the web client, then to stop
  let moved = 0;
  let still = 0;
  let last = pose0;
  for (let i = 0; i < 240 && !(moved > 1 && still >= 3); i++) {
    await page.waitForTimeout(500);
    const p = await page.evaluate(() => (window as any).__tf.net.room.members.find((m: any) => m.name === 'Godot').pose);
    moved = Math.hypot(p.x - pose0.x, p.z - pose0.z);
    still = Math.hypot(p.x - last.x, p.z - last.z) < 0.05 ? still + 1 : 0;
    last = p;
  }
  const web = await page.evaluate(async () => {
    const tf = (window as any).__tf;
    const g = tf.net.room.members.find((m: any) => m.name === 'Godot');
    const p = tf.state.player.position;
    // look at the Godot player and hide the HUD for a clean shot
    // camera yaw = view direction; +0.3 so our own hero does not cover them. Online, the room state keeps rewriting the
    // local yaw, so hold it for 1.5 s right before the shot.
    const yaw = Math.atan2(g.pose.x - p.x, g.pose.z - p.z) + 0.3;
    const s = document.createElement('style');
    s.textContent = '#hud, #panel, .tf-toast, #toasts, .story-card, #storyCard, .tf-qa-btn, #tfQaBtn { visibility: hidden !important; }';
    document.head.appendChild(s);
    for (let i = 0; i < 15; i++) {
      tf.command({ type: 'look', yaw, pitch: -0.12 });
      tf.state.player.yaw = yaw;
      tf.state.player.pitch = -0.12;
      await new Promise((r) => setTimeout(r, 100));
    }
    return { me: [p.x, p.y, p.z], godot: g.pose, dist: Math.hypot(g.pose.x - p.x, g.pose.z - p.z) };
  });
  await page.evaluate(() => {
    const tf = (window as any).__tf;
    const g = tf.net.room.members.find((m: any) => m.name === 'Godot');
    const p = tf.state.player.position;
    tf.state.player.yaw = Math.atan2(g.pose.x - p.x, g.pose.z - p.z) + 0.3;
  });
  await page.screenshot({ path: 'docs/shots/world-wb2-web-956x440.png' });
  console.log('W-B2 web', JSON.stringify({ ...web, godotMoved: +moved.toFixed(2) }));

  const code = await godotDone;
  const line = godotOut.join('').split('\n').find((l) => l.startsWith('{"fps"'));
  console.log('W-B2 godot', line);
  expect(code, 'Godot exited cleanly').toBe(0);
  expect(line, 'Godot printed its shot report').toBeTruthy();
  const g = JSON.parse(line!);
  expect(g.net.room).toBe(room.code);
  expect(moved, 'the web client saw the Godot player walk (server-run move commands)').toBeGreaterThan(1);
  const seen = g.net.others.find((o: any) => o.id === room.me);
  expect(seen, 'Godot drew the web player').toBeTruthy();
  // same world, same place: Godot's avatar of the web player stands where the web client stands (feet = y - 1)
  expect(Math.hypot(seen.at[0] - web.me[0], seen.at[2] - web.me[2]), 'web player position in Godot (m)').toBeLessThan(1.5);
  expect(Math.abs(seen.at[1] - (web.me[1] - 1)), 'same ground height (m)').toBeLessThan(0.6);
  await browser.close();
});
