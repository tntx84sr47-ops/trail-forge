import { test, expect } from '@playwright/test';
import { launch } from './helpers/touch';

test('H6: GLB crowns/rocks/houses, textured meadow, ≤150 draw calls, no shader errors', async () => {
  test.setTimeout(240_000);
  const { browser, page } = await launch();
  const errors: string[] = [];
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text());
  });
  await page.evaluate(() => {
    const tf = (window as any).__tf;
    tf.goVillage('meadow');
    tf.fastForward(6);
  });
  await page.waitForTimeout(6000);
  const info = await page.evaluate(() => {
    const tf = (window as any).__tf;
    const scene = tf.scene;
    let glbBuildings = 0;
    let rockMeshes = 0;
    let texturedRock = false;
    let flatCones = 0;
    let treeInstances = 0;
    scene.traverse((o: any) => {
      if (o.name === 'glb-building') glbBuildings++;
      if (o.name === 'glb-rocks') {
        rockMeshes++;
        if (o.material?.map && o.material?.normalMap) texturedRock = true;
      }
      if (o.isMesh && o.geometry?.type === 'ConeGeometry' && o.material?.type === 'MeshBasicMaterial' && o.material.color.g > o.material.color.r * 1.3) flatCones++;
      if (o.isInstancedMesh && o.parent?.name === 'trees' && o.material?.vertexColors) treeInstances += o.count;
    });
    const terrain = scene.getObjectByName('terrain');
    return {
      glbBuildings,
      rockMeshes,
      texturedRock,
      flatCones,
      treeInstances,
      grassMap: terrain?.material?.map?.image?.src ?? '',
      stats: tf.stats(),
    };
  });
  expect(info.glbBuildings).toBeGreaterThan(0);
  expect(info.rockMeshes).toBeGreaterThan(0);
  expect(info.texturedRock).toBe(true);
  expect(info.flatCones).toBe(0);
  expect(info.treeInstances).toBeGreaterThan(20);
  expect(info.grassMap).toContain('grass_meadow');
  expect(info.stats.drawCalls).toBeLessThanOrEqual(150);
  expect(errors.filter((e) => /shader|program|INVALID_OPERATION/i.test(e))).toEqual([]);
  await page.screenshot({ path: 'docs/shots/H6-village-land.png' });
  await page.evaluate(() => (window as any).__tf.goCamp());
  await page.waitForTimeout(2500);
  await page.screenshot({ path: 'docs/shots/H6-camp-land.png' });
  await browser.close();
});
