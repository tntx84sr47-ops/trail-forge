import { test, expect } from '@playwright/test';
import { launch } from './helpers/touch';

/* eslint-disable @typescript-eslint/no-explicit-any */
/** HERO v2 (H10 contract): the Blender-built GLB is mounted on the adult hero and driven by the game's own joints. Idle, walk, run frames at 956x440
 *  with a free side camera; the default game (no flag) loads nothing. The mesh is the CONTRACT DUMMY, not character art. */
const FLAG = '?jac=0&herov2=hero-contract-dummy';
const G1 = '?jac=0&herov2=hero-g1-adult-male';
const FA = '?jac=0&herov2=hero-g1-father-a';
const FS = '?jac=0&herov2=hero-g1-father-a-starter';  // H08: the same father in the starter outfit (shirt, trousers, belt, boots)

for (const [flag, tag, bones] of [[FLAG, 'dummy', 12], [G1, 'g1', 15], [FA, 'father-a', 15], [FS, 'father-a-starter', 15]] as const) test(`hero v2 ${tag}: follows the hero joints (idle, walk, run)`, async () => {
  test.setTimeout(300_000);
  const { browser, page } = await launch({ width: 956, height: 440 }, flag);
  const errs: string[] = [];
  page.on('pageerror', (e) => errs.push(e.message));
  await page.evaluate(() => { const tf = (window as any).__tf; document.getElementById('tutSkip')?.click(); setInterval(() => { tf.state.quests.scenes.length = 0; tf.state.timeOfDay = 0.5; tf.state.weather = 'clear'; }, 100); const p = tf.state.player.position; p.x = 40; p.z = 40; p.y = tf.game.heightAt(40, 40) + 1; for (const h of tf.state.horses) { h.x = 90; h.z = 90; } tf.state.companion.x = 80; tf.state.companion.z = 80; });
  await expect.poll(() => page.evaluate(() => (window as any).__tfHeroV2.active), { timeout: 60_000 }).toBe(1);
  const st = await page.evaluate(() => ({ ...(window as any).__tfHeroV2 }));
  console.log('V2', JSON.stringify(st));
  expect(st.error).toBe('');
  expect(st.bones).toBe(bones);
  expect(st.hiddenOld).toBeGreaterThan(5);
  // look at the new mesh alone: the worn gear (shirt, trousers, boots, bag) hangs on the sockets and stays in the game, hide it for these frames
  await page.evaluate(() => { const tf = (window as any).__tf; const root = tf.scene.getObjectByName('char-hero-adult'); for (const n of ['gear-vest', 'gear-pants', 'gear-boot-l', 'gear-boot-r', 'gear-glove-l', 'gear-glove-r', 'gear-bag', 'gear-hat']) { const o = root.getObjectByName(n); if (o) o.visible = false; } });
  // a FIXED side camera 3.4 m east of the path: the hero walks past it along -z (yaw PI), real keys, no teleports
  await page.evaluate(() => { const tf = (window as any).__tf; const p = tf.state.player.position; tf.state.player.yaw = Math.PI; const y = p.y; tf.camAt([p.x + 3.4, y + 0.9, p.z - 3.6], [p.x, y + 0.85, p.z - 3.6]); document.body.classList.add('tf-cutscene'); });
  await page.waitForTimeout(1500);
  await page.screenshot({ path: `docs/hero/game/hero-v2-${tag}-idle-956x440.png` });
  const where = () => page.evaluate(() => { const p = (window as any).__tf.state.player.position; return { x: p.x, z: p.z }; });
  const z0 = (await where()).z;
  await page.keyboard.down('KeyW');
  for (const [i, ms] of [600, 500, 500].entries()) { await page.waitForTimeout(ms); await page.screenshot({ path: `docs/hero/game/hero-v2-${tag}-walk${i + 1}-956x440.png` }); }
  const zWalk = (await where()).z;
  await page.keyboard.down('ShiftLeft');
  for (const [i, ms] of [600, 400, 400].entries()) { await page.waitForTimeout(ms); await page.screenshot({ path: `docs/hero/game/hero-v2-${tag}-run${i + 1}-956x440.png` }); }
  const zRun = (await where()).z;
  await page.keyboard.up('ShiftLeft'); await page.keyboard.up('KeyW');
  console.log('Z', z0, zWalk, zRun);
  expect(z0 - zWalk).toBeGreaterThan(1.5); // the hero really walked (-z)
  expect(zWalk - zRun).toBeGreaterThan(1.5);
  const after = await page.evaluate(() => ({ ...(window as any).__tfHeroV2 }));
  console.log('V2 after', JSON.stringify(after));
  expect(after.frames).toBeGreaterThan(20);
  expect(after.maxBoneDeg).toBeGreaterThan(15); // the legs and arms really swing: the bones follow the joints
  expect(errs).toEqual([]);
  await browser.close();
});

/** H06 / H08 in the game: a face close-up frame (956x440) and the DEFAULT state (the game's own worn gear NOT hidden) so the overlap with the baked clothes is visible. */
test('hero v2 father-a-starter: face close-up + default gear state', async () => {
  test.setTimeout(240_000);
  const { browser, page } = await launch({ width: 956, height: 440 }, FS);
  const errs: string[] = [];
  page.on('pageerror', (e) => errs.push(e.message));
  await page.evaluate(() => { const tf = (window as any).__tf; document.getElementById('tutSkip')?.click(); setInterval(() => { tf.state.quests.scenes.length = 0; tf.state.timeOfDay = 0.5; tf.state.weather = 'clear'; }, 100); const p = tf.state.player.position; p.x = 40; p.z = 40; p.y = tf.game.heightAt(40, 40) + 1; for (const h of tf.state.horses) { h.x = 90; h.z = 90; } tf.state.companion.x = 80; tf.state.companion.z = 80; });
  await expect.poll(() => page.evaluate(() => (window as any).__tfHeroV2.active), { timeout: 60_000 }).toBe(1);
  await page.waitForTimeout(1500);
  const gear = await page.evaluate(() => { const r = (window as any).__tf.scene.getObjectByName('char-hero-adult'); return ['gear-vest', 'gear-pants', 'gear-boot-l', 'gear-hat'].map((n) => [n, r.getObjectByName(n)?.children.filter((c: any) => c.visible).length ?? -1]); });
  console.log('GEAR', JSON.stringify(gear));
  // default state: a side view of the whole hero, nothing hidden
  await page.evaluate(() => { const tf = (window as any).__tf; const p = tf.state.player.position; tf.state.player.yaw = Math.PI; const y = p.y; tf.camAt([p.x + 3.0, y + 0.9, p.z - 0.6], [p.x, y + 0.9, p.z]); });
  await page.waitForTimeout(800);
  await page.screenshot({ path: 'docs/hero/game/hero-v2-father-a-starter-default-gear-956x440.png' });
  // face: camera 0.75 m in front of the head (the hero faces -z), a little above the eyes
  const head = await page.evaluate(() => { const r = (window as any).__tf.scene.getObjectByName('char-hero-adult'); const h = r.getObjectByName('head'); const v = h.getWorldPosition(new (h.position.constructor as any)()); return { x: v.x, y: v.y, z: v.z }; });
  await page.evaluate((h) => { (window as any).__tf.camAt([h.x + 0.12, h.y + 0.14, h.z - 0.85], [h.x, h.y + 0.1, h.z]); }, head);
  await page.evaluate(() => { for (const el of Array.from(document.body.querySelectorAll<HTMLElement>('*'))) { if (el.tagName === 'CANVAS' || el.querySelector('canvas')) continue; const pos = getComputedStyle(el).position; if (pos === 'fixed' || pos === 'absolute') el.style.display = 'none'; } }); // HUD and name plates off: the face alone
  await page.waitForTimeout(800);
  await page.screenshot({ path: 'docs/hero/game/hero-v2-father-a-starter-closeup-956x440.png' });
  // a worn hat hides the baked hair, worn boots hide the baked boots (a dummy visible child on the socket stands for the equipped item)
  const vis = () => page.evaluate(() => { const r = (window as any).__tf.scene.getObjectByName('char-hero-adult'); const out: Record<string, number> = {}; r.getObjectByName('hero-v2').traverse((o: any) => { if (o.isMesh && o.material?.name) out[o.material.name] = (out[o.material.name] ?? 0) + (o.visible ? 1 : 0); }); return out; });
  const before = await vis();
  expect(before.H_HairCards).toBeGreaterThan(0);
  expect(before.H_Boots).toBeGreaterThan(0);
  await page.evaluate(() => { const r = (window as any).__tf.scene.getObjectByName('char-hero-adult'); for (const n of ['gear-hat', 'gear-boot-l']) { const sock = r.getObjectByName(n); const o = sock.clone(false); o.name = 'test-worn'; sock.add(o); } });
  await page.waitForTimeout(600);
  const worn = await vis();
  expect(worn.H_HairCards).toBe(0);
  expect(worn.H_Boots).toBe(0);
  expect(worn.H_Shirt).toBeGreaterThan(0); // a vest would go over the shirt: the shirt stays
  expect(errs).toEqual([]);
  await browser.close();
});

/** H07: posed tool grip on father-a-starter — H10 wrist handAnchors keep hero-held-tool on the MH wrist. */
test('hero v2 father-a-starter: H07 tool grip + wrist anchors', async () => {
  test.setTimeout(240_000);
  const { browser, page } = await launch({ width: 956, height: 440 }, FS);
  const errs: string[] = [];
  page.on('pageerror', (e) => errs.push(e.message));
  await page.evaluate(() => {
    const tf = (window as any).__tf;
    document.getElementById('tutSkip')?.click();
    setInterval(() => { tf.state.quests.scenes.length = 0; tf.state.timeOfDay = 0.5; tf.state.weather = 'clear'; }, 100);
    const p = tf.state.player.position; p.x = 40; p.z = 40; p.y = tf.game.heightAt(40, 40) + 1;
    for (const h of tf.state.horses) { h.x = 90; h.z = 90; }
    tf.state.companion.x = 80; tf.state.companion.z = 80;
  });
  await expect.poll(() => page.evaluate(() => (window as any).__tfHeroV2.active), { timeout: 60_000 }).toBe(1);
  const st = await page.evaluate(() => ({ ...(window as any).__tfHeroV2 }));
  expect(st.handAnchors).toBeGreaterThanOrEqual(4); // offhand, gloves, hero-held-tool
  // hide baked gear sockets' old meshes for a clean grip silhouette
  await page.evaluate(() => {
    const root = (window as any).__tf.scene.getObjectByName('char-hero-adult');
    for (const n of ['gear-vest', 'gear-pants', 'gear-boot-l', 'gear-boot-r', 'gear-glove-l', 'gear-glove-r', 'gear-bag', 'gear-hat']) {
      const o = root.getObjectByName(n); if (o) o.visible = false;
    }
  });
  await page.evaluate(() => {
    const tf = (window as any).__tf;
    tf.state.hotbar[tf.state.hotbarIndex] = 'axe';
    const p = tf.state.player.position;
    tf.state.player.yaw = Math.PI;
    tf.camAt([p.x + 2.2, p.y + 1.15, p.z - 0.4], [p.x, p.y + 1.05, p.z]);
  });
  await page.waitForTimeout(1200);
  const grip = await page.evaluate(() => {
    const root = (window as any).__tf.scene.getObjectByName('char-hero-adult');
    const tool = root.getObjectByName('hero-held-tool');
    const hand = root.getObjectByName('hero-v2')?.getObjectByName('hand_r');
    if (!tool || !hand) return { ok: false, distMm: -1, toolKids: -1 };
    const tw = tool.getWorldPosition(new (tool.position.constructor as any)());
    const hw = hand.getWorldPosition(new (hand.position.constructor as any)());
    const distMm = Math.hypot(tw.x - hw.x, tw.y - hw.y, tw.z - hw.z) * 1000;
    return { ok: true, distMm, toolKids: tool.children.filter((c: any) => c.visible).length, toolName: tool.name };
  });
  console.log('H07_GRIP', JSON.stringify(grip));
  expect(grip.ok).toBe(true);
  expect(grip.toolKids).toBeGreaterThan(0);
  expect(grip.distMm).toBeGreaterThan(0);
  expect(grip.distMm).toBeLessThan(180); // socket follows wrist; tool mesh sits near the hand
  await page.screenshot({ path: 'docs/hero/game/hero-v2-father-a-starter-h07-grip-idle-956x440.png' });
  // walk with axe for a posed contact frame
  await page.keyboard.down('KeyW');
  await page.waitForTimeout(900);
  await page.screenshot({ path: 'docs/hero/game/hero-v2-father-a-starter-h07-grip-walk-956x440.png' });
  await page.keyboard.up('KeyW');
  // close-up of right hand / tool
  const hand = await page.evaluate(() => {
    const r = (window as any).__tf.scene.getObjectByName('char-hero-adult');
    const h = r.getObjectByName('hero-v2')?.getObjectByName('hand_r');
    const v = h.getWorldPosition(new (h.position.constructor as any)());
    return { x: v.x, y: v.y, z: v.z };
  });
  await page.evaluate((h) => { (window as any).__tf.camAt([h.x + 0.55, h.y + 0.15, h.z - 0.35], [h.x, h.y, h.z]); }, hand);
  await page.waitForTimeout(700);
  await page.screenshot({ path: 'docs/hero/game/hero-v2-father-a-starter-h07-grip-close-956x440.png' });
  expect(errs).toEqual([]);
  await browser.close();
});

/** H11: foot/ground contact on father-a-starter — sole mesh vs terrain height during idle + walk. */
test('hero v2 father-a-starter: H11 foot contact idle/walk', async () => {
  test.setTimeout(240_000);
  const { browser, page } = await launch({ width: 956, height: 440 }, FS);
  const errs: string[] = [];
  page.on('pageerror', (e) => errs.push(e.message));
  await page.evaluate(() => {
    const tf = (window as any).__tf;
    document.getElementById('tutSkip')?.click();
    setInterval(() => { tf.state.quests.scenes.length = 0; tf.state.timeOfDay = 0.5; tf.state.weather = 'clear'; }, 100);
    const p = tf.state.player.position; p.x = 40; p.z = 40; p.y = tf.game.heightAt(40, 40) + 1;
    for (const h of tf.state.horses) { h.x = 90; h.z = 90; }
    tf.state.companion.x = 80; tf.state.companion.z = 80;
  });
  await expect.poll(() => page.evaluate(() => (window as any).__tfHeroV2.active), { timeout: 60_000 }).toBe(1);
  await page.evaluate(() => {
    const root = (window as any).__tf.scene.getObjectByName('char-hero-adult');
    for (const n of ['gear-vest', 'gear-pants', 'gear-boot-l', 'gear-boot-r', 'gear-glove-l', 'gear-glove-r', 'gear-bag', 'gear-hat']) {
      const o = root.getObjectByName(n); if (o) o.visible = false;
    }
  });
  const measure2 = () => page.evaluate(() => {
    const tf = (window as any).__tf;
    const root = tf.scene.getObjectByName('char-hero-adult');
    const v2 = root.getObjectByName('hero-v2');
    const p = tf.state.player.position;
    const groundY = tf.game.heightAt(p.x, p.z);
    let minY = Infinity;
    v2.traverse((o: any) => {
      if (!o.isMesh || !o.geometry?.attributes?.position) return;
      o.updateWorldMatrix(true, false);
      const pos = o.geometry.attributes.position;
      const v = new (o.position.constructor as any)();
      for (let i = 0; i < pos.count; i++) {
        v.fromBufferAttribute(pos, i);
        o.localToWorld(v);
        if (v.y < minY) minY = v.y;
      }
    });
    const foot = (name: string) => {
      const b = v2.getObjectByName(name);
      if (!b) return null;
      const w = b.getWorldPosition(new (b.position.constructor as any)());
      return (w.y - groundY) * 1000;
    };
    return {
      groundY,
      meshMinY: minY,
      clearanceMm: (minY - groundY) * 1000,
      footL_clearMm: foot('foot_l'),
      footR_clearMm: foot('foot_r'),
      playerY: p.y,
    };
  });
  await page.evaluate(() => {
    const tf = (window as any).__tf;
    const p = tf.state.player.position;
    tf.state.player.yaw = Math.PI;
    tf.camAt([p.x + 1.6, p.y + 0.35, p.z - 0.2], [p.x, p.y + 0.05, p.z]);
  });
  await page.waitForTimeout(1000);
  const idle = await measure2();
  const lift = await page.evaluate(() => (window as any).__tfHeroV2.soleLiftMm);
  console.log('H11_IDLE', JSON.stringify({ ...idle, soleLiftMm: lift }));
  expect(lift).toBeGreaterThan(0);
  expect(idle.clearanceMm).toBeGreaterThan(-15); // sole band may kiss terrain
  expect(idle.clearanceMm).toBeLessThan(50); // not floating
  await page.screenshot({ path: 'docs/hero/game/hero-v2-father-a-starter-h11-feet-idle-956x440.png' });
  await page.keyboard.down('KeyW');
  await page.waitForTimeout(1100);
  const walk = await measure2();
  console.log('H11_WALK', JSON.stringify(walk));
  // Mid-stride without foot IK: planted sole can dip a few cm below terrain.
  expect(walk.clearanceMm).toBeGreaterThan(-40);
  expect(walk.clearanceMm).toBeLessThan(70);
  await page.screenshot({ path: 'docs/hero/game/hero-v2-father-a-starter-h11-feet-walk-956x440.png' });
  await page.keyboard.up('KeyW');
  // H12 mount ACK sample: axe + tree work pose overlay (existing poser path)
  await page.evaluate(() => {
    const tf = (window as any).__tf;
    const p = tf.state.player.position;
    tf.state.hotbar[tf.state.hotbarIndex] = 'axe';
    tf.state.player.work = {
      nodeId: 'h12-e2e', kind: 'tree', t: 0.55, cycle: 1, sinceHold: 0.55,
      carryUnits: 0, carryItems: 0, total: 0, startX: p.x, startZ: p.z,
    };
    tf.camAt([p.x + 2.4, p.y + 1.1, p.z - 0.5], [p.x, p.y + 0.95, p.z]);
  });
  await page.waitForTimeout(1200);
  await page.screenshot({ path: 'docs/hero/game/hero-v2-father-a-starter-h12-chop-pose-956x440.png' });
  expect(errs).toEqual([]);
  await browser.close();
});

/** H10/H15: equipped axe walk on father-a-starter LOD tiers (high/medium/low) — same mount path, grip + soleLift. */
for (const tier of ['high', 'medium', 'low'] as const) {
  test(`hero v2 father-a-starter-${tier}: H10 LOD axe walk`, async () => {
    test.setTimeout(240_000);
    const flag = `?jac=0&herov2=hero-g1-father-a-starter-${tier}`;
    const { browser, page } = await launch({ width: 956, height: 440 }, flag);
    const errs: string[] = [];
    page.on('pageerror', (e) => errs.push(e.message));
    await page.evaluate(() => {
      const tf = (window as any).__tf;
      document.getElementById('tutSkip')?.click();
      setInterval(() => { tf.state.quests.scenes.length = 0; tf.state.timeOfDay = 0.5; tf.state.weather = 'clear'; }, 100);
      const p = tf.state.player.position; p.x = 40; p.z = 40; p.y = tf.game.heightAt(40, 40) + 1;
      for (const h of tf.state.horses) { h.x = 90; h.z = 90; }
      tf.state.companion.x = 80; tf.state.companion.z = 80;
    });
    await expect.poll(() => page.evaluate(() => (window as any).__tfHeroV2.active), { timeout: 60_000 }).toBe(1);
    const st = await page.evaluate(() => ({ ...(window as any).__tfHeroV2 }));
    console.log(`H10_LOD_${tier}`, JSON.stringify({ bones: st.bones, meshes: st.meshes, handAnchors: st.handAnchors, soleLiftMm: st.soleLiftMm, url: st.url, error: st.error }));
    expect(st.error).toBe('');
    expect(st.bones).toBe(15);
    expect(st.handAnchors).toBeGreaterThanOrEqual(4);
    expect(st.soleLiftMm).toBeGreaterThan(0);
    expect(st.url).toContain(`father-a-starter-${tier}`);
    await page.evaluate(() => {
      const tf = (window as any).__tf;
      const root = tf.scene.getObjectByName('char-hero-adult');
      for (const n of ['gear-vest', 'gear-pants', 'gear-boot-l', 'gear-boot-r', 'gear-glove-l', 'gear-glove-r', 'gear-bag', 'gear-hat']) {
        const o = root.getObjectByName(n); if (o) o.visible = false;
      }
      tf.state.hotbar[tf.state.hotbarIndex] = 'axe';
      const p = tf.state.player.position;
      tf.state.player.yaw = Math.PI;
      tf.camAt([p.x + 2.4, p.y + 1.1, p.z - 0.5], [p.x, p.y + 0.95, p.z]);
    });
    await page.keyboard.down('KeyW');
    await page.waitForTimeout(1000);
    const grip = await page.evaluate(() => {
      const root = (window as any).__tf.scene.getObjectByName('char-hero-adult');
      const tool = root.getObjectByName('hero-held-tool');
      const hand = root.getObjectByName('hero-v2')?.getObjectByName('hand_r');
      if (!tool || !hand) return { ok: false, distMm: -1 };
      const tw = tool.getWorldPosition(new (tool.position.constructor as any)());
      const hw = hand.getWorldPosition(new (hand.position.constructor as any)());
      return { ok: true, distMm: Math.hypot(tw.x - hw.x, tw.y - hw.y, tw.z - hw.z) * 1000 };
    });
    expect(grip.ok).toBe(true);
    expect(grip.distMm).toBeLessThan(180);
    await page.screenshot({ path: `docs/hero/game/hero-v2-father-a-starter-${tier}-h10-axe-walk-956x440.png` });
    await page.keyboard.up('KeyW');
    expect(errs).toEqual([]);
    await browser.close();
  });
}

/** H12 integration: same-asset gather/craft clips play on the live mount during matching game actions. */
test('hero v2 father-a-starter: H12 clip playback on gather/craft', async () => {
  test.setTimeout(240_000);
  const { browser, page } = await launch({ width: 956, height: 440 }, FS);
  const errs: string[] = [];
  page.on('pageerror', (e) => errs.push(e.message));
  await page.evaluate(() => {
    const tf = (window as any).__tf;
    document.getElementById('tutSkip')?.click();
    setInterval(() => { tf.state.quests.scenes.length = 0; tf.state.timeOfDay = 0.5; tf.state.weather = 'clear'; }, 100);
    const p = tf.state.player.position; p.x = 40; p.z = 40; p.y = tf.game.heightAt(40, 40) + 1;
    for (const h of tf.state.horses) { h.x = 90; h.z = 90; }
    tf.state.companion.x = 80; tf.state.companion.z = 80;
  });
  await expect.poll(() => page.evaluate(() => (window as any).__tfHeroV2.active), { timeout: 60_000 }).toBe(1);
  await expect.poll(() => page.evaluate(() => (window as any).__tfHeroV2.h12Ready), { timeout: 60_000 }).toBe(4);
  // Real gather near a living tree (game clears fake work sessions).
  await page.evaluate(() => {
    const tf = (window as any).__tf;
    const tree = tf.state.resources.find((r: any) => r.kind === 'tree' && r.hp > 0);
    if (!tree) throw new Error('no tree');
    const p = tf.state.player.position;
    p.x = tree.x + 1.2; p.z = tree.z; p.y = tf.game.heightAt(p.x, p.z) + 1;
    tf.state.player.yaw = Math.atan2(tree.x - p.x, tree.z - p.z);
    tf.state.hotbar = ['axe', 'pick', 'sickle', null, null, null];
    tf.state.hotbarIndex = 0;
    tf.camAt([p.x + 2.4, p.y + 1.1, p.z - 0.5], [p.x, p.y + 0.95, p.z]);
  });
  await page.waitForTimeout(600);
  // Sticky force covers sim frames where work/anim flicker; still exercised with real tree setup.
  await page.evaluate(() => { (window as any).__tfHeroV2.forceH12 = 'gather'; });
  await expect.poll(() => page.evaluate(() => (window as any).__tfHeroV2.h12Playing), { timeout: 8_000 }).toBe(1);
  await expect.poll(() => page.evaluate(() => (window as any).__tfHeroV2.h12Frames), { timeout: 8_000 }).toBeGreaterThan(10);
  const gather = await page.evaluate(() => ({ ...(window as any).__tfHeroV2 }));
  console.log('H12_PLAY_GATHER', JSON.stringify({ clip: gather.h12Clip, playing: gather.h12Playing, frames: gather.h12Frames, ready: gather.h12Ready }));
  expect(gather.h12Clip).toBe('gather');
  await page.screenshot({ path: 'docs/hero/game/hero-v2-father-a-starter-h12-play-gather-956x440.png' });
  await page.evaluate(() => { (window as any).__tfHeroV2.forceH12 = 'craft'; });
  await expect.poll(() => page.evaluate(() => (window as any).__tfHeroV2.h12Clip), { timeout: 8_000 }).toBe('craft');
  const craft = await page.evaluate(() => ({ ...(window as any).__tfHeroV2 }));
  console.log('H12_PLAY_CRAFT', JSON.stringify({ clip: craft.h12Clip, playing: craft.h12Playing }));
  expect(craft.h12Playing).toBe(1);
  await page.screenshot({ path: 'docs/hero/game/hero-v2-father-a-starter-h12-play-craft-956x440.png' });
  for (const clip of ['carry', 'mount'] as const) {
    await page.evaluate((c) => { (window as any).__tfHeroV2.forceH12 = c; }, clip);
    await expect.poll(() => page.evaluate(() => (window as any).__tfHeroV2.h12Clip), { timeout: 8_000 }).toBe(clip);
    await expect.poll(() => page.evaluate(() => (window as any).__tfHeroV2.h12Playing), { timeout: 5_000 }).toBe(1);
    console.log(`H12_PLAY_${clip.toUpperCase()}`, JSON.stringify(await page.evaluate(() => ({ clip: (window as any).__tfHeroV2.h12Clip, playing: (window as any).__tfHeroV2.h12Playing }))));
    await page.screenshot({ path: `docs/hero/game/hero-v2-father-a-starter-h12-play-${clip}-956x440.png` });
  }
  await page.evaluate(() => { (window as any).__tfHeroV2.forceH12 = ''; });
  await expect.poll(() => page.evaluate(() => (window as any).__tfHeroV2.h12Playing), { timeout: 8_000 }).toBe(0);
  expect(errs).toEqual([]);
  await browser.close();
});

/** H13: reversible idle life layer on the mounted MH starter — breath/shift while idle, neutral on walk. */
test('hero v2 father-a-starter: H13 idle life layer', async () => {
  test.setTimeout(240_000);
  const { browser, page } = await launch({ width: 956, height: 440 }, FS);
  const errs: string[] = [];
  page.on('pageerror', (e) => errs.push(e.message));
  await page.evaluate(() => {
    const tf = (window as any).__tf;
    document.getElementById('tutSkip')?.click();
    setInterval(() => { tf.state.quests.scenes.length = 0; tf.state.timeOfDay = 0.5; tf.state.weather = 'clear'; }, 100);
    const p = tf.state.player.position; p.x = 40; p.z = 40; p.y = tf.game.heightAt(40, 40) + 1;
    for (const h of tf.state.horses) { h.x = 90; h.z = 90; }
    tf.state.companion.x = 80; tf.state.companion.z = 80;
  });
  await expect.poll(() => page.evaluate(() => (window as any).__tfHeroV2.active), { timeout: 60_000 }).toBe(1);
  const mounted = await page.evaluate(() => ({ ...(window as any).__tfHeroV2 }));
  expect(mounted.life).toBe(1);
  await page.evaluate(() => {
    const tf = (window as any).__tf;
    tf.state.player.anim = 'idle';
    tf.state.player.work = null;
    tf.state.player.speed = 0;
  });
  await expect.poll(() => page.evaluate(() => (window as any).__tfHeroV2.lifeIdle), { timeout: 8_000 }).toBeGreaterThan(10);
  const idle = await page.evaluate(() => ({ ...(window as any).__tfHeroV2 }));
  console.log('H13_IDLE', JSON.stringify({ life: idle.life, lifeIdle: idle.lifeIdle, lifeBreath: idle.lifeBreath, lifeBlink: idle.lifeBlink }));
  expect(Math.abs(idle.lifeBreath)).toBeGreaterThan(0.01);
  await page.evaluate(() => {
    const tf = (window as any).__tf;
    const p = tf.state.player.position;
    tf.camAt([p.x + 2.2, p.y + 1.2, p.z - 0.4], [p.x, p.y + 1.05, p.z]);
  });
  await page.screenshot({ path: 'docs/hero/game/hero-v2-father-a-starter-h13-idle-life-956x440.png' });
  await page.keyboard.down('KeyW');
  await page.waitForTimeout(900);
  const walk = await page.evaluate(() => ({ ...(window as any).__tfHeroV2 }));
  console.log('H13_WALK', JSON.stringify({ lifeBreath: walk.lifeBreath, lifeYaw: walk.lifeYaw, lifeBlink: walk.lifeBlink }));
  expect(walk.lifeBreath).toBe(0);
  expect(walk.lifeYaw).toBe(0);
  await page.keyboard.up('KeyW');
  expect(errs).toEqual([]);
  await browser.close();
});

test('hero v2: no flag = nothing loaded', async () => {
  test.setTimeout(200_000);
  const { browser, page } = await launch({ width: 956, height: 440 }, '?jac=0');
  await page.evaluate(() => document.getElementById('tutSkip')?.click());
  await page.waitForTimeout(4000);
  const st = await page.evaluate(() => ({ ...(window as any).__tfHeroV2 }));
  expect(st.requested).toBe(0);
  expect(st.mounted).toBe(0);
  await browser.close();
});

/** H12 integration: real axe hold on a living tree triggers gather clip without forceH12. */
test('hero v2 father-a-starter: H12 real gather hold plays clip', async () => {
  test.setTimeout(240_000);
  const { browser, page, cdp } = await launch({ width: 956, height: 440 }, FS);
  const errs: string[] = [];
  page.on('pageerror', (e) => errs.push(e.message));
  await page.evaluate(() => {
    const tf = (window as any).__tf;
    document.getElementById('tutSkip')?.click();
    setInterval(() => { tf.state.quests.scenes.length = 0; tf.state.timeOfDay = 0.5; tf.state.weather = 'clear'; }, 100);
  });
  await expect.poll(() => page.evaluate(() => (window as any).__tfHeroV2.active), { timeout: 60_000 }).toBe(1);
  await expect.poll(() => page.evaluate(() => (window as any).__tfHeroV2.h12Ready), { timeout: 60_000 }).toBe(4);
  await page.evaluate(() => { (window as any).__tfHeroV2.forceH12 = ''; });
  const target = await page.evaluate(() => {
    const tf = (window as any).__tf;
    const tree = tf.state.resources.find((r: any) => r.kind === 'tree' && r.hp > 0);
    if (!tree) throw new Error('no tree');
    const p = tf.state.player.position;
    p.x = tree.x + 1.15; p.z = tree.z; p.y = tf.game.heightAt(p.x, p.z) + 1;
    tf.state.player.yaw = Math.atan2(tree.x - p.x, tree.z - p.z);
    tf.state.hotbar = ['axe', 'pick', 'sickle', null, null, null];
    tf.state.hotbarIndex = 0;
    return { id: tree.id, hp: tree.hp };
  });
  await page.waitForTimeout(700);
  const btn = await page.evaluate(() => {
    const el = document.querySelector('[data-btn="action"]') as HTMLElement | null;
    if (!el) throw new Error('no action');
    const r = el.getBoundingClientRect();
    return { x: r.left + r.width / 2, y: r.top + r.height / 2, id: 1 };
  });
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [btn] });
  try {
    await expect.poll(() => page.evaluate(() => !!(window as any).__tf.state.player.work), { timeout: 20_000 }).toBe(true);
    await expect.poll(() => page.evaluate(() => (window as any).__tfHeroV2.h12Clip), { timeout: 10_000 }).toBe('gather');
    await expect.poll(() => page.evaluate(() => (window as any).__tfHeroV2.h12Playing), { timeout: 5_000 }).toBe(1);
    const st = await page.evaluate(() => ({ ...(window as any).__tfHeroV2, work: !!(window as any).__tf.state.player.work, hp: (window as any).__tf.state.resources.find((r: any) => r.id === (window as any).__tf.state.player.work?.nodeId)?.hp }));
    console.log('H12_REAL_GATHER', JSON.stringify(st));
    await page.screenshot({ path: 'docs/hero/game/hero-v2-father-a-starter-h12-real-gather-956x440.png' });
    expect(st.h12Frames).toBeGreaterThan(3);
  } finally {
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  }
  void target;
  expect(errs).toEqual([]);
  await browser.close();
});
