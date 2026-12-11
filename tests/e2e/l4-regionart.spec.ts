import { test, expect } from '@playwright/test';
import { launch } from './helpers/touch';

/* eslint-disable @typescript-eslint/no-explicit-any */
/** L4: ChatGPT regional village buildings (?regionart=1), walls keep the real material. */
test('regional village art preview', async () => {
  test.setTimeout(280_000);
  const { browser, page } = await launch({ width: 956, height: 440 }, '?jac=0&world=2&regionart=1');
  const errs: string[] = [];
  page.on('pageerror', (e) => errs.push(e.message));
  await page.evaluate(() => { document.getElementById('tutSkip')?.click(); const tf = (window as any).__tf; setInterval(() => { tf.state.quests.scenes.length = 0; }, 100); });
  const list = await page.evaluate(() => {
    const tf = (window as any).__tf;
    return tf.state.builds.filter((b: any) => b.villageBuildingType && (!b.stage || b.stage === 'done')).map((b: any) => ({ id: b.uid, t: b.villageBuildingType, m: b.mat, x: b.x, z: b.z }));
  });
  console.log('native finished buildings', list.length, JSON.stringify(list.slice(0, 6)));
  expect(list.length).toBeGreaterThan(0);
  const types = [...new Set(list.map((b: any) => b.t))];
  console.log('types', types.join(','));
  let n = 0;
  for (const t of ['house'] as const) {
    const b = list.find((q: any) => q.t === t);
    if (!b) continue;
    await page.evaluate((b: any) => {
      const tf = (window as any).__tf; const p = tf.state.player.position;
      p.x = b.x + 9; p.z = b.z + 9; p.y = tf.game.heightAt(p.x, p.z) + 1;
      const y = tf.game.heightAt(b.x, b.z);
      tf.camAt([b.x + 7, y + 3.2, b.z + 8], [b.x, y + 1.6, b.z]);
    }, b);
    await page.waitForTimeout(8000);
    const art = await page.evaluate(() => { let c = 0; (window as any).__tf.scene?.traverse?.((o: any) => { if (o.name === 'village-regional-art') c++; }); return c; });
    console.log(t, b.m, 'art groups in scene', art);
    await page.screenshot({ path: `docs/shots/l4-regionart-${t}-956x440.png` });
    n++;
  }
  // the same house with a STONE wall: the art must follow the real material
  const h = list.find((q: any) => q.t === 'house')!;
  await page.evaluate((id: string) => { const tf = (window as any).__tf; const b = tf.state.builds.find((q: any) => q.uid === id); b.mat = 'stone'; }, h.id);
  await page.evaluate((b: any) => { const tf = (window as any).__tf; const p = tf.state.player.position; p.x = b.x + 9; p.z = b.z + 9; p.y = tf.game.heightAt(p.x, p.z) + 1; const y = tf.game.heightAt(b.x, b.z); tf.camAt([b.x + 7, y + 3.2, b.z + 8], [b.x, y + 1.6, b.z]); }, h);
  await page.waitForTimeout(8000);
  await page.screenshot({ path: 'docs/shots/l4-regionart-house-stone-956x440.png' });
  expect(n).toBeGreaterThan(0);
  expect(errs).toEqual([]);
  await browser.close();
});
