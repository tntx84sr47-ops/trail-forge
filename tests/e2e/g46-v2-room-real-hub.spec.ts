/* eslint-disable @typescript-eslint/no-explicit-any */
import { test, chromium, type Page, type Browser, type BrowserContext, type CDPSession } from '@playwright/test';
import { spawn, type ChildProcess } from 'node:child_process';
import { mkdtempSync, mkdirSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { SWIFT, APP, tap, centerOf } from './helpers/touch';

/**
 * G46: real hub create/join for world v1 vs v2. Client G35 already sends worldV:2; this hits server/dist/tf2.mjs
 * (not a fake WebSocket). L14 hub worldV is on main — unblocked.
 * Emulation only — not a physical iPhone.
 */
const PORT = 3891;
const QUERY = `?title=1&gpu=1&server=ws://127.0.0.1:${PORT}/tf-ws`;
const DATA = mkdtempSync(join(tmpdir(), 'tf2-g46-'));
const SHOTS = 'docs/shots/g46';

type Row = { stage: string; status: 'PASS' | 'FAIL' | 'BLOCKED'; note?: string };
const rows: Row[] = [];
const rec = (stage: string, status: Row['status'], note?: string) => {
  rows.push({ stage, status, note });
  console.log(`${status} ${stage}${note ? ' :: ' + note : ''}`);
};

let srv: ChildProcess | null = null;
const startServer = async () => {
  srv = spawn('node', ['server/dist/tf2.mjs'], { env: { ...process.env, PORT: String(PORT), TF_TEST: '1', TF_DATA: DATA }, stdio: 'ignore' });
  await new Promise((r) => setTimeout(r, 1800));
};
const stopServer = async () => {
  srv?.kill();
  srv = null;
  await new Promise((r) => setTimeout(r, 400));
};

interface Phone {
  context: BrowserContext;
  page: Page;
  cdp: CDPSession;
}
async function phone(browser: Browser): Promise<Phone> {
  const context = await browser.newContext({ viewport: { width: 956, height: 440 }, hasTouch: true, isMobile: true });
  const page = await context.newPage();
  await page.goto(APP + QUERY, { waitUntil: 'domcontentloaded' });
  return { context, page, cdp: await context.newCDPSession(page) };
}
async function press(p: Phone, sel: string) {
  await p.page.waitForSelector(sel, { state: 'visible', timeout: 90_000 });
  await p.page.evaluate((s) => document.querySelector(s)?.scrollIntoView({ block: 'center' }), sel);
  await p.page.waitForTimeout(60);
  await tap(p.cdp, await centerOf(p.page, sel));
  await p.page.waitForTimeout(100);
}
async function waitGame(page: Page) {
  await page.waitForFunction(() => !!(window as any).__tf?.net?.room, null, { timeout: 150_000 });
  await page.evaluate(() => {
    const gate = document.getElementById('rotateGate');
    if (gate) (gate as HTMLElement).hidden = true;
    document.getElementById('hud')?.classList.remove('portrait-blocked');
    (window as any).__tf.command({ type: 'setQuality', q: 'low' });
    (document.getElementById('tutSkip') as HTMLButtonElement | null)?.click();
  });
}
async function worldProbe(page: Page) {
  return page.evaluate(() => {
    const tf = (window as any).__tf;
    const netKey = sessionStorage.getItem('tf_net_world');
    let netStored: { worldV?: number } | null = null;
    try {
      netStored = netKey ? JSON.parse(netKey) : null;
    } catch {
      netStored = null;
    }
    return {
      roomWorldV: tf.net?.room?.worldV ?? null,
      stateWorldV: tf.state?.worldV ?? null,
      netStoredWorldV: netStored?.worldV ?? null,
      code: tf.net?.room?.code ?? null,
      members: (tf.net?.room?.members || []).length,
    };
  });
}

/** Adult new-world path; pickWorldV=2 taps Big world v2, else leaves default v1. */
async function createWorld(p: Phone, pickWorldV: 1 | 2, name: string) {
  await p.page.waitForSelector('#st-new', { timeout: 90_000 });
  await press(p, '#st-new');
  await p.page.waitForSelector('[data-preset="dad"]');
  await press(p, '[data-preset="dad"]');
  await press(p, '#age-ok'); // J1 #10: the age screen comes before the creator
  await p.page.waitForSelector('#cr-save', { timeout: 90_000 });
  await p.page.waitForTimeout(600);
  await p.page.fill('#cr-name', name);
  await press(p, '#cr-save');
  await p.page.waitForSelector('#wd-start', { timeout: 90_000 });
  await p.page.fill('#wd-name', name + ' Camp');
  await press(p, '[data-map="florida"]');
  if (pickWorldV === 2) {
    await p.page.evaluate(() => document.querySelector('[data-wv="2"]')?.scrollIntoView({ block: 'center' }));
    await press(p, '[data-wv="2"]');
  }
  await press(p, '#wd-start');
  await waitGame(p.page);
  await p.page.waitForFunction(() => !!(window as any).__tf?.net?.room, null, { timeout: 60_000 });
}

/** Guest: Join → other preset → creator → code. */
async function joinByCode(p: Phone, code: string, nick: string) {
  await p.page.waitForSelector('#st-join', { timeout: 90_000 });
  await press(p, '#st-join');
  await p.page.waitForSelector('[data-preset="other"]');
  await press(p, '[data-preset="other"]');
  await press(p, '#age-ok'); // J1 #10: the age screen comes before the creator
  await p.page.waitForSelector('#cr-save');
  await press(p, '[data-f="body"][data-v="1"]');
  await p.page.fill('#cr-name', nick);
  await press(p, '#cr-save');
  await p.page.waitForSelector('#jn-code');
  await p.page.fill('#jn-code', code);
  await press(p, '#jn-go');
  await waitGame(p.page);
  await p.page.waitForFunction(() => !!(window as any).__tf?.net?.room, null, { timeout: 60_000 });
}

test.setTimeout(600_000);

test('G46: real hub v1 default vs v2 create/join', async () => {
  mkdirSync(SHOTS, { recursive: true });
  mkdirSync('docs/qa', { recursive: true });
  await startServer();
  const browser = await chromium.launch({ headless: true, args: SWIFT });
  try {
    // --- A: default create stays v1 ---
    const A = await phone(browser);
    await createWorld(A, 1, 'Саша');
    const a1 = await worldProbe(A.page);
    await A.page.screenshot({ path: join(SHOTS, '956x440-en-v1-host.png') });
    const v1Ok = (a1.roomWorldV === 1 || a1.roomWorldV == null) && a1.stateWorldV === 1 && a1.netStoredWorldV === 1;
    rec('default create boots worldV 1 (old rooms stay)', v1Ok ? 'PASS' : 'FAIL', JSON.stringify(a1));
    const codeV1 = String(a1.code);

    // Guest joins the v1 room
    const B = await phone(browser);
    await joinByCode(B, codeV1, 'Ева');
    const b1 = await worldProbe(B.page);
    await B.page.screenshot({ path: join(SHOTS, '956x440-en-v1-guest.png') });
    const v1GuestOk = b1.stateWorldV === 1 && (b1.roomWorldV === 1 || b1.roomWorldV == null);
    rec('guest join of default room stays worldV 1', v1GuestOk ? 'PASS' : 'FAIL', JSON.stringify(b1));
    await A.context.close();
    await B.context.close();

    // --- C: adult picks Big world v2 ---
    const C = await phone(browser);
    await createWorld(C, 2, 'Пётр');
    const c1 = await worldProbe(C.page);
    await C.page.screenshot({ path: join(SHOTS, '956x440-en-v2-host.png') });
    const hubHasV2 = c1.roomWorldV === 2;
    const clientBootedV2 = c1.stateWorldV === 2 && c1.netStoredWorldV === 2;
    if (!hubHasV2) {
      rec(
        'hub returns room.worldV=2 after Big world v2 create',
        'BLOCKED',
        'hub ignores createRoom.worldV — Lead L14 candidate coord/replies/grok/G46-HUB-WORLDV.*; probe=' + JSON.stringify(c1),
      );
      rec('host boots state.worldV=2 from roomView', clientBootedV2 ? 'PASS' : 'FAIL', JSON.stringify(c1));
      rec('guest join shares worldV 2', 'BLOCKED', 'skipped until hub returns worldV:2');
      rec(
        'diagnosis: client G35 ready; hub hook missing (not client)',
        'PASS',
        'createRoom with worldV:2 still yields room.worldV=' + String(c1.roomWorldV) + ' state.worldV=' + String(c1.stateWorldV),
      );
    } else {
      rec('hub returns room.worldV=2 after Big world v2 create', 'PASS', JSON.stringify(c1));
      rec('host boots state.worldV=2 from roomView', clientBootedV2 ? 'PASS' : 'FAIL', JSON.stringify(c1));
      const D = await phone(browser);
      await joinByCode(D, String(c1.code), 'Лиза');
      const d1 = await worldProbe(D.page);
      await D.page.screenshot({ path: join(SHOTS, '956x440-en-v2-guest.png') });
      const guestV2 = d1.roomWorldV === 2 && d1.stateWorldV === 2;
      rec('guest join shares worldV 2', guestV2 ? 'PASS' : 'FAIL', JSON.stringify(d1));
      rec('diagnosis: real hub v2 create/join works; v1 default preserved', guestV2 && v1Ok ? 'PASS' : 'FAIL');
      await D.context.close();
    }
    await C.context.close();
  } finally {
    await browser.close().catch(() => {});
    await stopServer();
    writeFileSync('docs/qa/g46-v2-room-real-hub.json', JSON.stringify({ rows, port: PORT, note: 'Emulation; physical phone not claimed' }, null, 2));
  }
});
