/**
 * H12 source-motion acquisition, not a runtime controller or final animation.
 * Run on a disposable local dev world, with the actual HERO v2 candidate loaded:
 * H12_APPROVED_ADAPTER_BLOB=<sha> TF_APP=http://127.0.0.1:4851/ node art-src/hero-v2/anim-actions/capture-live-actions.mjs
 * Optional: H12_ACTION=gather|craft|carry|mount, H12_MODEL=hero-g1-father-a-starter,
 * H12_OUT=/absolute/output/directory. Chromium/SwiftShader is not device QA.
 * H12_APPROVED_ADAPTER_BLOB=<LEAD-approved local git blob SHA> is required.
 * Run after LEAD/H10 contact-map integration; never use old mirrored contact
 * traces as the authoring baseline. Captures are reference material for Blender.
 */
import { chromium } from '@playwright/test';
import { mkdir, writeFile } from 'node:fs/promises';
import { resolve, join } from 'node:path';
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';

const url = new URL(process.env.TF_APP || 'http://127.0.0.1:4851/');
if (!['localhost', '127.0.0.1', '[::1]'].includes(url.hostname)) {
  throw new Error('H12 capture requires a disposable localhost dev world');
}
const model = process.env.H12_MODEL || 'hero-g1-father-a-starter';
if (!/^[a-z0-9-]{1,48}$/.test(model)) throw new Error('Invalid model ID');
url.searchParams.set('jac', '0');
url.searchParams.set('herov2', model);
const all = ['gather', 'craft', 'carry', 'mount'];
const actions = process.env.H12_ACTION ? [process.env.H12_ACTION] : all;
if (actions.some(a => !all.includes(a))) throw new Error('Unknown H12_ACTION');
const out = resolve(process.env.H12_OUT || 'test-results/hero-h12-actions');
await mkdir(out, { recursive: true });
const sha = execFileSync('git', ['rev-parse', 'HEAD'], { encoding: 'utf8' }).trim();
const status = execFileSync('git', ['status', '--porcelain'], { encoding: 'utf8' }).trim();
const adapterBlob = execFileSync('git', ['hash-object', 'client/src/actors/hero-glb-live.ts'], { encoding: 'utf8' }).trim();
const approvedAdapter = process.env.H12_APPROVED_ADAPTER_BLOB;
if (!/^[0-9a-f]{40}$/.test(approvedAdapter || '') || adapterBlob !== approvedAdapter) {
  throw new Error('Supply H12_APPROVED_ADAPTER_BLOB from LEAD-approved integrated H10 adapter; local file must match');
}
const source = { git: sha, dirty: !!status, adapterBlob, model, url: url.toString(), viewport: [956, 440] };
const browser = await chromium.launch({
  headless: true,
  args: ['--use-gl=angle', '--use-angle=swiftshader-webgl', '--ignore-gpu-blocklist'],
});
const sleep = (page, ms) => page.waitForTimeout(ms);

async function waitReady(page) {
  await page.goto(url.toString(), { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => !!window.__tf?.goCamp, null, { timeout: 90000 });
  await page.evaluate(() => {
    const tf = window.__tf;
    document.getElementById('tutSkip')?.click();
    const gate = document.getElementById('rotateGate');
    if (gate) gate.hidden = true;
    document.getElementById('hud')?.classList.remove('portrait-blocked');
    tf.command({ type: 'setQuality', q: 'low' });
    tf.goCamp();
    setInterval(() => {
      tf.state.quests.scenes.length = 0;
      tf.state.timeOfDay = 0.5;
      tf.state.weather = 'clear';
    }, 100);
  });
  await page.waitForFunction(() => {
    const root = window.__tf.scene.getObjectByName('char-hero-adult');
    return window.__tfHeroV2?.active === 1 && !!root?.getObjectByName('hero-v2');
  }, null, { timeout: 90000 });
  await sleep(page, 1500);
}
async function startCapture(page, resourceId = null) {
  await page.evaluate((resourceId) => {
    const tf = window.__tf;
    const root = tf.scene.getObjectByName('char-hero-adult');
    const mesh = root?.getObjectByName('hero-v2');
    if (!mesh) throw new Error('No actual mounted HERO v2 scene');
    const bones = [];
    mesh.traverse(o => { if (o.isBone) bones.push(o); });
    const names = bones.map(o => o.name);
    if (names.length < 15 || new Set(names).size !== names.length) {
      throw new Error('Missing or ambiguous production bones');
    }
    const sockets = ['hero-held-tool', 'offhand', 'gear-glove-l', 'gear-glove-r', 'gear-boot-l', 'gear-boot-r'];
    const socketObjects = sockets.map(n => root.getObjectByName(n));
    if (socketObjects.some(o => !o)) throw new Error('Required existing socket missing');
    const state = window.__h12Capture = {
      active: true, t0: performance.now(), frames: [], marks: [], invalid: [],
      skeleton: bones.map(o => ({ name: o.name, parent: o.parent?.name ?? null })),
      sockets, resourceId, raf: 0, last: -Infinity,
      initial: { inventory: tf.state.inventory.map(x => ({ id: x.id, qty: x.qty })) }
    };
    const mat = o => Array.from(o.matrixWorld.elements);
    function tick(now) {
      if (!state.active) return;
      const live = root.getObjectByName('hero-v2');
      if (window.__tfHeroV2?.active !== 1 || live !== mesh) {
        state.invalid.push({ t: now - state.t0, reason: 'model changed or released' });
        state.active = false;
        return;
      }
      if (now - state.last >= 1000 / 30 - 0.5) {
        const st = tf.state;
        const p = st.player;
        const props = [];
        root.traverse(o => { if (o.name.startsWith('tool:')) props.push({ name: o.name, world: mat(o), visible: o.visible }); });
        state.frames.push({
          t: now - state.t0, adapterFrames: window.__tfHeroV2.frames,
          player: { position: { x: p.position.x, y: p.position.y, z: p.position.z }, yaw: p.yaw, anim: p.anim },
          resourceHp: resourceId === null ? null : st.resources.find(r => r.id === resourceId)?.hp ?? null,
          jobs: st.craftQueue.map(j => ({ recipeId: j.recipeId, progress: j.progress, duration: j.duration })),
          carried: !!st.companion?.carried,
          mounted: st.horses.filter(h => h.mounted).map(h => ({ id: h.id, x: h.x, y: h.y, z: h.z })),
          rootWorld: mat(root), modelWorld: mat(mesh),
          bones: bones.map(o => ({ p: o.position.toArray(), q: o.quaternion.toArray(), s: o.scale.toArray(), w: mat(o) })),
          sockets: socketObjects.map(mat), props,
        });
        state.last = now;
        if (state.frames.length >= 3000) {
          state.invalid.push({ t: now - state.t0, reason: 'capture limit reached' });
          state.active = false;
          return;
        }
      }
      state.raf = requestAnimationFrame(tick);
    }
    state.raf = requestAnimationFrame(tick);
  }, resourceId);
  await sleep(page, 450);
}
const mark = (page, name) => page.evaluate(name => {
  const s = window.__h12Capture;
  s.marks.push({ name, t: performance.now() - s.t0 });
}, name);
async function stopCapture(page) {
  return page.evaluate(() => {
    const s = window.__h12Capture;
    if (!s) return null;
    s.active = false;
    cancelAnimationFrame(s.raf);
    return {
      skeleton: s.skeleton, sockets: s.sockets, resourceId: s.resourceId,
      marks: s.marks, invalid: s.invalid, frames: s.frames, initial: s.initial,
      final: { inventory: window.__tf.state.inventory.map(x => ({ id: x.id, qty: x.qty })) }
    };
  });
}
async function sideCamera(page, distance = 3.4) {
  await page.evaluate(distance => {
    const tf = window.__tf, p = tf.state.player.position;
    tf.camAt([p.x + distance, p.y + 0.9, p.z], [p.x, p.y + 0.85, p.z]);
  }, distance);
}
async function shot(page, action, phase) {
  await mark(page, 'screenshot:' + phase);
  await page.screenshot({ path: join(out, action + '-' + phase + '-956x440.png') });
}
async function gather(page, cdp) {
  const target = await page.evaluate(() => {
    const tf = window.__tf, st = tf.state;
    tf.command({ type: 'openPanel', panel: null });
    const tree = st.resources.find(r => r.kind === 'tree' && r.hp > 0);
    if (!tree) throw new Error('No living tree in fixture');
    const p = st.player.position;
    p.x = tree.x + 1.2; p.z = tree.z; p.y = tf.game.heightAt(p.x, p.z) + 1;
    st.player.yaw = Math.atan2(tree.x - p.x, tree.z - p.z);
    st.hotbar = ['axe', 'pick', 'sickle', null, null, null]; st.hotbarIndex = 0;
    return { id: tree.id, hp: tree.hp };
  });
  await sleep(page, 1000);
  await sideCamera(page);
  await startCapture(page, target.id);
  await shot(page, 'gather', 'before');
  const btn = await page.evaluate(() => {
    const el = document.querySelector('[data-btn="action"]');
    if (!el) throw new Error('Action button missing');
    const r = el.getBoundingClientRect(), x = r.left + r.width / 2, y = r.top + r.height / 2;
    const hit = document.elementFromPoint(x, y);
    if (!hit || !(hit === el || el.contains(hit))) throw new Error('Action button is covered');
    return { x, y, id: 1 };
  });
  await mark(page, 'action-touch-start');
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [btn] });
  try {
    await page.waitForFunction(({ id, hp }) =>
      window.__tf.state.resources.some(r => r.id === id && r.hp < hp), target, { timeout: 30000 });
    await shot(page, 'gather', 'after-hit');
    await sleep(page, 900);
  } finally {
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    await mark(page, 'action-touch-end');
  }
  await sleep(page, 1100);
  await shot(page, 'gather', 'recovery');
}
async function craft(page) {
  await page.evaluate(() => {
    const tf = window.__tf;
    tf.state.inventory.length = 0;
    tf.state.inventory.push({ id: 'wood', qty: 500 });
    if (tf.state.labor) tf.state.labor.points = 999;
    tf.command({ type: 'openPanel', panel: 'craft' });
  });
  await page.locator('[data-ctab="can"]').click({ timeout: 15000 });
  await page.locator('[data-rid="craft_plank"]').click({ timeout: 15000 });
  await page.locator('[data-make]').waitFor({ state: 'visible', timeout: 15000 });
  await sideCamera(page);
  await startCapture(page);
  await mark(page, 'craft-make-click');
  await page.locator('[data-make]').click({ timeout: 15000 });
  await page.waitForFunction(() => window.__tf.state.craftQueue.some(j => j.recipeId === 'craft_plank'),
    null, { timeout: 15000 });
  await page.evaluate(() => window.__tf.command({ type: 'openPanel', panel: null }));
  await sleep(page, 700);
  await shot(page, 'craft', 'working');
  await sleep(page, 3500);
  await shot(page, 'craft', 'later');
}
async function carry(page) {
  await sideCamera(page, 4.2);
  await startCapture(page);
  await shot(page, 'carry', 'before');
  await mark(page, 'toggleCarryAdam');
  await page.evaluate(() => window.__tf.command({ type: 'toggleCarryAdam' }));
  await page.waitForFunction(() => !!window.__tf.state.companion?.carried && !!window.__tfCarry?.fit,
    null, { timeout: 30000 });
  await sleep(page, 700);
  await shot(page, 'carry', 'held');
  await sleep(page, 1000);
  await mark(page, 'toggleCarryAdam-release');
  await page.evaluate(() => window.__tf.command({ type: 'toggleCarryAdam' }));
  await page.waitForFunction(() => !window.__tf.state.companion?.carried, null, { timeout: 15000 });
  await sleep(page, 1000);
  await shot(page, 'carry', 'released');
}
async function mount(page) {
  await page.evaluate(() => {
    const tf = window.__tf, p = tf.state.player.position;
    p.x = 40; p.z = 40; p.y = tf.game.heightAt(40, 40) + 1;
    tf.command({ type: 'callHorse' });
  });
  await page.waitForFunction(() => window.__tf.state.horses.some(h => h.tamed), null, { timeout: 30000 });
  await sleep(page, 1500);
  await page.evaluate(() => {
    const tf = window.__tf, h = tf.state.horses.find(q => q.tamed);
    h.x = 41.2; h.z = 40.8; h.y = tf.game.heightAt(h.x, h.z);
  });
  await sleep(page, 500);
  await sideCamera(page, 5.5);
  await startCapture(page);
  await shot(page, 'mount', 'before');
  await mark(page, 'mount-command');
  await page.evaluate(() => window.__tf.command({ type: 'mount' }));
  await page.waitForFunction(() => window.__tf.state.horses.some(h => h.mounted), null, { timeout: 30000 });
  await sleep(page, 700);
  await shot(page, 'mount', 'seated');
  await sleep(page, 1800);
  await shot(page, 'mount', 'settled');
}
function validate(data, action) {
  if (!data || data.invalid.length || data.frames.length < 10) throw new Error('Incomplete live trace');
  const frames = data.frames;
  if (frames.some((f,i) => !Number.isFinite(f.t) || (i && f.t <= frames[i-1].t))) throw new Error('Invalid timestamps');
  if (frames.some(f => f.bones.length !== data.skeleton.length ||
      f.bones.some(b => [...b.p,...b.q,...b.s,...b.w].some(n => !Number.isFinite(n))))) {
    throw new Error('Invalid bone channels');
  }
  if (new Set(frames.map(f => f.adapterFrames)).size < 5) throw new Error('No advancing live adapter');
  const has = fn => frames.some(fn);
  if (action === 'gather' && !has(f => f.resourceHp !== null && f.resourceHp < frames[0].resourceHp))
    throw new Error('No observed gather HP transition');
  if (action === 'craft' && !has(f => f.jobs.some(j => j.recipeId === 'craft_plank')))
    throw new Error('No observed real craft job');
  if (action === 'carry' && (!has(f => f.carried) || frames.at(-1).carried))
    throw new Error('No observed carry/release transition');
  if (action === 'mount' && !has(f => f.mounted.length)) throw new Error('No observed mount transition');
  return { frameCount: frames.length, durationMs: frames.at(-1).t - frames[0].t,
    maxGapMs: Math.max(...frames.slice(1).map((f,i) => f.t-frames[i].t)) };
}
const impl = { gather, craft, carry, mount };
const results = [];
try {
  for (const action of actions) {
    const ctx = await browser.newContext({ viewport: { width: 956, height: 440 }, hasTouch: true, isMobile: true });
    const page = await ctx.newPage();
    const errors = [];
    const assets = [];
    page.on('response', response => {
      if (response.ok() && new URL(response.url()).pathname.endsWith('/assets/hero-v2/' + model + '.glb')) {
        assets.push(response.body().then(bytes => ({ sha256: createHash('sha256').update(bytes).digest('hex'), bytes: bytes.length, url: response.url() })).catch(e => ({ error: String(e) })));
      }
    });
    page.on('pageerror', e => errors.push(String(e)));
    let data = null, result = null, failure = null, asset = null;
    try {
      await waitReady(page);
      const loaded = await Promise.all(assets);
      if (!loaded.length || loaded.some(a => a.error || !a.bytes || a.sha256 !== loaded[0].sha256)) throw new Error('Missing or inconsistent actual served GLB response');
      asset = loaded[0];
      await impl[action](page, await ctx.newCDPSession(page));
      data = await stopCapture(page);
      result = validate(data, action);
      if (errors.length) throw new Error('Browser page errors');
    } catch (e) {
      failure = String(e);
      if (!data) data = await stopCapture(page).catch(() => null);
    } finally {
      await writeFile(join(out, action + '.json'), JSON.stringify({
        schema: 'trail-frontier-h12-source-motion/1',
        source: { ...source, asset }, action, result, failure, errors, data,
        conventions: { worldMatrix: 'Three.js column-major, +Y up, metres; quaternion: xyzw',
          timing: 'observed requestAnimationFrame timestamps and state transitions, not exact sim event timestamps',
          acceptance: 'source acquisition only; no visual, contact, native or production approval' }
      }));
      results.push({ action, result, failure, errors, asset });
      await ctx.close();
    }
  }
} finally {
  await browser.close();
  await writeFile(join(out, 'manifest.json'), JSON.stringify({ source, results }, null, 2));
}
if (results.some(r => r.failure)) process.exitCode = 1;
