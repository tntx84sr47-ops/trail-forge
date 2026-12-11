/* T-22 Q1 client on the server: signal-driven chapter 3 -> scene cards -> chapter 4 pin, journal "Chapters" tab.
   Every button is a real CDP touch at 956x440. Needs `npm run build:server`; the server runs with TF_TEST=1. */
import { test, expect, type Page } from '@playwright/test';
import { spawn, type ChildProcess } from 'node:child_process';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { launch, tap, swipe, centerOf } from './helpers/touch';
import { readFileSync } from 'node:fs';

/* eslint-disable @typescript-eslint/no-explicit-any */
const PORT = 3876;
const QUERY = `?gpu=1&server=ws://127.0.0.1:${PORT}/tf-ws`;
let srv: ChildProcess;

test.beforeAll(async () => {
  srv = spawn('node', ['server/dist/tf2.mjs'], {
    env: { ...process.env, PORT: String(PORT), TF_TEST: '1', TF_DATA: mkdtempSync(join(tmpdir(), 'tf2-t22-')) },
    stdio: 'ignore',
  });
  await new Promise((r) => setTimeout(r, 1500));
});
test.afterAll(() => {
  srv.kill();
});

const api = async (path: string): Promise<any> => (await fetch(`http://127.0.0.1:${PORT}/tf-test/${path}`)).json();
const when = (page: Page, expr: string, timeout = 60_000) =>
  page.waitForFunction(`(() => { const tf = window.__tf; try { return !!(${expr}); } catch { return false; } })()`, null, { timeout });
const ev = (page: Page, expr: string) => page.evaluate(`(() => { const tf = window.__tf; return ${expr}; })()`);

async function tapSel(page: Page, cdp: any, sel: string) {
  await page.waitForSelector(sel, { timeout: 30_000, state: 'visible' });
  await page.evaluate((q) => (document.querySelector(q) as HTMLElement | null)?.scrollIntoView({ block: 'center' }), sel);
  await page.waitForTimeout(120);
  await tap(cdp, await centerOf(page, sel), 70);
  await page.waitForTimeout(200);
}

// STALE since the quest scenes (`pro_arrive` subtitle over the prompt), STORY-SUBS and the new walk-up flow: LEAD found 2026-12-11 that the start-up scene overlay swallows the first tap, a long Iva page card puts its Skip buttons at the card centre, and after Iva the `wisps` prompt no longer shows. Update to the current story flow (see lead-story-skip / lead-story-subs / lead-speaker-walkup) or retire; reported by LIVEOPS in coord/inbox-claude.md.
test.fixme('T-22: chapter 3 by signals -> scene cards -> chapter 4 pin; Chapters tab in the journal @956x440', async () => {
  test.setTimeout(600_000);
  const errors: string[] = [];
  const { page, cdp } = await launch({ width: 956, height: 440 }, QUERY);
  page.on('pageerror', (e) => errors.push(String(e)));
  await ev(page, `tf.net.createRoom('family')`);
  await page.waitForFunction(() => (window as any).__tf.net.room?.code, null, { timeout: 30_000 });
  const code = (await ev(page, 'tf.net.room.code')) as string;
  await page.waitForFunction(() => (window as any).__tf?.online?.stats?.snaps > 0, null, { timeout: 150_000 });
  await page.evaluate(() => {
    const gate = document.getElementById('rotateGate');
    if (gate) (gate as HTMLElement).hidden = true;
    document.getElementById('hud')?.classList.remove('portrait-blocked');
    (window as any).__tf.command({ type: 'setQuality', q: 'low' });
    (document.getElementById('tutSkip') as HTMLButtonElement | null)?.click();
  });
  if (await ev(page, 'tf.state.panel === "together"')) {
    await tapSel(page, cdp, '.pn-x');
    await when(page, 'tf.state.panel === null', 15_000);
  }
  const id = (await ev(page, 'tf.net.playerId')) as string;
  const worldV = (await ev(page, 'tf.state.worldV === 2 ? 2 : 1')) as 1 | 2;

  // chapters 0-2 are the O1 story; mark them done, chapter 3 opens
  await api(`quest?room=${code}&done=prologue,ch1_bridge,ch2_net`);
  await when(page, `tf.state.quests.active.ch3_shrine`);
  await page.waitForSelector('#q1-banner:not([hidden])', { timeout: 10_000 });
  expect(await page.textContent('#q1-banner')).toMatch(/3/);
  const pin = page.locator('#q1-pin');
  await expect(pin).toBeVisible();
  await expect(pin).toContainText(/Ch\. 3|Гл\. 3/);
  await expect(pin).toContainText(/Moon Grotto|Лунн/);

  // stand near the Moon Grotto looking at it: the gold ring is drawn there
  const wm = JSON.parse(readFileSync('data/world-map.json', 'utf8')) as { poi: { x: number; z: number; signal?: string }[] };
  const poi = wm.poi.find((p) => p.signal === 'poi:moon_grotto')!;
  const k = worldV === 2 ? 1 : 0.28;
  const site = { x: poi.x * k, z: poi.z * k };
  const px = site.x + 16;
  const pz = site.z;
  await api(`place?room=${code}&id=${id}&x=${px}&z=${pz}`);
  await when(page, `Math.hypot(tf.state.player.position.x - ${px}, tf.state.player.position.z - ${pz}) < 3`, 30_000);
  // turn the camera with real swipes in the look zone until the pin arrow points straight ahead
  const arrow = async (): Promise<number> => {
    const deg = await page.evaluate(() => /rotate\((-?[\d.]+)deg\)/.exec((document.querySelector('.q1-pin-arrow') as HTMLElement).style.transform)?.[1] ?? '0');
    const a = ((Number(deg) % 360) + 540) % 360 - 180;
    return a;
  };
  let sign = 1;
  const pitchDir = Number(process.env.PITCH_DIR ?? 1);
  let ringShown = false;
  let prev = await arrow();
  for (let k = 0; k < 14 && !ringShown; k++) {
    const dx = Math.max(-220, Math.min(220, sign * prev * 2.2));
    const ringOn = await page.evaluate(() => !(document.getElementById('q1-ring') as HTMLElement).hidden);
    if (Math.abs(prev) > 12) await swipe(cdp, { x: 700, y: 200 }, { x: 700 + dx, y: 200 }, 10);
    else if (!ringOn) await swipe(cdp, { x: 700, y: 150 }, { x: 700, y: 150 + pitchDir * 70 }, 10);
    await page.waitForTimeout(500);
    const a = await arrow();
    if (k === 0 && Math.abs(a) > Math.abs(prev) + 5) sign = -1;
    prev = a;
    ringShown = (await page.evaluate(() => !(document.getElementById('q1-ring') as HTMLElement).hidden)) && Math.abs(a) < 30;
    console.log('arrow', a.toFixed(0), 'ring', ringShown);
  }
  await page.screenshot({ path: 'docs/shots/t22-pin-ring-956x440.png' });
  expect(ringShown).toBe(true);

  // scene: the signal queues the step's scene; the card opens on its own
  await api(`quest?room=${code}&signal=poi:moon_grotto`);
  await page.waitForSelector('#q1-scene:not([hidden])', { timeout: 15_000 });
  await page.waitForTimeout(400);
  await page.screenshot({ path: 'docs/shots/t22-scene-card-956x440.png' });
  const lines = Number((await page.textContent('#q1-scene .q1-who i'))!.split('/')[1]);
  for (let i = 0; i < lines; i++) {
    if (await page.locator('#q1-scene').isHidden()) break;
    await tap(cdp, await centerOf(page, '#q1-scene .q1-text'), 60);
    await page.waitForTimeout(250);
  }
  await expect(page.locator('#q1-scene')).toBeHidden({ timeout: 10_000 });
  await when(page, `!tf.state.quests.scenes.includes('ch3_enter')`, 10_000);

  // the rest of chapter 3 by signals; each finished step opens its scene, Skip closes it
  const skipIfCard = async () => {
    const shown = await page
      .waitForSelector('#q1-scene:not([hidden])', { timeout: 4000 })
      .then(() => true)
      .catch(() => false);
    if (shown) {
      await tapSel(page, cdp, '#q1-scene [data-q1="skip"]');
      await expect(page.locator('#q1-scene')).toBeHidden({ timeout: 10_000 });
    }
  };
  for (const [sig, n] of [['puzzle:moon_plates', 1], ['find:crew_mark', 3], ['boss:boss_tinnik', 1], ['lantern:lake', 1]] as const) {
    await api(`quest?room=${code}&signal=${sig}&n=${n}`);
    await skipIfCard();
  }
  await when(page, `tf.state.quests.active.ch4_thorn && tf.state.quests.done.ch3_shrine !== undefined`, 20_000);
  await expect(pin).toContainText(/Ch\. 4|Гл\. 4/);
  await page.screenshot({ path: 'docs/shots/t22-chapter4-pin-956x440.png' });
  for (let i = 0; i < 12 && (await page.locator('#q1-scene').isVisible()); i++) await tapSel(page, cdp, '#q1-scene [data-q1="skip"]');

  // journal: Diary | Chapters
  await tapSel(page, cdp, '[data-act="menu"]');
  await tapSel(page, cdp, '[data-m="journal"]');
  await page.waitForSelector('#q1-tabs', { timeout: 10_000 });
  const diaryRows = await page.locator('.pn-scroll > ul li').count();
  await tapSel(page, cdp, '[data-q1tab="chapters"]');
  // Q-B: open quests as cards, finished ones folded, locked ones only counted (no spoilers)
  await expect(page.locator('#q1-chapters .ql-ahead')).toBeVisible();
  await expect(page.locator('#q1-chapters .q1-ch[data-quest="ch3_shrine"]')).toHaveClass(/done/);
  await expect(page.locator('#q1-chapters .q1-ch[data-quest="ch4_thorn"]')).toHaveClass(/active/);
  await page.screenshot({ path: 'docs/shots/t22-journal-chapters-956x440.png' });
  await tapSel(page, cdp, '[data-q1tab="diary"]');
  expect(await page.locator('.pn-scroll > ul li').count()).toBe(diaryRows);
  await expect(page.locator('#q1-chapters')).toBeHidden();

  expect(errors, errors.join('\n')).toEqual([]);
});
