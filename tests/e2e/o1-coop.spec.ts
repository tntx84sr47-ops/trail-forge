/* O1 family co-op: two phones (two browser contexts) on the authoritative server play the story together:
   prologue -> chapter 1 (Marta) -> chapter 2 (Il, boat and net at the same time), one phone drops mid-Il and comes back.
   UI actions are real CDP touches. Needs `npm run build:server` first; the server runs with TF_TEST=1 (position/inventory hooks). */
import { test, expect, type Page } from '@playwright/test';
import { spawn, type ChildProcess } from 'node:child_process';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { launch, tap, centerOf, APP } from './helpers/touch';

/* eslint-disable @typescript-eslint/no-explicit-any */
const PORT = 3874;
const QUERY = `?gpu=1&server=ws://127.0.0.1:${PORT}/tf-ws`;
let srv: ChildProcess;

test.beforeAll(async () => {
  srv = spawn('node', ['server/dist/tf2.mjs'], {
    env: { ...process.env, PORT: String(PORT), TF_TEST: '1', TF_DATA: mkdtempSync(join(tmpdir(), 'tf2-coop-')) },
    stdio: 'ignore',
  });
  await new Promise((r) => setTimeout(r, 1500));
});
test.afterAll(() => {
  srv.kill();
});

const api = async (path: string): Promise<any> => (await fetch(`http://127.0.0.1:${PORT}/tf-test/${path}`)).json();
let roomCode = '';
const when = async (page: Page, expr: string, timeout = 60_000) => {
  try {
    await page.waitForFunction(`(() => { const tf = window.__tf; try { return !!(${expr}); } catch { return false; } })()`, null, { timeout });
  } catch (e) {
    const local = await page.evaluate(() => { const t = (window as any).__tf; return { card: t.state.story.card, step: t.state.story.step, pos: t.state.player.position, id: t.state.activeId }; }).catch(() => null);
    const srv = await api(`story?room=${roomCode}`).catch(() => null);
    console.log('WAIT FAILED:', expr, JSON.stringify({ local, srv: srv && { story: srv.story, online: srv.online } }));
    throw e;
  }
};
const ev = (page: Page, expr: string) => page.evaluate(`(() => { const tf = window.__tf; return ${expr}; })()`);

async function unblock(page: Page) {
  await page.waitForFunction(() => !!(window as any).__tf?.online, null, { timeout: 120_000 });
  await page.evaluate(() => {
    const gate = document.getElementById('rotateGate');
    if (gate) (gate as HTMLElement).hidden = true;
    document.getElementById('hud')?.classList.remove('portrait-blocked');
    (window as any).__tf.command({ type: 'setQuality', q: 'low' });
    (document.getElementById('tutSkip') as HTMLButtonElement | null)?.click();
  });
}

const visible = (page: Page, sel: string) =>
  page.evaluate((s) => {
    const el = document.querySelector(s) as HTMLElement | null;
    if (!el || el.hidden) return false;
    const r = el.getBoundingClientRect();
    return r.width > 0 && r.height > 0;
  }, sel);

async function tapSel(page: Page, cdp: any, sel: string) {
  await page.evaluate((q) => (document.querySelector(q) as HTMLElement | null)?.scrollIntoView({ block: 'center' }), sel);
  await page.waitForTimeout(80);
  await tap(cdp, await centerOf(page, sel));
}

interface Phone {
  page: Page;
  cdp: any;
  id: string;
}

/** Taps the card until it closes (or stops at the choice buttons). Waits for the card to show first: the phone renders slowly. */
const readCard = async (p: Phone, max = 14) => {
  await when(p.page, 'tf.state.story.card', 20_000).catch(() => undefined);
  for (let i = 0; i < max; i++) {
    const open = await p.page.evaluate(() => !!(window as any).__tf.state.story.card);
    if (!open) return;
    if (await p.page.evaluate(() => !!document.querySelector('#storyCard [data-choice]'))) return;
    if (await visible(p.page, '#storyCard')) await tapSel(p.page, p.cdp, '#storyCard');
    await p.page.waitForTimeout(400);
  }
};

// STALE since the quest scenes (`pro_arrive` subtitle over the prompt), STORY-SUBS and the new walk-up flow: LEAD found 2026-12-11 that the start-up scene overlay swallows the first tap, a long Iva page card puts its Skip buttons at the card centre, and after Iva the `wisps` prompt no longer shows. Update to the current story flow (see lead-story-skip / lead-story-subs / lead-speaker-walkup) or retire; reported by LIVEOPS in coord/inbox-claude.md.
test.fixme('O1 family co-op: prologue to chapter 2 together, Il with two stations, one phone drops mid-Il and returns @956x440', async () => {
  test.setTimeout(900_000);
  const errors: string[] = [];
  const A0 = await launch({ width: 956, height: 440 }, QUERY);
  const B0 = await launch({ width: 956, height: 440 }, QUERY);
  for (const x of [A0, B0]) x.page.on('pageerror', (e) => errors.push(String(e)));

  await ev(A0.page, `tf.net.createRoom('family')`);
  await A0.page.waitForFunction(() => (window as any).__tf.net.room?.code, null, { timeout: 30_000 });
  const code: string = await ev(A0.page, 'tf.net.room.code') as string;
  await ev(B0.page, `tf.net.joinRoom(${JSON.stringify(code)})`);
  for (const p of [A0.page, B0.page]) {
    await p.waitForFunction(() => (window as any).__tf?.online?.stats?.snaps > 0, null, { timeout: 150_000 });
    await unblock(p);
  }
  await A0.page.waitForFunction(() => (window as any).__tf.net.room?.members.length === 2, null, { timeout: 30_000 });
  const A: Phone = { page: A0.page, cdp: A0.cdp, id: (await ev(A0.page, 'tf.net.playerId')) as string };
  const B: Phone = { page: B0.page, cdp: B0.cdp, id: (await ev(B0.page, 'tf.net.playerId')) as string };
  expect(A.id).not.toBe(B.id);

  roomCode = code;
  const first = await api(`story?room=${code}`);
  const S = first.sites as Record<string, { x: number; z: number }>;
  const server = async () => (await api(`story?room=${code}`)) as { story: any; journal: string[]; online: string[] };

  const place = async (p: Phone, site: string, dx = 0.6) => {
    const x = S[site]!.x + dx;
    const z = S[site]!.z;
    await api(`place?room=${code}&id=${p.id}&x=${x}&z=${z}`);
    await when(p.page, `Math.hypot(tf.state.player.position.x - ${x}, tf.state.player.position.z - ${z}) < 2.5`, 30_000);
  };
  const useTarget = async (p: Phone) => {
    await when(p.page, `!document.getElementById('storyPrompt').hidden`, 30_000);
    await p.page.evaluate(() => document.getElementById('storyPrompt')?.scrollIntoView({ block: 'center' }));
    const hit = await p.page.evaluate(() => {
      const r = document.getElementById('storyPrompt')!.getBoundingClientRect();
      const e = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2) as HTMLElement | null;
      return `${e?.id}|${e?.className}|${e?.tagName}`;
    });
    if (!/storyPrompt|story-prompt|sp-/.test(hit)) console.log('PROMPT COVERED BY', hit);
    await tapSel(p.page, p.cdp, '#storyPrompt');
    await p.page.waitForTimeout(300);
  };
  const stepOn = (p: Phone, step: string) => when(p.page, `tf.state.story.step === '${step}'`, 60_000);

  // Prologue: A lights the Lantern. B stands beside it: her prompt is gone, she reads along and cannot drive the card.
  await place(A, 'lantern');
  await place(B, 'lantern', 2.2);
  await useTarget(A);
  await when(B.page, `tf.state.story.card && tf.state.story.card.by === '${A.id}'`);
  await when(B.page, `!document.getElementById('storyCard').hidden && document.getElementById('storyCard').classList.contains('watch')`);
  expect(await visible(B.page, '#storyPrompt')).toBe(false);
  expect(await B.page.evaluate(() => !!document.querySelector('#storyCard [data-choice]'))).toBe(false);
  await tapSel(B.page, B.cdp, '#storyCard');
  await B.page.waitForTimeout(700);
  expect((await server()).story.card.idx).toBe(0);
  await readCard(A);
  await when(A.page, 'tf.state.story.lanternLit');
  await when(B.page, 'tf.state.story.lanternLit');
  expect(await visible(B.page, '#storyCard')).toBe(false);

  // Iva's page by B, the mistlings by A: each sees the result of the other
  await place(B, 'iva');
  await useTarget(B);
  await readCard(B);
  await stepOn(A, 'wisps');
  await place(A, 'wisps');
  await useTarget(A);
  await readCard(A);
  await stepOn(B, 'stream');
  expect((await server()).story.chapter).toBe(1);

  // Marta: A talks and chooses; B (next to her) sees the same card with no choice buttons, then sees the result
  await api(`give?room=${code}&id=${A.id}&item=fiber&qty=4`);
  await place(A, 'marta');
  await place(B, 'marta', 2.4);
  await useTarget(A);
  await readCard(A);
  await when(A.page, `document.querySelector('#storyCard [data-choice="deal"]')`);
  await when(B.page, `tf.state.story.card && tf.state.story.card.choices.length === 2`);
  expect(await B.page.evaluate(() => document.querySelectorAll('#storyCard [data-choice]').length)).toBe(0);
  await tapSel(A.page, A.cdp, '#storyCard [data-choice="deal"]');
  await when(B.page, `tf.state.story.card && tf.state.story.card.lines[0] === '@canon:line:ch1_ferry:0'`);
  await readCard(A);
  await when(B.page, `tf.state.story.path === 'marta' && tf.state.story.step === 'crossing'`);
  await useTarget(A);
  await readCard(A);
  await stepOn(B, 'shore');
  await place(B, 'ivaShore');
  await useTarget(B);
  await readCard(B);
  await stepOn(A, 'boat');
  expect((await server()).story.chapter).toBe(2);

  // Il with two players: A rows, B casts, at the same time
  await place(A, 'boat');
  await place(B, 'net');
  await useTarget(A);
  await useTarget(B);
  let s = (await server()).story;
  expect(s.il.boat.owner).toBe(A.id);
  expect(s.il.net.owner).toBe(B.id);
  // both phones show the other's work in their prompt bar
  await when(A.page, `tf.state.story.il.net.owner === '${B.id}'`);
  await when(B.page, `tf.state.story.il.boat.owner === '${A.id}'`);
  await A.page.screenshot({ path: 'docs/o1/coop-A-boat-956x440.png' });
  await B.page.screenshot({ path: 'docs/o1/coop-B-net-956x440.png' });

  // B's phone drops in the middle of the encounter. A human family has no AI companion that would carry the net on by herself.
  await api(`humanjac?room=${code}`);
  let netKept = 0;
  for (let i = 0; i < 400; i++) {
    s = (await server()).story;
    if (s.il.net.progress >= 0.12 && !s.il.boat.done) break;
    await A.page.waitForTimeout(250);
  }
  await B.page.goto('about:blank');
  for (let i = 0; i < 60; i++) {
    const r = await server();
    if (!r.online.includes(B.id)) break;
    await A.page.waitForTimeout(250);
  }
  expect((await server()).online).not.toContain(B.id);
  for (let i = 0; i < 40; i++) {
    if ((await server()).story.il.net.owner === null) break;
    await A.page.waitForTimeout(250);
  }
  s = (await server()).story;
  expect(s.il.net.owner).toBeNull();
  netKept = s.il.net.progress;
  expect(netKept).toBeGreaterThan(0.05);
  await A.page.waitForTimeout(2500);
  s = (await server()).story;
  expect(s.il.net.progress).toBe(netKept);
  expect(s.il.calmed).toBe(false);

  // A finishes the boat, takes over the free net (progress is not rolled back) and steps away so the encounter waits for B
  await when(A.page, `tf.state.story.il.boat.done`, 120_000);
  await place(A, 'net');
  await useTarget(A);
  s = (await server()).story;
  expect(s.il.net.owner).toBe(A.id);
  expect(s.il.net.progress).toBeGreaterThanOrEqual(netKept);
  await api(`place?room=${code}&id=${A.id}&x=${S.net!.x + 25}&z=${S.net!.z}`);
  await when(A.page, `tf.state.story.il.net.owner === null`, 30_000);
  const parked = (await server()).story.il.net.progress;
  expect(parked).toBeGreaterThanOrEqual(netKept);
  expect((await server()).story.il.calmed).toBe(false);

  // B comes back in the middle: nothing is granted twice, the encounter is where she left it
  await B.page.goto(APP + QUERY);
  await B.page.waitForFunction(() => (window as any).__tf?.online?.stats?.snaps > 0, null, { timeout: 150_000 });
  await unblock(B.page);
  await when(B.page, `tf.state.story.il.boat.done && !tf.state.story.il.net.done && tf.state.story.il.net.owner === null`);
  expect((await server()).online).toContain(B.id);
  expect((await server()).story.il.net.progress).toBe(parked);
  expect(await visible(B.page, '#storyCard')).toBe(false);

  // B picks the net up where it stopped and Il is calmed; both phones agree
  await place(B, 'net');
  await useTarget(B);
  await when(B.page, 'tf.state.story.il.calmed', 180_000);
  await when(A.page, 'tf.state.story.il.calmed', 60_000);
  const done = await server();
  expect(done.story.step).toBe('done');
  expect(done.story.chapter).toBe(3);
  for (const k of ['journal.story_lantern', 'journal.story_iva_page', 'journal.story_mistlings', 'journal.story_deal', 'journal.story_il', 'journal.story_lantern_deep']) {
    expect(done.journal.filter((x) => x === k).length, k).toBe(1);
  }
  expect(Object.keys(done.story.museum).sort()).toEqual(['il_knot', 'iva_page', 'lantern_spark', 'marta_token', 'mistling']);
  expect(done.story.museum.iva_page.by).toBe(B.id);
  expect(done.story.museum.lantern_spark.by).toBe(A.id);
  expect(done.story.museum.il_knot.by).toBe(B.id);
  await A.page.screenshot({ path: 'docs/o1/coop-A-il-calmed-956x440.png' });
  await B.page.screenshot({ path: 'docs/o1/coop-B-il-calmed-956x440.png' });

  // reconnect after the end: still nothing granted twice
  const lenBefore = done.journal.length;
  await B.page.goto('about:blank');
  for (let i = 0; i < 60; i++) {
    if (!(await server()).online.includes(B.id)) break;
    await A.page.waitForTimeout(250);
  }
  await B.page.goto(APP + QUERY);
  await B.page.waitForFunction(() => (window as any).__tf?.online?.stats?.snaps > 0, null, { timeout: 150_000 });
  await unblock(B.page);
  await B.page.waitForTimeout(1500);
  const after = await server();
  expect(after.journal.length).toBe(lenBefore);
  expect(JSON.stringify(after.story.museum)).toBe(JSON.stringify(done.story.museum));
  expect(errors.filter((e) => !/ResizeObserver|WebGL|GPU/.test(e))).toEqual([]);
  await A0.browser.close();
  await B0.browser.close();
});
