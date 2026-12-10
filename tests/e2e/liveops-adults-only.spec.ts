/* ==== LIVEOPS ==== S-5951608: a phone booted into a Hardcore world whose hello now comes from a child profile is
   refused by the hub's auto-enter ('hardcore_adults_only'). Before: no message, a world that never arrived. Now: the
   'adults only' plate (child wording), the room is forgotten and the phone is back in its local world after a reload.
   Real room server (needs `npm run build:server`), 956x440. Shots: docs/shots/liveops-adults-only-{ru,en}-956x440.png. */
import { test, expect, type Page } from '@playwright/test';
import { spawn, type ChildProcess } from 'node:child_process';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { launch } from './helpers/touch';

/* eslint-disable @typescript-eslint/no-explicit-any */
const K = process.env.CI ? 3 : 1; // the GitHub runner is ~2-3x slower than a dev machine (Nightly live)

const PORT = 3894;
const QUERY = `?gpu=1&server=ws://127.0.0.1:${PORT}/tf-ws`;
let srv: ChildProcess;
test.beforeAll(async () => {
  srv = spawn('node', ['server/dist/tf2.mjs'], { env: { ...process.env, PORT: String(PORT), TF_TEST: '1', TF_DATA: mkdtempSync(join(tmpdir(), 'tf2-adults-')) }, stdio: 'ignore' });
  await new Promise((r) => setTimeout(r, 1500));
});
test.afterAll(() => srv.kill());

const ev = (page: Page, expr: string) => page.evaluate(`(() => { const tf = window.__tf; return ${expr}; })()`);

for (const lang of ['ru', 'en'] as const) {
  test(`S-5951608: auto-enter refused for a child → adults-only plate, back to the local world (${lang}) @956x440`, async () => {
    test.setTimeout(300_000 * K);
    const A = await launch({ width: 956, height: 440 }, QUERY);
    const page = A.page;
    await page.evaluate((l) => { localStorage.setItem('tf.locale', l); (window as any).__tf.state.parental.profile = 'adult'; }, lang);
    await page.waitForTimeout(1600);
    await page.evaluate(() => { (window as any).__preRoom = 1; }); // the page reloads into the online world: wait for the new one
    await ev(page, `tf.net.createRoom('hardcore', { pin: '2468' })`).catch(() => undefined);
    await page.waitForFunction(() => !(window as any).__preRoom && !!(window as any).__tf?.net?.room?.code && (window as any).__tf?.online?.stats?.snaps > 0, null, { timeout: 150_000 * K });
    const code = (await ev(page, 'tf.net.room.code')) as string;
    expect(await page.evaluate(() => localStorage.getItem('tf_room'))).toBe(code);

    // the same player key now says hello as a child (as a shared phone handed to the child would)
    await page.evaluate(() => localStorage.setItem('tf_identity', JSON.stringify({ name: 'Аня', profile: 'child', kind: 'child', char: 'hero' })));
    await page.evaluate(() => sessionStorage.setItem('tf_e2e_hold_leave', '1')); // hold the reload for the shot
    await page.reload();
    const seen = (await (await page.waitForFunction(() => {
      const e = document.getElementById('pn-toast');
      if (!e || e.hidden || !e.textContent) return null;
      const r = e.getBoundingClientRect();
      return r.width > 0 ? { at: performance.now(), text: e.textContent, err: (window as any).__tf?.net?.lastError ?? null, room: localStorage.getItem('tf_room'), box: [r.left, r.top, r.right, r.bottom] } : null;
    }, null, { timeout: 120_000 * K, polling: 100 })).jsonValue()) as { at: number; text: string; err: string | null; room: string | null; box: number[] };
    await page.screenshot({ path: `docs/shots/liveops-adults-only-${lang}-956x440.png` });
    expect(await page.evaluate(() => performance.now())).toBeGreaterThan(seen.at); // the same page: the shot shows the plate
    await page.evaluate(() => sessionStorage.removeItem('tf_e2e_hold_leave'));
    expect(seen.err).toBe('hardcore_adults_only');
    expect(seen.text).toBe(lang === 'ru' ? 'Этот режим для взрослых' : 'This mode is for grown-ups');
    expect(seen.room).toBeNull(); // forgotten: no reload loop into the same refusal
    expect(seen.box[0]).toBeGreaterThanOrEqual(0);
    expect(seen.box[2]).toBeLessThanOrEqual(956);

    // the reload lands in the local world: no online world, no room
    await page.waitForFunction(() => performance.getEntriesByType('navigation').length > 0 && !(window as any).__tf?.net?.room && !sessionStorage.getItem('tf_net_world') && !!(window as any).__tf?.state, null, { timeout: 60_000 * K });
    await page.waitForTimeout(4000);
    expect(await ev(page, 'tf.net.room?.code ?? null')).toBeNull();
    expect(await page.evaluate(() => sessionStorage.getItem('tf_start_notice'))).toBe('hardcore_adults_only');
    await A.browser.close();
  });
}
