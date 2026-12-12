import { test, expect } from '@playwright/test';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { bootSettled, launch } from './helpers/touch';

/* eslint-disable @typescript-eslint/no-explicit-any */
// Independent check of the *actual* v2 bones/socket markers versus the
// legacy joints/socket origins that still drive the game and equipment.
// A rest-pose-correct GLB does not guarantee animated transform parity.
test('hero v2: animated joint and socket origins stay aligned with gameplay rig', async () => {
  test.setTimeout(360_000);
  const contract = JSON.parse(readFileSync('data/hero-v2/rig-contract.json', 'utf8'));
  expect(contract.contract).toBe('trail-frontier-hero-rig/1');
  const required = contract.bones.map((b: any) => b.name as string) as string[];
  const sockets = contract.sockets.map((s: any) => ({ name: s.name as string, bone: s.bone as string })) as { name: string; bone: string }[];
  expect(required).toHaveLength(12);
  expect(sockets).toHaveLength(10);
  const dir = 'test-results/hero-v2-h16-joint-parity';
  mkdirSync(dir, { recursive: true });
  const { browser, page } = await launch({ width: 956, height: 440 }, '?jac=0&heroart=0&herov2=hero-contract-dummy');
  const errors: string[] = [];
  const samples: { stage: string; receipt: any }[] = [];
  // Provisional strict regression tolerance for the contract dummy only.
  // H10 must approve any candidate-specific offset; never silently widen it.
  const toleranceM = .002;
  page.on('pageerror', e => errors.push(e.message));
  const sample = () => page.evaluate(({ required, sockets }) => {
    const tf = (window as any).__tf, stats = (window as any).__tfHeroV2;
    const root = tf.scene.getObjectByName('char-hero-adult');
    const v = root?.userData.heroV2;
    if (!root || !v?.model || v.state !== 'active') return { valid: false, reason: 'model not active', frame: stats.frames };
    root.updateWorldMatrix(true, true);
    const rows: { kind: string; name: string; distanceM: number; old: number[]; next: number[] }[] = [];
    const missing: string[] = [];
    const links = new Map<string, any>();
    for (const link of v.links) {
      if (links.has(link.bone.name)) missing.push('duplicate link:' + link.bone.name);
      links.set(link.bone.name, link);
    }
    const point = (kind: string, name: string, old: any, next: any) => {
      if (!old || !next) { missing.push(kind + ':' + name); return; }
      const a = old.getWorldPosition(old.position.clone()), b = next.getWorldPosition(next.position.clone());
      const d = a.distanceTo(b);
      if (!Number.isFinite(d)) { missing.push('nonfinite:' + kind + ':' + name); return; }
      rows.push({ kind, name, distanceM: d, old: a.toArray(), next: b.toArray() });
    };
    for (const name of required) {
      const l = links.get(name);
      // Guard against accidental name lookup of a duplicate socket in the
      // newly loaded model: use the actual linked legacy and v2 objects.
      if (!l?.bone.isBone || v.model.getObjectByName(name) !== l.bone || !l.joint) { missing.push('link:' + name); continue; }
      point('bone', name, l.joint, l.bone);
    }
    for (const s of sockets) {
      const l = links.get(s.bone);
      const old = l?.joint.children.filter((o: any) => o.name === s.name) ?? [];
      const next = l?.bone.children.filter((o: any) => o.name === s.name) ?? [];
      if (old.length !== 1 || next.length !== 1) { missing.push('socket-count:' + s.name + ':' + old.length + '/' + next.length); continue; }
      point('socket', s.name, old[0], next[0]);
    }
    const p = tf.state.player;
    return { valid: missing.length === 0 && rows.length === required.length + sockets.length,
      missing, rows, frame: stats.frames, active: stats.active, error: stats.error, rigId: tf.rigInfo().heroId,
      anim: p.anim, pose: tf.joints('hero').anim, position: { x: p.position.x, y: p.position.y, z: p.position.z },
      legacyTorsoY: links.get('H_torso')?.joint.position.y,
      newTorsoY: links.get('H_torso')?.bone.position.y };
  }, { required, sockets });
  let lastFrame = -1;
  const stage = async (name: string, animations: string[], count: number) => {
    for (let i = 0; i < count; i++) {
      // Distinct actual v2 drive frames; wall-clock polling alone is not proof.
      await expect.poll(async () => {
        const s: any = await sample();
        return s.frame > lastFrame && animations.includes(s.anim) && s.pose === s.anim;
      }, { timeout: 30_000 }).toBe(true);
      const receipt: any = await sample();
      expect(receipt.frame).toBeGreaterThan(lastFrame);
      lastFrame = receipt.frame;
      samples.push({ stage: name, receipt });
      expect(animations).toContain(receipt.anim);
      expect(receipt.pose).toBe(receipt.anim);
      // Keep collecting evidence when a structural or positional gate fails.
      expect.soft(receipt.valid, name + ' contract objects: ' + JSON.stringify(receipt.missing)).toBe(true);
      expect.soft(receipt.active).toBe(1);
      expect.soft(receipt.error).toBe('');
    }
    await page.screenshot({ path: dir + '/' + name + '.png', scale: 'css', timeout: 60_000 });
  };
  try {
    await page.evaluate(() => {
      const tf = (window as any).__tf;
      document.getElementById('tutSkip')?.click();
      tf.command({ type: 'openPanel', panel: null });
      const p = tf.state.player.position;
      p.x = 40; p.z = 40; p.y = tf.heightAt(40, 40) + 1;
      tf.state.player.yaw = Math.PI;
      for (const h of tf.state.horses) { h.x = 90; h.z = 90; }
      tf.state.hotbar[tf.state.hotbarIndex] = null;
      document.body.classList.add('tf-cutscene');
      (document.activeElement as HTMLElement | null)?.blur();
      setInterval(() => {
        const p = tf.state.player.position, c = tf.state.companion, j = tf.state.companions.jacqueline;
        c.carried = false; c.x = p.x + 16; c.z = p.z + 16; c.y = tf.heightAt(c.x, c.z);
        j.x = p.x - 16; j.z = p.z - 16; j.y = tf.heightAt(j.x, j.z);
        tf.state.quests.scenes.length = 0; tf.state.timeOfDay = .5; tf.state.weather = 'clear';
        const root = tf.scene.getObjectByName('char-hero-adult');
        if (root) {
          const at = root.localToWorld(root.position.clone().set(0, 1, 0));
          tf.camAt([at.x + 4.8, at.y + .1, at.z], at.toArray());
        }
      }, 50);
    });
    await bootSettled(page);
    await expect.poll(() => page.evaluate(() => (window as any).__tfHeroV2.active), { timeout: 60_000 }).toBe(1);
    await stage('idle', ['idle'], 16);
    await page.keyboard.down('KeyW');
    try {
      await stage('walk', ['walk'], 12);
      await page.keyboard.down('ShiftLeft');
      try { await stage('run', ['run', 'sprint'], 12); }
      finally { await page.keyboard.up('ShiftLeft'); }
    } finally { await page.keyboard.up('KeyW'); }
    await stage('stop', ['idle'], 12);
    const exceeded = samples.flatMap(({ stage, receipt }) => (receipt.rows ?? [])
      .filter((x: any) => x.distanceM > toleranceM)
      .map((x: any) => ({ stage, frame: receipt.frame, kind: x.kind, name: x.name, distanceM: x.distanceM })));
    expect(exceeded, 'animated origin mismatches (metres)').toEqual([]);
    expect(errors).toEqual([]);
  } finally {
    writeFileSync(dir + '/receipt.json', JSON.stringify({ contract: contract.contract, required, sockets, toleranceM, samples, errors,
      limitations: 'actual scene origin positions, not full orientation, deformed skin contact or pixel/occlusion acceptance; captures are illustrative, not exact frame synchronized; no native/device claim' }, null, 2));
    await browser.close();
  }
});
