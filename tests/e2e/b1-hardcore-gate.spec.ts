/* B1 K7 — the Hardcore gate on the real server with two phones (956x440), through the game's own net client:
   a child profile cannot create Hardcore; an adult needs a PIN; the adult's Hardcore room really runs Hardcore rules;
   a child cannot join it; a Family room really runs Family rules (before K7 it stayed on the Classic default and took
   health). Needs `npm run build:server`. */
import { test, expect, type Page } from '@playwright/test';
import { spawn, type ChildProcess } from 'node:child_process';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { launch } from './helpers/touch';

/* eslint-disable @typescript-eslint/no-explicit-any */
const PORT = 3885;
const QUERY = `?gpu=1&server=ws://127.0.0.1:${PORT}/tf-ws`;
const VP = { width: 956, height: 440 };
let srv: ChildProcess;

test.beforeAll(async () => {
  srv = spawn('node', ['server/dist/tf2.mjs'], {
    env: { ...process.env, PORT: String(PORT), TF_TEST: '1', TF_DATA: mkdtempSync(join(tmpdir(), 'tf2-b1k7-')) },
    stdio: 'ignore',
  });
  await new Promise((r) => setTimeout(r, 1500));
});
test.afterAll(() => {
  srv.kill();
});

const ev = (page: Page, expr: string) => page.evaluate(`(() => { const tf = window.__tf; return ${expr}; })()`);
/** K7 audit: the hub allows one create / join attempt per JOIN_MIN_GAP_MS (1.5 s, G177 throttle); a person retrying
 *  after an error takes longer than that, the test waits it out before every attempt. */
const gap = (page: Page) => page.waitForTimeout(1600);
const errorAfter = async (page: Page, call: string): Promise<string | null> => {
  await gap(page);
  await ev(page, call);
  await page.waitForFunction(() => !!(window as any).__tf.net.lastError || !!(window as any).__tf.net.room?.code, null, { timeout: 30_000 });
  return (await ev(page, 'tf.net.lastError')) as string | null;
};
/** A create / join that succeeds reloads the page into the online world: wait across the reload. */
const enters = async (page: Page, call: string) => {
  await gap(page);
  await ev(page, call).catch(() => undefined);
  await page.waitForFunction(() => !!(window as any).__tf?.net?.room?.code && (window as any).__tf?.online?.stats?.snaps > 0, null, { timeout: 150_000 });
};
const rules = (page: Page) => page.evaluate(() => ({ fam: (window as any).__tf.state.familyMode, hc: (window as any).__tf.state.combat?.hc === 1 }));

test('B1 K7: Hardcore only for adults with a PIN; Family rooms are Family @956x440', async () => {
  test.setTimeout(400_000);
  const C = await launch(VP, QUERY); // child phone (the default profile)
  const A = await launch(VP, QUERY); // adult phone
  await A.page.evaluate(() => ((window as any).__tf.state.parental.profile = 'adult'));
  expect(await ev(C.page, 'tf.state.parental.profile')).toBe('child');

  expect(await errorAfter(C.page, `tf.net.createRoom('hardcore', { pin: '2468' })`)).toBe('hardcore_adults_only');
  expect(await errorAfter(A.page, `tf.net.createRoom('hardcore', {})`)).toBe('pin_needed');
  await ev(A.page, 'tf.net.lastError = null');
  await enters(A.page, `tf.net.createRoom('hardcore', { pin: '2468' })`);
  const code = (await ev(A.page, 'tf.net.room.code')) as string;
  await A.page.waitForFunction(() => (window as any).__tf.state.familyMode === false && (window as any).__tf.state.combat?.hc === 1, null, { timeout: 30_000 });
  expect(await rules(A.page)).toEqual({ fam: false, hc: true });
  await A.page.screenshot({ path: 'docs/shots/b1-hardcore-room-956x440.png' });

  expect(await errorAfter(C.page, `tf.net.joinRoom(${JSON.stringify(code)})`)).toBe('hardcore_adults_only');

  // The child makes a Family room: it runs Family rules on the server and in the child's replica.
  await ev(C.page, 'tf.net.lastError = null');
  await enters(C.page, `tf.net.createRoom('family', {})`);
  await C.page.waitForFunction(() => (window as any).__tf.state.familyMode === true, null, { timeout: 30_000 });
  expect(await rules(C.page)).toEqual({ fam: true, hc: false });
  await C.page.screenshot({ path: 'docs/shots/b1-family-room-956x440.png' });
  await A.browser.close();
  await C.browser.close();
});
