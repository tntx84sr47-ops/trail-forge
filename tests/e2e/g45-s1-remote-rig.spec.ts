/* eslint-disable @typescript-eslint/no-explicit-any */
import { test, chromium, type Page, type Browser, type BrowserContext, type CDPSession } from '@playwright/test';
import { spawn, type ChildProcess } from 'node:child_process';
import { mkdtempSync, mkdirSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { SWIFT, APP, tap, centerOf } from './helpers/touch';

/**
 * G45: isolate the s1-start failure "second phone never gets a remote rig". Stages are scored separately so a join that
 * works but a rig that never becomes visible is not one opaque FAIL. Also records SwiftShader fps / frame count while
 * waiting, and whether a pose exists / an Object3D named remote-<id> is in the scene (even if snapshot filters it out
 * because visible=false). Needs server/dist/tf2.mjs. Emulation only.
 */
const PORT = 3887;
const QUERY = `?title=1&gpu=1&server=ws://127.0.0.1:${PORT}/tf-ws`;
const DATA = mkdtempSync(join(tmpdir(), 'tf2-g45-'));
const SHOTS = 'docs/shots/g45';
type Row = { stage: string; status: 'PASS' | 'FAIL' | 'BLOCKED'; note?: string; ms?: number };
const rows: Row[] = [];
const rec = (stage: string, ok: boolean, note?: string, ms?: number) => {
  rows.push({ stage, status: ok ? 'PASS' : 'FAIL', note, ms });
  console.log(`${ok ? 'PASS' : 'FAIL'} ${stage}${ms != null ? ` (${ms}ms)` : ''}${note ? ' :: ' + note : ''}`);
};

let srv: ChildProcess | null = null;
const startServer = async () => {
  srv = spawn('node', ['server/dist/tf2.mjs'], { env: { ...process.env, PORT: String(PORT), TF_TEST: '1', TF_DATA: DATA }, stdio: 'ignore' });
  await new Promise((r) => setTimeout(r, 1800));
};
const stopServer = async () => { srv?.kill(); srv = null; await new Promise((r) => setTimeout(r, 500)); };

interface Phone { context: BrowserContext; page: Page; cdp: CDPSession }
async function phone(browser: Browser): Promise<Phone> {
  const context = await browser.newContext({ viewport: { width: 956, height: 440 }, hasTouch: true, isMobile: true });
  const page = await context.newPage();
  await page.addInitScript(() => {
    (window as any).__g45errs = [];
    window.addEventListener('error', (ev) => {
      (window as any).__g45errs.push({ msg: String(ev.error?.message || ev.message), stack: String(ev.error?.stack || '').slice(0, 800) });
    });
  });
  await page.goto(APP + QUERY, { waitUntil: 'domcontentloaded' });
  return { context, page, cdp: await context.newCDPSession(page) };
}
async function press(p: Phone, sel: string) {
  await p.page.waitForSelector(sel, { state: 'visible', timeout: 90_000 });
  await p.page.evaluate((s) => document.querySelector(s)?.scrollIntoView({ block: 'center' }), sel);
  await p.page.waitForTimeout(80);
  await tap(p.cdp, await centerOf(p.page, sel));
  await p.page.waitForTimeout(120);
}
async function waitGame(page: Page) {
  await page.waitForFunction(() => !!(window as any).__tf?.net, null, { timeout: 150_000 });
  await page.evaluate(() => {
    const gate = document.getElementById('rotateGate');
    if (gate) (gate as HTMLElement).hidden = true;
    document.getElementById('hud')?.classList.remove('portrait-blocked');
    (window as any).__tf.command({ type: 'setQuality', q: 'low' });
    (document.getElementById('tutSkip') as HTMLButtonElement | null)?.click();
  });
}

/** Probe what the remote pipeline knows about `id` without requiring snapshot visibility. */
async function probeRemote(page: Page, id: string) {
  return page.evaluate((i) => {
    const tf = (window as any).__tf;
    const member = tf.net.room?.members?.find((m: any) => m.id === i) ?? null;
    const pose = tf.net.poseOf?.(i) ?? null;
    const snap = (tf.remotePlayers?.() ?? []).find((r: any) => r.id === i) ?? null;
    const dbg = (window as any).__g45remote || null;
    return {
      member: member ? { id: member.id, char: member.char, app: member.app, online: member.online } : null,
      pose: pose ? { x: pose.x, y: pose.y, z: pose.z } : null,
      snap,
      dbg,
      members: (tf.net.room?.members || []).map((m: any) => m.id),
      me: tf.net.playerId,
    };
  }, id);
}

/** Monkey-patch the live RemotePlayers instance so we can see slot count / sync errors (no source edit). */
async function installRemoteDebug(page: Page) {
  await page.evaluate(() => {
    const w = window as any;
    w.__g45remote = {
      syncGroundCalls: 0,
      sceneAdds: [] as string[],
      errors: [] as string[],
      snapN: 0,
      lastIds: [] as string[],
      gameFrames: 0,
      tfHeightAt: 0,
      patchedGame: false,
      patchProbe: 0,
    };
    const orig = w.__tf.remotePlayers.bind(w.__tf);
    w.__tf.remotePlayers = () => {
      const list = orig();
      w.__g45remote.snapN = list.length;
      w.__g45remote.lastIds = list.map((r: any) => r.id);
      return list;
    };
    const g = w.__tf.game || w.__TF?.game;
    w.__g45remote.patchedGame = !!g;
    if (g && !g.__g45h) {
      const h = g.heightAt.bind(g);
      g.heightAt = (x: number, z: number) => {
        w.__g45remote.gameFrames++;
        try { return h(x, z); } catch (e) { w.__g45remote.errors.push('heightAt ' + String(e).slice(0, 80)); return 0; }
      };
      g.__g45h = 1;
      // prove the patch is live
      try { g.heightAt(0, 0); w.__g45remote.patchProbe = w.__g45remote.gameFrames; } catch (e) { w.__g45remote.errors.push('probe ' + String(e).slice(0, 60)); }
    }
    // Also wrap __tf.heightAt if present (same underlying game)
    if (typeof w.__tf.heightAt === 'function' && !w.__tf.__g45hh) {
      const hh = w.__tf.heightAt.bind(w.__tf);
      w.__tf.heightAt = (x: number, z: number) => { w.__g45remote.tfHeightAt++; return hh(x, z); };
      w.__tf.__g45hh = 1;
    }
    // Patch THREE scene add if we can reach the scene through the canvas
    try {
      const canvases = [...document.querySelectorAll('canvas')];
      for (const c of canvases) {
        const key = Object.keys(c).find((k) => k.startsWith('__three'));
        void key;
      }
    } catch { /* ignore */ }
    // Watch for remote-* object names appearing under any Object3D by polling snapshot of scene graph via hijacking Object3D.add once
    const THREE = w.THREE;
    if (THREE?.Object3D?.prototype && !THREE.Object3D.prototype.__g45) {
      const add = THREE.Object3D.prototype.add;
      THREE.Object3D.prototype.add = function (...args: any[]) {
        for (const o of args) {
          if (o?.name && String(o.name).startsWith('remote-')) w.__g45remote.sceneAdds.push(String(o.name) + (o.visible ? '+v' : '+h'));
        }
        return add.apply(this, args);
      };
      THREE.Object3D.prototype.__g45 = 1;
    }
  });
}

test.setTimeout(900_000);

test('G45: two-client join vs remote rig isolation', async () => {
  mkdirSync(SHOTS, { recursive: true });
  mkdirSync('docs/qa', { recursive: true });
  if (!(await import('node:fs')).existsSync('server/dist/tf2.mjs')) {
    rec('server/dist/tf2.mjs present', false, 'run npm run build:server');
    writeFileSync('docs/qa/g45-s1-remote-rig.json', JSON.stringify({ rows }, null, 2));
    return;
  }
  await startServer();
  const browser = await chromium.launch({ headless: true, args: SWIFT });
  try {
    const t0 = Date.now();
    const A = await phone(browser);
    await A.page.waitForSelector('#st-new', { timeout: 90_000 });
    rec('A title loads', true, undefined, Date.now() - t0);
    await press(A, '#st-new');
    await A.page.waitForSelector('[data-preset="dad"]');
    await press(A, '[data-preset="dad"]');
    await press(A, '#age-ok'); // J1 #10: the age screen comes before the creator
    await A.page.waitForSelector('#cr-save');
    await A.page.waitForTimeout(800);
    await press(A, '[data-f="skin"][data-v="6"]');
    await press(A, '[data-f="hairStyle"][data-v="3"]');
    await A.page.fill('#cr-name', 'Саша');
    await press(A, '#cr-save');
    await A.page.waitForSelector('#wd-start');
    await A.page.fill('#wd-name', 'G45 Camp');
    await press(A, '[data-map="florida"]');
    const tCreate = Date.now();
    await press(A, '#wd-start');
    await waitGame(A.page);
    await A.page.waitForFunction(() => !!(window as any).__tf.net.room, null, { timeout: 60_000 });
    const a0: any = await A.page.evaluate(() => {
      const tf = (window as any).__tf;
      const id = Object.keys(localStorage).find((k) => k.endsWith('.tf_room'))!;
      return { code: localStorage.getItem(id), me: tf.net.playerId, map: tf.state.mapId };
    });
    rec('A creates room and enters world', !!a0.code && !!a0.me, `code=${a0.code} map=${a0.map}`, Date.now() - tCreate);
    await A.page.screenshot({ path: join(SHOTS, 'a-in-world.png') });

    await installRemoteDebug(A.page);
    // install fps / frame counter + scene hook on A
    await A.page.evaluate(() => {
      const w = window as any;
      w.__g45 = { frames: 0, t0: performance.now(), last: performance.now(), dts: [] as number[] };
      const loop = () => {
        const now = performance.now();
        w.__g45.frames++;
        w.__g45.dts.push(now - w.__g45.last);
        if (w.__g45.dts.length > 120) w.__g45.dts.shift();
        w.__g45.last = now;
        requestAnimationFrame(loop);
      };
      requestAnimationFrame(loop);
      // try to capture three scene from the first Mesh's parent chain via __tf if exposed
      const rp = w.__tf?.remotePlayers;
      w.__tf.remoteDebug = (id: string) => {
        // re-scan via a side channel: count snapshot + ask net
        const snap = (w.__tf.remotePlayers?.() ?? []).find((r: any) => r.id === id);
        return snap ? { visible: true, scale: snap.scale } : null;
      };
      void rp;
    });

    const B = await phone(browser);
    const errorsBEarly: string[] = [];
    B.page.on('pageerror', (e) => { const t = (e as Error).stack || String(e); errorsBEarly.push(t.slice(0, 500)); console.log('PAGEERROR_B', t.slice(0, 500)); });
    B.page.on('console', (msg) => { if (msg.type() === 'error') { errorsBEarly.push('console:' + msg.text().slice(0, 160)); console.log('CONSERR_B', msg.text().slice(0, 160)); } });
    const tJoin = Date.now();
    await B.page.waitForSelector('#st-join', { timeout: 90_000 });
    await press(B, '#st-join');
    await B.page.waitForSelector('[data-preset="other"]');
    await press(B, '[data-preset="other"]');
    await press(B, '#age-ok'); // J1 #10: the age screen comes before the creator
    await B.page.waitForSelector('#cr-save');
    await press(B, '[data-f="body"][data-v="1"]');
    await press(B, '[data-f="skin"][data-v="2"]');
    await B.page.fill('#cr-name', 'Ева');
    await press(B, '#cr-save');
    await B.page.waitForSelector('#jn-code');
    await B.page.fill('#jn-code', a0.code);
    await press(B, '#jn-go');
    await waitGame(B.page);
    await B.page.waitForFunction(() => !!(window as any).__tf.net.room, null, { timeout: 60_000 });
    const b0: any = await B.page.evaluate(() => {
      const tf = (window as any).__tf;
      return { me: tf.net.playerId, room: tf.net.room?.code, map: tf.state.mapId, nick: tf.state.nickname };
    });
    rec('B joins room by code', b0.room === a0.code && b0.map === 'florida', `room=${b0.room} nick=${b0.nick}`, Date.now() - tJoin);
    await B.page.screenshot({ path: join(SHOTS, 'b-joined.png') });

    // members see each other on the wire
    const tMem = Date.now();
    let membersOk = false;
    try {
      await A.page.waitForFunction((i) => !!(window as any).__tf.net.room?.members.find((m: any) => m.id === i), b0.me, { timeout: 60_000 });
      await B.page.waitForFunction((i) => !!(window as any).__tf.net.room?.members.find((m: any) => m.id === i), a0.me, { timeout: 60_000 });
      membersOk = true;
    } catch (e) {
      rec('wire members mutual', false, String(e).slice(0, 120), Date.now() - tMem);
    }
    if (membersOk) {
      const apps = await A.page.evaluate(([a, b]) => {
        const ms = (window as any).__tf.net.room.members;
        return { a: ms.find((m: any) => m.id === a)?.app, b: ms.find((m: any) => m.id === b)?.app };
      }, [a0.me, b0.me] as any);
      rec('wire members mutual with appearance codes', !!(apps as any).a && !!(apps as any).b && (apps as any).a !== (apps as any).b, JSON.stringify(apps), Date.now() - tMem);
    }

    await installRemoteDebug(B.page);
    // install fps on B too
    await B.page.evaluate(() => {
      const w = window as any;
      w.__g45 = { frames: 0, t0: performance.now(), last: performance.now(), dts: [] as number[] };
      const loop = () => {
        const now = performance.now();
        w.__g45.frames++;
        w.__g45.dts.push(now - w.__g45.last);
        if (w.__g45.dts.length > 120) w.__g45.dts.shift();
        w.__g45.last = now;
        requestAnimationFrame(loop);
      };
      requestAnimationFrame(loop);
    });

    // wait up to 90s for visible remote snapshot (the s1-start assertion), probing every 2s
    const tRig = Date.now();
    let aSeesB = false;
    let bSeesA = false;
    let lastA: any = null;
    let lastB: any = null;
    const bootB = await B.page.evaluate(() => ({
      idle: !!(window as any).__tfIdle,
      panel: (window as any).__tf?.game?.state?.panel,
      sim: (window as any).__tf?.game?.state?.simTime,
      saver: !!(window as any).__tf?.game?.state?.batterySaver,
      hasNet: !!(window as any).__tf?.net?.room,
    }));
    const injected = await B.page.evaluate(() => (window as any).__g45errs || []);
    console.log('BOOT_B', JSON.stringify(bootB), 'earlyErr', JSON.stringify(errorsBEarly.slice(0, 8)), 'injected', JSON.stringify(injected).slice(0, 1200));
    const sim1 = bootB.sim;
    for (let i = 0; i < 45 && !(aSeesB && bSeesA); i++) {
      lastA = await probeRemote(A.page, b0.me);
      lastB = await probeRemote(B.page, a0.me);
      aSeesB = !!lastA.snap;
      bSeesA = !!lastB.snap;
      if (aSeesB && bSeesA) break;
      await A.page.waitForTimeout(2000);
    }
    const bootB2 = await B.page.evaluate(() => ({
      idle: !!(window as any).__tfIdle,
      panel: (window as any).__tf?.game?.state?.panel,
      sim: (window as any).__tf?.game?.state?.simTime,
      saver: !!(window as any).__tf?.game?.state?.batterySaver,
    }));
    console.log('BOOT_B2', JSON.stringify(bootB2), 'simDelta', (bootB2.sim ?? 0) - (sim1 ?? 0), 'pageerrors', JSON.stringify(errorsBEarly.slice(0, 8)));
    // Is the main rAF frame still scheduling? Count how often hero position is written by comparing a marker the frame loop updates: player matrix.
    const loopAlive = await B.page.evaluate(() => {
      const tf = (window as any).__tf;
      const a = tf.state.player.position.x;
      return new Promise<{ dx: number; framesApprox: number }>((res) => {
        let n = 0;
        const t0 = performance.now();
        const id = setInterval(() => {
          n++;
          const b = tf.state.player.position.x;
          // poke a look command so if frame runs it will apply
          tf.command({ type: 'look', yaw: tf.state.player.yaw + 0.01, pitch: 0 });
          if (performance.now() - t0 > 2000) { clearInterval(id); res({ dx: Math.abs(b - a), framesApprox: n }); }
        }, 100);
      });
    });
    console.log('LOOP_ALIVE_B', JSON.stringify(loopAlive));
    rec('B render/game heightAt keeps being called (frame loop alive)', (lastB as any)?.dbg?.gameFrames > 10, JSON.stringify((lastB as any)?.dbg));


    const fpsA = await A.page.evaluate(() => {
      const g = (window as any).__g45;
      const elapsed = (performance.now() - g.t0) / 1000;
      const dts = g.dts.slice(-30);
      const avg = dts.reduce((a: number, b: number) => a + b, 0) / Math.max(1, dts.length);
      return { frames: g.frames, elapsed: +elapsed.toFixed(1), fps: +(g.frames / elapsed).toFixed(2), avgDt: +avg.toFixed(0) };
    });
    const fpsB = await B.page.evaluate(() => {
      const g = (window as any).__g45;
      const elapsed = (performance.now() - g.t0) / 1000;
      const dts = g.dts.slice(-30);
      const avg = dts.reduce((a: number, b: number) => a + b, 0) / Math.max(1, dts.length);
      return { frames: g.frames, elapsed: +elapsed.toFixed(1), fps: +(g.frames / elapsed).toFixed(2), avgDt: +avg.toFixed(0) };
    });

    rec('A has pose for B (net.poseOf)', !!lastA?.pose, JSON.stringify({ pose: lastA?.pose, member: lastA?.member }), Date.now() - tRig);
    rec('B has pose for A (net.poseOf)', !!lastB?.pose, JSON.stringify({ pose: lastB?.pose, member: lastB?.member }));
    rec('A remotePlayers snapshot sees B (visible rig)', aSeesB, JSON.stringify({ snap: lastA?.snap, fps: fpsA, dbg: lastA?.dbg }));
    rec('B remotePlayers snapshot sees A (visible rig)', bSeesA, JSON.stringify({ snap: lastB?.snap, fps: fpsB, dbg: lastB?.dbg }));
    rec('SwiftShader fps on A during wait is above 0.5', fpsA.fps >= 0.5, JSON.stringify(fpsA));
    rec('SwiftShader fps on B during wait is above 0.5', fpsB.fps >= 0.5, JSON.stringify(fpsB));

    // If members+poses exist but snapshot is empty, the cause is NOT "join failed" — it is sync/visibility.
    const errs = await B.page.evaluate(() => ((window as any).__g45errs || []) as { msg: string; stack: string }[]).catch(() => [] as { msg: string; stack: string }[]);
    const bagCrash = errs.some((e) => /reading 'bag'/.test(e.msg));
    if (aSeesB && bSeesA) {
      rec('diagnosis: two-client join AND remote rigs both visible', true, `scaleB=${lastA?.snap?.scale} scaleA=${lastB?.snap?.scale}`);
    } else if (bagCrash) {
      rec('diagnosis: guest frame dies on state.equipment.bag (not SwiftShader fps)', true, errs[0]?.stack?.slice(0, 240) || errs[0]?.msg);
    } else if (membersOk && lastA?.pose && lastB?.pose && !(aSeesB && bSeesA)) {
      rec('diagnosis: join+poses OK but visible rig missing (sync/visibility, not join)', true, `fpsA=${fpsA.fps} fpsB=${fpsB.fps}`);
    } else if (membersOk && !(lastA?.pose && lastB?.pose)) {
      rec('diagnosis: join OK but poses never arrived (net pose stream)', true, JSON.stringify({ a: lastA?.pose, b: lastB?.pose }));
    }

    await A.page.screenshot({ path: join(SHOTS, 'a-after-wait.png') });
    await B.page.screenshot({ path: join(SHOTS, 'b-after-wait.png') });

    // restart persistence (same as s1-start tail), only if join worked
    if (membersOk) {
      await A.page.close();
      await B.page.close();
      await stopServer();
      await startServer();
      const page2 = await A.context.newPage();
      await page2.goto(APP + QUERY, { waitUntil: 'domcontentloaded' });
      const A2: Phone = { context: A.context, page: page2, cdp: await A.context.newCDPSession(page2) };
      try {
        await A2.page.waitForSelector('#st-continue', { timeout: 90_000 });
        await press(A2, '#st-continue');
        await waitGame(A2.page);
        await A2.page.waitForFunction(() => (window as any).__tf.net.room?.members?.length === 2, null, { timeout: 60_000 });
        const after = await A2.page.evaluate(() => ({
          code: (window as any).__tf.net.room.code,
          n: (window as any).__tf.net.room.members.length,
        }));
        rec('after server restart Continue restores room with 2 members', (after as any).code === a0.code && (after as any).n === 2, JSON.stringify(after));
      } catch (e) {
        rec('after server restart Continue restores room with 2 members', false, String(e).slice(0, 160));
      }
    }
  } finally {
    await browser.close().catch(() => {});
    await stopServer();
    writeFileSync('docs/qa/g45-s1-remote-rig.json', JSON.stringify({ rows, port: PORT, query: QUERY }, null, 2));
  }
});
