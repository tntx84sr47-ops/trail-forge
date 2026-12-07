/* eslint-disable @typescript-eslint/no-explicit-any */
import { test, expect } from '@playwright/test';
import { launch } from './helpers/touch';

/**
 * WORLD T-33 T33d in the real game (world v2): region props from the packs stand round the villages and beside the
 * finds: sawhorses, log stacks and resin pots by the forest village; haystacks, fences and troughs by the meadow
 * village. One mesh per cluster, only the near ones drawn (only clusters within 160 m). 956x440 emulated touch (SwiftShader).
 * Shots: docs/shots/world-t33d-forest-props-956x440.png, docs/shots/world-t33d-meadow-props-956x440.png.
 */
test('region props: forest and meadow villages', async () => {
  test.setTimeout(240_000);
  const { browser, page } = await launch({ width: 956, height: 440 }, '?world=2');
  await expect.poll(() => page.evaluate(() => (window as any).__tfRegionProps?.props ?? 0), { timeout: 60_000 }).toBeGreaterThan(50);
  const st = await page.evaluate(() => {
    const s = (window as any).__tfRegionProps;
    return { props: s.props, meshes: s.meshes, byKind: s.byKind };
  });
  console.log('T33d props', JSON.stringify(st));
  // the opening cutscene (letterbox + Skip) takes the camera: skip it before any view
  await page.waitForTimeout(3000);
  for (let k = 0; k < 8; k++) {
    const skip = page.getByRole('button', { name: /^(Skip|Пропустить)$/ });
    if (await skip.count()) await skip.first().click().catch(() => {});
    await page.waitForTimeout(500);
  }
  const view = async (kind: string, shot: string) => {
    const info = await page.evaluate((kind) => {
      const tf = (window as any).__tf;
      document.getElementById('tutSkip')?.click();
      if (tf.state.quests?.scenes) tf.state.quests.scenes.length = 0;
      if (tf.state.story) tf.state.story.card = null;
      tf.state.dialog = null;
      const spot = (window as any).__tfRegionProps.spots.find((q: any) => q.kind === kind);
      const p = tf.state.player.position;
      tf.state.player.mounted = false;
      for (const h of tf.state.horses) h.mounted = false;
      // 5 m south-west of the prop, looking past it on the right
      p.x = spot.x - 3;
      p.z = spot.z - 4;
      p.y = tf.heightAt(p.x, p.z) + 1;
      const yaw = Math.atan2(spot.x - p.x, spot.z - p.z) - 0.35;
      tf.state.player.yaw = yaw;
      tf.command({ type: 'look', yaw, pitch: -0.3 });
      const adam = tf.state.companion;
      if (adam) { adam.x = p.x + 60; adam.z = p.z + 60; }
      for (let k = 0; k < 6; k++) tf.tick(0.1);
      return spot;
    }, kind);
    for (let k = 0; k < 12; k++) {
      const skip = page.getByRole('button', { name: /^(Skip|Пропустить)$/ });
      if (!(await skip.count())) break;
      await skip.first().click().catch(() => {});
      await page.waitForTimeout(500);
    }
    await page.waitForTimeout(1000);
    const scene = await page.evaluate(() => ({ ...(window as any).__tf.sceneInfo(), propMeshes: (window as any).__tfRegionProps.visible }));
    console.log('T33d view', shot, JSON.stringify(info), 'draws', scene.drawCalls, 'tris', scene.triangles, 'prop meshes drawn', scene.propMeshes);
    expect(scene.propMeshes).toBeGreaterThan(0);
    expect(scene.propMeshes).toBeLessThanOrEqual(8);
    await page.screenshot({ path: `docs/shots/world-t33d-${shot}-956x440.png` });
  };
  await view('sawhorse', 'forest-props');
  await view('haystack', 'meadow-props');
  await browser.close();
});
