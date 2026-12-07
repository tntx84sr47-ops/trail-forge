/* QA-INBOX-1 (LIVEOPS) stage C: ?qa=<code> reproduces a report — the card shows the note, «Go to the spot» puts the hero
   where the owner stood (and facing the same way), «Same time & weather» sets the sky, the owner's picture opens.
   REAL touches (tapExactly) at 956x440. Needs `npm run build:server`. */
import { test, expect } from '@playwright/test';
import { spawn, type ChildProcess } from 'node:child_process';
import { mkdtempSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { launch, tapExactly } from './helpers/touch';

const PORT = 3896;
const BASE = `http://127.0.0.1:${PORT}`;
let srv: ChildProcess | null = null;

test.beforeAll(async () => {
  srv = spawn('node', ['server/dist/tf2.mjs'], { env: { ...process.env, PORT: String(PORT), TF_DATA: mkdtempSync(join(tmpdir(), 'tf2-qarepro-')) }, stdio: 'ignore' });
  for (let i = 0; i < 60; i++) {
    try {
      if ((await fetch(`${BASE}/qa/health`)).ok) return;
    } catch {
      /* not up yet */
    }
    await new Promise((r) => setTimeout(r, 250));
  }
  throw new Error('server did not start');
});
test.afterAll(() => srv?.kill());

test('?qa=<code> opens the report card; Go to the spot, Same time & weather, owner picture @956x440', async () => {
  test.setTimeout(150_000);
  // A report as the phone sends it (the picture is a real game frame from the send spec, when present).
  let shot: string | undefined;
  try {
    shot = readFileSync('docs/shots/liveops-qa-received-shot.jpg').toString('base64');
  } catch {
    shot = undefined;
  }
  const tf = 'TFREPORT1.' + Buffer.from(JSON.stringify({ v: 1, state: { timeOfDay: 0.83, weather: 'rain' } })).toString('base64');
  const res = await fetch(`${BASE}/qa/submit`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ v: 1, device: 'dev_repro_test_0001', sha: 'abc1234', ver: '1.4.0', lang: 'en', cats: ['stuck'], note: 'Stuck between two rocks', text: 'TF QA REPORT\nplayer: pos=40.0,0,-25.0 yaw=1.57 anim=idle', tf, screen: '956x440@3.0', pos: { x: 40, y: 0, z: -25 }, world: { v: 1, mode: 'family', room: '' }, shot }),
  });
  const { code } = (await res.json()) as { code: string };
  expect(code).toMatch(/^QA-/);

  const { browser, page, cdp } = await launch({ width: 956, height: 440 }, `?server=ws://127.0.0.1:${PORT}/tf-ws&qa=${code.toLowerCase()}`);
  try {
    await page.evaluate(() => document.getElementById('tutSkip')?.click());
    await page.waitForSelector('#qaRepro [data-qr="go"]', { timeout: 20_000 });
    expect(await page.textContent('#qaRepro')).toContain('Stuck between two rocks');
    await tapExactly(page, cdp, '#qaRepro [data-qr="go"]');
    const p = await page.evaluate(() => {
      const s = (window as unknown as { __tf: { state: { player: { position: { x: number; z: number }; yaw: number } } } }).__tf.state;
      return { x: s.player.position.x, z: s.player.position.z, yaw: s.player.yaw };
    });
    expect(Math.hypot(p.x - 40, p.z + 25)).toBeLessThan(1.5);
    expect(Math.abs(p.yaw - 1.57)).toBeLessThan(0.2);
    await tapExactly(page, cdp, '#qaRepro [data-qr="sky"]');
    const sky = await page.evaluate(() => {
      const s = (window as unknown as { __tf: { state: { timeOfDay: number; weather: string } } }).__tf.state;
      return { t: s.timeOfDay, w: s.weather };
    });
    expect(sky.w).toBe('rain');
    expect(Math.abs(sky.t - 0.83)).toBeLessThan(0.02);
    if (shot) {
      await tapExactly(page, cdp, '#qaRepro [data-qr="pic"]');
      await expect.poll(() => page.evaluate(() => (document.getElementById('qaReproPic') as HTMLImageElement).naturalWidth), { timeout: 10_000 }).toBeGreaterThan(100);
    }
    await page.waitForTimeout(800);
    await page.screenshot({ path: 'docs/shots/liveops-qa-repro-956x440.png' });
    await tapExactly(page, cdp, '#qaRepro [data-qr="close"]');
    expect(await page.$('#qaRepro')).toBeNull();
  } finally {
    await browser.close();
  }
});

test('a wrong code says so and nothing else happens @956x440', async () => {
  test.setTimeout(120_000);
  const { browser, page } = await launch({ width: 956, height: 440 }, `?server=ws://127.0.0.1:${PORT}/tf-ws&qa=QA-ZZZZ-ZZZZ`);
  try {
    await expect.poll(() => page.textContent('#qaRepro'), { timeout: 20_000 }).toContain('QA-ZZZZ-ZZZZ');
    expect(await page.$('#qaRepro [data-qr="go"]')).toBeNull();
  } finally {
    await browser.close();
  }
});
