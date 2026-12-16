/* eslint-disable @typescript-eslint/no-explicit-any */
import { test, expect } from '@playwright/test';
import path from 'node:path';
import { launch } from './helpers/touch';

const SHARED = '/@fs' + path.resolve('shared');

/**
 * NEST-ART (COMBAT): a Murk nest is a hollow of thorn-roots over a pulsing violet heart; it glows ember while it burns;
 * burnt = an ash ring where green sprouts come back. Webs are domed silk sheets that catch the dew at dawn, slime is a
 * glossy streak. Shots: docs/shots/nest-art-{before,nest,burning,healed,web-dawn}-956x440.png.
 */
async function setup(page: any) {
  await page.addStyleTag({ content: '#tf-region-card{display:none!important}' });
  await page.evaluate(() => {
    const tf = (window as any).__tf;
    document.getElementById('tutSkip')?.click();
    if (tf.state.story) tf.state.story.card = null;
    tf.state.weather = 'clear';
    const keep = new Set<Element>();
    for (const c of document.querySelectorAll('canvas')) { if ((c as HTMLCanvasElement).width < 400) continue; let e: Element | null = c; while (e) { keep.add(e); e = e.parentElement; } }
    for (const e of document.querySelectorAll('body *')) if (!keep.has(e)) (e as HTMLElement).style.visibility = 'hidden';
  });
}

async function look(page: any, b: number, tod: number, webs: boolean, wait = 2200) {
  return page.evaluate(async ([shared, b, tod, webs, wait]: [string, number, number, boolean, number]) => {
    const tf = (window as any).__tf;
    const st = tf.state;
    const nest = (await import(/* @vite-ignore */ shared + '/combat/spawn-provider.ts')).spawnProvider().nests(st)[0];
    (window as any).__naB = b;
    (window as any).__naTod = tod;
    (window as any).__naWebs = webs;
    if (!(window as any).__naTick) (window as any).__naTick = setInterval(() => {
      st.timeOfDay = (window as any).__naTod;
      st.combat ??= {};
      if ((window as any).__naB >= 0) st.combat.nests = { ...(st.combat.nests ?? {}), [nest.id]: { b: (window as any).__naB } };
      st.combat.webs = (window as any).__naWebs
        ? [{ x: nest.x + 5.5, z: nest.z - 1.5, kind: 'web', t: 9 }, { x: nest.x + 3.2, z: nest.z + 3.5, kind: 'slime', t: 9 }]
        : [];
    }, 30);
    const p = st.player.position;
    st.player.mounted = false;
    for (const h of st.horses) h.mounted = false;
    const near = b < 0; // the hero stands at the nest (lantern at night): the sim burns it for real
    if (near) st.combat.nests = { ...(st.combat.nests ?? {}), [nest.id]: { b: 0 } };
    p.x = nest.x + (near ? 1.6 : 14); p.z = nest.z + (near ? 0.4 : 9); p.y = tf.game.heightAt(p.x, p.z) + 0.1;
    const ex = nest.x + 6.5, ez = nest.z + 4.2;
    const lx = nest.x + (webs ? 2.5 : 0), lz = nest.z + (webs ? 0.5 : 0);
    tf.camAt([ex, tf.game.heightAt(ex, ez) + 2.8, ez], [lx, tf.game.heightAt(lx, lz) + 0.5, lz]);
    await new Promise((r) => setTimeout(r, wait));
    return { ...(window as any).__tfB1.nestArt };
  }, [SHARED, b, tod, webs, wait]);
}

test('Murk nests, webs and slime look real', async () => {
  test.setTimeout(360_000);
  {
    const { browser, page } = await launch({ width: 956, height: 440 }, '?world=2&nestart=0');
    await setup(page);
    const s = await look(page, 0, 0.45, true);
    console.log('NA before', JSON.stringify(s));
    expect(s.off).toBe(true);
    await page.screenshot({ path: 'docs/shots/nest-art-before-956x440.png' });
    await browser.close();
  }
  const { browser, page } = await launch({ width: 956, height: 440 }, '?world=2');
  await setup(page);
  const n = await look(page, 0, 0.45, false);
  console.log('NA nest', JSON.stringify(n));
  expect(n.off).toBe(false);
  expect(n.nests).toBeGreaterThanOrEqual(1);
  expect(n.burnt).toBe(0);
  await page.screenshot({ path: 'docs/shots/nest-art-nest-956x440.png' });
  const f = await look(page, -1, 0.9, false, 1500);
  console.log('NA burning', JSON.stringify(f));
  expect(f.burning).toBeGreaterThanOrEqual(1);
  expect(f.embers).toBeGreaterThan(0);
  await page.screenshot({ path: 'docs/shots/nest-art-burning-956x440.png' });
  const h = await look(page, 3, 0.45, false, 2500);
  console.log('NA burnt', JSON.stringify(h));
  expect(h.burnt).toBeGreaterThanOrEqual(1);
  expect(h.sprouts).toBeLessThan(10); // it burnt while we watched: the sprouts only start
  // the sprouts grow back over SPROUT_SEC: a nest that burnt while we watched starts bare; wait a bit and see them come
  await page.waitForTimeout(40_000);
  const h2 = await look(page, 3, 0.45, false, 200);
  console.log('NA healing', JSON.stringify(h2));
  expect(h2.sprouts).toBeGreaterThan(h.sprouts);
  await page.screenshot({ path: 'docs/shots/nest-art-healed-956x440.png' });
  const w = await look(page, 0, 0.27, true);
  console.log('NA webs', JSON.stringify(w));
  expect(w.webs).toBe(1);
  expect(w.slime).toBe(1);
  await page.screenshot({ path: 'docs/shots/nest-art-web-dawn-956x440.png' });
  await browser.close();
});
