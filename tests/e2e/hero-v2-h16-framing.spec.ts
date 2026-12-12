import { test, expect } from '@playwright/test';
import { mkdirSync, writeFileSync } from 'node:fs';
import { launch } from './helpers/touch';

/* eslint-disable @typescript-eslint/no-explicit-any */
// H16: keep the existing LEAD contract test; this is an independent capture gate.
// Projection of the actual posed skinned vertices proves framing, NOT occlusion,
// contact, visual quality or native GPU/device performance.
for (const asset of ['hero-contract-dummy', 'hero-g1-adult-male', 'hero-g1-father-a', 'hero-g1-father-a-starter'] as const) {
test(`hero v2 ${asset}: full posed model remains in the capture during idle, walk and sprint`, async () => {
  test.setTimeout(360_000);
  const dir = 'test-results/hero-v2-h16-framing/' + asset;
  mkdirSync(dir, { recursive: true });
  const { browser, page } = await launch({ width: 956, height: 440 }, '?jac=0&herov2=' + asset);
  const errors: string[] = [];
  const samples: unknown[] = [];
  page.on('pageerror', e => errors.push(e.message));
  try {
    await page.evaluate(() => {
      const tf = (window as any).__tf;
      document.getElementById('tutSkip')?.click();
      tf.command({ type: 'openPanel', panel: null });
      const p = tf.state.player.position;
      p.x = 40; p.z = 40; p.y = tf.game.heightAt(40, 40) + 1;
      tf.state.player.yaw = Math.PI;
      for (const h of tf.state.horses) { h.x = 90; h.z = 90; }
      tf.state.hotbar[tf.state.hotbarIndex] = null;
      document.body.classList.add('tf-cutscene');
      (document.activeElement as HTMLElement | null)?.blur();
      // Follow translation with a fixed WORLD-side view rather than a camera
      // anchored to the original position. No gameplay/pose modification.
      setInterval(() => {
        const p = tf.state.player.position;
        tf.state.quests.scenes.length = 0;
        tf.state.timeOfDay = .5;
        tf.state.weather = 'clear';
        const c = tf.state.companion, j = tf.state.companions.jacqueline;
        c.carried = false; c.x = p.x + 16; c.z = p.z + 16; c.y = tf.heightAt(c.x, c.z);
        j.x = p.x - 16; j.z = p.z - 16; j.y = tf.heightAt(j.x, j.z);
        const root = tf.scene.getObjectByName('char-hero-adult');
        if (!root) return;
        const at = root.localToWorld(root.position.clone().set(0, 1, 0));
        tf.camAt([at.x + 4.8, at.y + .1, at.z], at.toArray());
      }, 50);
    });
    await expect.poll(() => page.evaluate(() => (window as any).__tfHeroV2.active), { timeout: 60_000 }).toBe(1);
    const read = () => page.evaluate(() => {
      const tf = (window as any).__tf, stats = (window as any).__tfHeroV2;
      const root = tf.scene.getObjectByName('char-hero-adult');
      const model = root?.getObjectByName('hero-v2');
      const p = tf.state.player.position;
      const bounds = { left: Infinity, top: Infinity, right: -Infinity, bottom: -Infinity };
      let vertices = 0, meshes = 0, outsideDepth = 0, nonFinite = 0, hiddenMeshes = 0;
      if (model) {
        // SkinnedMesh.updateMatrixWorld refreshes attached bindMatrixInverse;
        // updateWorldMatrix alone does not invoke that override.
        root.updateWorldMatrix(true, false);
        root.updateMatrixWorld(true);
        model.traverse((m: any) => {
          if (!m.isSkinnedMesh) return;
          let visible = true;
          for (let n = m; n; n = n.parent) visible = visible && n.visible;
          if (!visible) { hiddenMeshes++; return; }
          meshes++;
          const v = m.position.clone();
          for (let i = 0; i < m.geometry.getAttribute('position').count; i++) {
            m.getVertexPosition(i, v);
            m.localToWorld(v);
            const q = tf.screenOf(v.x, v.y, v.z);
            vertices++;
            if (!Number.isFinite(q.left) || !Number.isFinite(q.top)) { nonFinite++; continue; }
            if (!q.inFront) outsideDepth++;
            bounds.left = Math.min(bounds.left, q.left);
            bounds.top = Math.min(bounds.top, q.top);
            bounds.right = Math.max(bounds.right, q.left);
            bounds.bottom = Math.max(bounds.bottom, q.top);
          }
        });
      }
      const width = innerWidth, height = innerHeight;
      // 12px margin and 100px height are framing requirements for this review,
      // not anatomy criteria or device budgets. Missing model fails closed.
      const good = !!model && meshes > 0 && vertices === stats.vertices && hiddenMeshes === 0 &&
        nonFinite === 0 && outsideDepth === 0 && bounds.left >= 12 && bounds.top >= 12 &&
        bounds.right <= width - 12 && bounds.bottom <= height - 12 &&
        bounds.bottom - bounds.top >= 100;
      return { good, bounds, width, height, vertices, meshes, hiddenMeshes, outsideDepth, nonFinite,
        position: { x: p.x, y: p.y, z: p.z }, yaw: tf.state.player.yaw, anim: tf.state.player.anim,
        pose: tf.joints('hero').anim, frames: stats.frames, active: stats.active, error: stats.error,
        asset: stats.url, skeleton: stats.skeleton, rigId: tf.rigInfo().heroId };
    });
    const expectedSkeleton = asset === 'hero-contract-dummy' ? 'contract-dummy' : 'makehuman-game-engine';
    const capture = async (label: string, expected: string[]) => {
      await expect.poll(async () => {
        const s = await read();
        return s.good && s.active === 1 && !s.error && s.skeleton === expectedSkeleton && s.asset.endsWith('/' + asset + '.glb') && expected.includes(s.anim) && s.pose === s.anim;
      }, { timeout: 40_000 }).toBe(true);
      const before = await read();
      await page.screenshot({ path: dir + '/' + label + '.png', scale: 'css', timeout: 60_000 });
      const after = await read();
      samples.push({ label, before, after });
      for (const s of [before, after]) {
        expect(s.good, label + ' full posed mesh inside viewport').toBe(true);
        expect(s.active).toBe(1);
        expect(s.skeleton).toBe(expectedSkeleton);
        expect(s.asset.endsWith('/' + asset + '.glb')).toBe(true);
        expect(s.error).toBe('');
        expect(s.width).toBe(956);
        expect(s.height).toBe(440);
        expect(expected).toContain(s.anim);
        expect(s.pose).toBe(s.anim);
      }
    };
    await capture('idle', ['idle']);
    const start = await read();
    await page.keyboard.down('KeyW');
    try {
      for (let i = 1; i <= 3; i++) await capture('walk' + i, ['walk']);
      const walked = await read();
      expect(Math.hypot(walked.position.x - start.position.x, walked.position.z - start.position.z)).toBeGreaterThan(.5);
      await page.keyboard.down('ShiftLeft');
      try {
        for (let i = 1; i <= 3; i++) await capture('run' + i, ['run', 'sprint']);
        const ran = await read();
        expect(Math.hypot(ran.position.x - walked.position.x, ran.position.z - walked.position.z)).toBeGreaterThan(.5);
      } finally { await page.keyboard.up('ShiftLeft'); }
    } finally { await page.keyboard.up('KeyW'); }
    await capture('stop', ['idle']);
    expect(errors).toEqual([]);
  } finally {
    writeFileSync(dir + '/receipt.json', JSON.stringify({
      asset, samples, errors,
      limitations: 'Before/after actual posed vertex projection brackets the screenshot, not atomic render-frame identity. No depth/occlusion mask, physical contact, artistic acceptance, Metal or device evidence.'
    }, null, 2));
    await browser.close();
  }
});
}
