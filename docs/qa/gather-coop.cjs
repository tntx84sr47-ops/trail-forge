/* Co-op QA of the shared gather target selector + terrain cue (ChatGPT review/chatgpt-gather-cue-63fb6d1).
 * Host A + joiner B on a real RoomSim server (TF_TEST=1), 956x440, real CDP touches.
 *   node docs/qa/gather-coop.cjs [app=http://127.0.0.1:4872/] [outPrefix=docs/shots/qa-gather]
 * Needs the `/tf-test/res` hook (QA-only, added in the QA worktree, not in the candidate). */
const { chromium } = require('@playwright/test');
const { spawn } = require('child_process');
const fs = require('fs');
const os = require('os');
const path = require('path');
const APP = process.argv[2] || 'http://127.0.0.1:4872/';
const OUT = process.argv[3] || 'docs/shots/qa-gather';
const PORT = 3891;
const Q = `?gpu=1&server=ws://127.0.0.1:${PORT}/tf-ws`;
const VP = { width: 956, height: 440 };
const results = [];
const rec = (name, ok, detail) => {
  results.push({ name, ok, detail });
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}  ${detail ?? ''}`);
};
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let code = '';
const api = async (p) => (await fetch(`http://127.0.0.1:${PORT}/tf-test/${p}`)).json();

async function launch() {
  const browser = await chromium.launch({ headless: true, args: ['--use-gl=angle', '--use-angle=swiftshader-webgl', '--ignore-gpu-blocklist'] });
  const context = await browser.newContext({ viewport: VP, hasTouch: true, isMobile: true });
  const page = await context.newPage();
  page.on('pageerror', (e) => console.log('pageerror', String(e).slice(0, 200)));
  await page.goto(APP + Q, { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => !!window.__tf?.goCamp, null, { timeout: 120000 });
  await sleep(1200);
  await page.evaluate(() => {
    const g = document.getElementById('rotateGate');
    if (g) g.hidden = true;
    document.getElementById('hud')?.classList.remove('portrait-blocked');
    window.__tf.command({ type: 'setQuality', q: 'low' });
    window.__tf.goCamp();
  });
  const cdp = await context.newCDPSession(page);
  return { browser, page, cdp };
}
const ev = (page, expr) => page.evaluate(`(() => { const tf = window.__tf; return ${expr}; })()`);
const touch = (cdp, type, pts) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: pts.map((p, i) => ({ x: p.x, y: p.y, id: p.id ?? i + 1 })) });
const box = async (page, sel) => {
  const b = await page.evaluate((s) => { const r = document.querySelector(s)?.getBoundingClientRect(); return r ? { x: r.x + r.width / 2, y: r.y + r.height / 2 } : null; }, sel);
  if (!b) throw new Error('no ' + sel);
  return b;
};
async function tap(page, cdp, sel) {
  const c = await box(page, sel);
  await touch(cdp, 'touchStart', [c]);
  await sleep(70);
  await touch(cdp, 'touchEnd', []);
  await sleep(400);
}

/* a tree plus an approach direction such that, standing 6.2 / 6.9 m from it, no other tree is within 6.7 m */
async function pickTree(page, used) {
  return page.evaluate((usedIds) => {
    const st = window.__tf.state;
    const c = st.camp;
    const trees = st.resources.filter((r) => r.kind === 'tree' && r.hp > 0);
    for (const t of trees) {
      const dc = Math.hypot(t.x - c.x, t.z - c.z);
      if (usedIds.includes(t.id) || dc < 15 || dc > 250) continue;
      for (let k = 0; k < 16; k++) {
        const a = (k / 16) * Math.PI * 2;
        const ux = Math.cos(a);
        const uz = Math.sin(a);
        const ok = [6.9, 6.2, 3.0].every((d) => trees.every((o) => o.id === t.id || Math.hypot(o.x - (t.x + ux * d), o.z - (t.z + uz * d)) > (d === 3.0 ? 3.2 : 6.7)));
        if (ok) return { id: t.id, x: t.x, z: t.z, hp: t.hp, ux, uz };
      }
    }
    return null;
  }, used);
}
const cueVisible = (page) => ev(page, `!!tf.scene.getObjectByName('gather-target-cue')?.visible`);
const resHp = (page, id) => ev(page, `tf.state.resources.find(r => r.id === ${JSON.stringify(id)})?.hp ?? null`);
const distTo = (page, r) => ev(page, `Math.hypot(tf.state.player.position.x - ${r.x}, tf.state.player.position.z - ${r.z})`);

async function stand(page, pid, x, z, yaw = 0) {
  await api(`place?room=${code}&id=${pid}&x=${x}&z=${z}&yaw=${yaw}`);
  await sleep(2500);
}
async function hold(page, cdp, ms) {
  const c = await box(page, '[data-btn="action"]');
  await touch(cdp, 'touchStart', [c]);
  await sleep(ms);
  await touch(cdp, 'touchEnd', []);
  await sleep(600);
}

async function suite(label, who, pid, tree, otherPage) {
  const { page, cdp } = who;
  const tag = label.toLowerCase();
  const face = Math.atan2(-tree.ux, -tree.uz);
  await ev(page, `tf.command({ type: 'hotbar', slot: 0 })`);
  console.log(`--- ${label}: tree ${tree.id} at ${tree.x.toFixed(1)},${tree.z.toFixed(1)}`);

  // 1) 6.9 m: outside the 6.5 m reach -> no cue, no hit
  await stand(page, pid, tree.x + tree.ux * 6.9, tree.z + tree.uz * 6.9, face);
  const d1 = await distTo(page, tree);
  const cue1 = await cueVisible(page);
  const hp1a = await resHp(page, tree.id);
  await hold(page, cdp, 2500);
  const hp1b = await resHp(page, tree.id);
  await page.screenshot({ path: `${OUT}-${tag}-far-956x440.png` });
  rec(`${label} 6.9 m: cue hidden and the hit is refused`, !cue1 && hp1a === hp1b, `d=${d1.toFixed(2)} cue=${cue1} hp ${hp1a}->${hp1b}`);

  // 2) 6.2 m: inside -> cue, and the hold really damages the tree on the server
  await stand(page, pid, tree.x + tree.ux * 6.2, tree.z + tree.uz * 6.2, face);
  const d2 = await distTo(page, tree);
  const cue2 = await cueVisible(page);
  const pos = await ev(page, `(() => { const m = tf.scene.getObjectByName('gather-target-cue'); return { x: m.position.x, z: m.position.z }; })()`);
  const cueDist = Math.hypot(pos.x - tree.x, pos.z - tree.z);
  await page.screenshot({ path: `${OUT}-${tag}-near-956x440.png` });
  const hp2a = await resHp(page, tree.id);
  await hold(page, cdp, 4000);
  const hp2b = await resHp(page, tree.id);
  rec(`${label} 6.2 m: cue on the tree (ring about 0.75 m from it) and the server hit lands`, cue2 && Math.abs(cueDist - 0.75) < 0.2 && hp2b < hp2a, `d=${d2.toFixed(2)} cue=${cue2} ringToTree=${cueDist.toFixed(2)} hp ${hp2a}->${hp2b}`);

  // 3) moving hides the cue
  await stand(page, pid, tree.x + tree.ux * 6.2, tree.z + tree.uz * 6.2, face);
  const cue3a = await cueVisible(page);
  const s0 = await box(page, '#stickZone').catch(() => ({ x: 120, y: 320 }));
  await touch(cdp, 'touchStart', [{ x: 110, y: 330, id: 7 }]);
  await sleep(100);
  await touch(cdp, 'touchMove', [{ x: 110, y: 290, id: 7 }]);
  await sleep(1800);
  const cue3b = await cueVisible(page);
  const sp = await ev(page, `Math.hypot(tf.state.player.velocity.x, tf.state.player.velocity.z)`);
  await touch(cdp, 'touchEnd', []);
  rec(`${label} walking hides the cue`, cue3a && !cue3b && sp > 0.5, `before=${cue3a} walking=${cue3b} speed=${sp.toFixed(2)}`);

  // 4) a panel hides the cue
  await stand(page, pid, tree.x + tree.ux * 6.2, tree.z + tree.uz * 6.2, face);
  const cue4a = await cueVisible(page);
  await tap(page, cdp, '[data-act="bag"]');
  await sleep(800);
  const panel = await ev(page, 'tf.state.panel');
  const cue4b = await cueVisible(page);
  await page.screenshot({ path: `${OUT}-${tag}-panel-956x440.png` });
  await ev(page, `tf.state.panel = null`);
  await sleep(1200);
  const cue4c = await cueVisible(page);
  rec(`${label} bag panel hides the cue, closing brings it back`, cue4a && panel && !cue4b && cue4c, `before=${cue4a} panel=${panel} open=${cue4b} closed=${cue4c}`);

  // 5) carcass priority: tree 3.0 m away, carcass 6.0 m away (nearer tree would win without the carcass priority)
  const rid = `qa_carcass_${tag}`;
  await stand(page, pid, tree.x + tree.ux * 3.0, tree.z + tree.uz * 3.0, Math.atan2(-tree.uz, tree.ux));
  await api(`res?room=${code}&rid=${rid}&kind=carcass&x=${tree.x + tree.ux * 3.0 - tree.uz * 6.0}&z=${tree.z + tree.uz * 3.0 + tree.ux * 6.0}&hp=6`);
  await sleep(2500);
  const carc = await ev(page, `tf.state.resources.find(r => r.id === ${JSON.stringify(rid)}) ?? null`);
  const cue5 = await cueVisible(page);
  const cpos = await ev(page, `(() => { const m = tf.scene.getObjectByName('gather-target-cue'); return { x: m.position.x, z: m.position.z }; })()`);
  const toCarc = carc ? Math.hypot(cpos.x - carc.x, cpos.z - carc.z) : 99;
  const toTree = Math.hypot(cpos.x - tree.x, cpos.z - tree.z);
  const near = label === 'Host' ? await ev(page, 'tf.state.nearResourceId') : 'n/a (non-host)';
  await page.screenshot({ path: `${OUT}-${tag}-carcass-956x440.png` });
  const t0 = await resHp(page, tree.id);
  const c0 = await resHp(page, rid);
  await hold(page, cdp, 4000);
  const t1 = await resHp(page, tree.id);
  const c1 = await resHp(page, rid);
  rec(`${label} carcass (6 m) wins over a tree (3 m): cue and hit go to the carcass`, !!carc && cue5 && toCarc < toTree && c1 < c0 && t1 === t0, `cueToCarcass=${toCarc.toFixed(2)} cueToTree=${toTree.toFixed(2)} nearResourceId=${near} carcass hp ${c0}->${c1} tree hp ${t0}->${t1}`);
}

(async () => {
  const srv = spawn('node', ['server/dist/tf2.mjs'], { env: { ...process.env, PORT: String(PORT), TF_TEST: '1', TF_DATA: fs.mkdtempSync(path.join(os.tmpdir(), 'tf2-gather-')) }, stdio: 'ignore' });
  await sleep(1500);
  const A = await launch();
  const B = await launch();
  try {
    await ev(A.page, `tf.state.parental.profile = 'adult'`);
    await ev(A.page, `tf.net.createRoom('family')`);
    await A.page.waitForFunction(() => window.__tf.net.room?.code, null, { timeout: 30000 });
    code = await ev(A.page, 'tf.net.room.code');
    await ev(B.page, `tf.state.parental.profile = 'adult'`);
    await ev(B.page, `tf.net.joinRoom(${JSON.stringify(code)})`);
    for (const p of [A.page, B.page]) {
      await p.waitForFunction(() => window.__tf?.online?.stats?.snaps > 0, null, { timeout: 180000 });
      await p.evaluate(() => { const g = document.getElementById('rotateGate'); if (g) g.hidden = true; window.__tf.command({ type: 'setQuality', q: 'low' }); document.getElementById('tutSkip')?.click(); });
    }
    await A.page.waitForFunction(() => window.__tf.net.room?.members.length === 2, null, { timeout: 30000 });
    for (const p of [A, B]) {
      if (await ev(p.page, 'tf.state.panel === "together"')) { await tap(p.page, p.cdp, '.pn-x'); }
      await ev(p.page, 'tf.state.panel = null');
    }
    const aId = await ev(A.page, 'tf.net.playerId');
    const bId = await ev(B.page, 'tf.net.playerId');
    const tA = await pickTree(A.page, []);
    const tB = await pickTree(B.page, [tA?.id]);
    if (!tA || !tB) throw new Error('no isolated trees');
    console.log('room', code, 'A', aId, 'B', bId);
    await suite('Host', A, aId, tA);
    await suite('Joiner', B, bId, tB);
  } catch (e) {
    rec('harness', false, String(e).slice(0, 300));
  }
  fs.writeFileSync('/tmp/gather-coop.json', JSON.stringify(results, null, 1));
  console.log(`\n${results.filter((r) => r.ok).length}/${results.length} pass`);
  await A.browser.close();
  await B.browser.close();
  srv.kill();
})();
