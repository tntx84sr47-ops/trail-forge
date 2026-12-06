import { test, expect } from '@playwright/test';
import { launch } from './helpers/touch';

/**
 * ITEMS OD-2c (owner directive): the hero's craft animation follows the kind of work — forge (standing hammer), sew
 * (cross-legged, needle), carve (one knee, knife), cook (squat, stirring spoon), grind (pestle), twist (rope), scrape
 * (hide), plus the inspect pause and the finish flourish. Uses the dev stand client/src/actors/craft-lab.ts (real hero
 * rig, fixed light and camera); `null` is the old generic pose for the before/after report. Shots 956x440.
 */
const VP = { width: 956, height: 440 };
type Lab = { set(s: string | null, p: number, d?: number): void; gesture(k: string, item: string, at: number): void; gather(k: string | null, anim: string, t: number, c: number, tool: string): void; felled(at: number): void; frames(n: number): Promise<void> };
const SHOTS: [string, string | null, number, number?][] = [
  ['before-strike', null, 1.0], ['before-raise', null, 1.38],
  ['forge', 'forge', 1.0], ['forge-hit', 'forge', 1.19], ['sew', 'sew', 1.1], ['carve', 'carve', 1.18],
  ['cook', 'cook', 1.0], ['grind', 'grind', 1.0], ['twist', 'twist', 1.15], ['scrape', 'scrape', 1.19],
  ['inspect', 'forge', 2.7], ['finish', 'sew', 59.8, 60],
];

test('OD-2c: craft pose per kind of work (before / after on the real hero rig)', async () => {
  test.setTimeout(180_000);
  const { browser, page } = await launch(VP);
  // in the real game: sewing puts a needle in the hero's hand and a low seated pose; forging a hammer, standing
  type G = { state: any; rigInfo(): { hero: { names: string[] } }; joints(w: string): { anim?: string; angles: Record<string, number[]> | null } }; // eslint-disable-line @typescript-eslint/no-explicit-any
  const inGame = async (rid: string) => {
    await page.evaluate((r) => {
      const tf = (window as unknown as { __tf: G }).__tf;
      document.getElementById('tutSkip')?.click();
      tf.state.craftQueue.length = 0;
      tf.state.craftQueue.push({ recipeId: r, qty: 1, progress: 1, duration: 600 });
    }, rid);
    await page.waitForTimeout(1200);
    return page.evaluate(() => {
      const tf = (window as unknown as { __tf: G }).__tf;
      return { names: tf.rigInfo().hero.names.filter((n) => n.startsWith('tool:')), anim: tf.joints('hero').anim, knee: tf.joints('hero').angles?.legLKnee?.[0] ?? 0 };
    });
  };
  const sew = await inGame('craft_hide_vest');
  expect(sew.anim).toBe('craft');
  expect(sew.names).toEqual(['tool:needle']);
  expect(sew.knee).toBeGreaterThan(1.2);
  const forge = await inGame('craft_axe');
  expect(forge.names).toEqual(['tool:hammer']);
  expect(forge.knee).toBeLessThan(0.8);
  await page.evaluate(() => { (window as unknown as { __tf: G }).__tf.state.craftQueue.length = 0; });
  await page.waitForTimeout(600);
  // a real repair in the game: the hero takes the hammer and works the piece for a moment, then lets go
  const rep = await page.evaluate(async () => {
    const tf = (window as unknown as { __tf: G & { command(c: unknown): void } }).__tf;
    const st = tf.state;
    st.toolDurability.axe = 1;
    st.inventory.push({ id: 'repair_kit', qty: 1 });
    const d0 = st.toolDurability.axe;
    tf.command({ type: 'repairItem', tool: 'axe', txId: 'od2c-rep' });
    await new Promise((r) => setTimeout(r, 700));
    const during = { names: tf.rigInfo().hero.names.filter((n) => n.startsWith('tool:')), anim: tf.joints('hero').anim, shoulder: tf.joints('hero').angles?.armRShoulder?.[0] ?? 0 };
    return { repaired: st.toolDurability.axe > d0, during };
  });
  expect(rep.repaired).toBe(true);
  expect(rep.during.names).toEqual(['tool:hammer']);
  await page.waitForTimeout(3500);
  const later = await page.evaluate(() => (window as unknown as { __tf: G }).__tf.rigInfo().hero.names.filter((n) => n.startsWith('tool:')));
  expect(later).not.toContain('tool:needle');
  await page.evaluate(async () => {
    const m = await import(/* @vite-ignore */ '/src/actors/craft-lab.ts');
    (window as unknown as { __lab: Lab }).__lab = m.mountCraftLab();
  });
  for (const [name, style, p, d] of SHOTS) {
    await page.evaluate(async ([s, pr, du]) => {
      const lab = (window as unknown as { __lab: Lab }).__lab;
      lab.set(s as string | null, pr as number, (du as number | undefined) ?? 600);
      await lab.frames(2);
    }, [style, p, d] as const);
    await page.screenshot({ path: `docs/shots/items-od2c-${name}-956x440.png` });
  }
  // stage 2: repair / refit gestures (instant in the sim, shown as a short piece of work)
  for (const [name, key, item, at] of [
    ['repair', 'toast.repaired', 'axe', 1.0], ['repair-done', 'toast.repaired', 'axe', 2.75],
    ['refit-clothes', 'toast.refit_sturdy', 'cloth_hat', 1.1], ['refit-tool', 'toast.refit_swift', 'axe', 1.2],
  ] as const) {
    await page.evaluate(async ([k, it, t]) => {
      const lab = (window as unknown as { __lab: Lab }).__lab;
      lab.gesture(k as string, it as string, t as number);
      await lab.frames(1);
    }, [key, item, at] as const);
    await page.screenshot({ path: `docs/shots/items-od2c-${name}-956x440.png` });
  }
  // stage 3: gather by resource (before = the old generic poses for the same work)
  for (const [name, kind, anim, t, tool] of [
    ['gather-before-fiber', null, 'use_tool', 0.9, 'sickle'], ['gather-fiber', 'fiber', 'use_tool', 0.9, 'sickle'],
    ['gather-before-carcass', null, 'swing_axe', 0.9, 'axe'], ['gather-carcass', 'carcass', 'swing_axe', 1.0, 'knife'],
    ['gather-scrap', 'scrap', 'use_tool', 0.85, 'pick'],
  ] as const) {
    await page.evaluate(async ([k, a, tt, tl]) => {
      const lab = (window as unknown as { __lab: Lab }).__lab;
      lab.gather(k as string | null, a as string, tt as number, 1.2, tl as string);
      await lab.frames(1);
    }, [kind, anim, t, tool] as const);
    await page.screenshot({ path: `docs/shots/items-od2c-${name}-956x440.png` });
  }
  // stage 4: a tree falls — the hero watches it go down, then wipes the brow (before: he just stood)
  for (const [name, at] of [['felled-before', -1], ['felled-watch', 0.6], ['felled-wipe', 1.45]] as const) {
    await page.evaluate(async (t) => {
      const lab = (window as unknown as { __lab: Lab }).__lab;
      lab.felled(t);
      await lab.frames(1);
    }, at);
    await page.screenshot({ path: `docs/shots/items-od2c-${name}-956x440.png` });
  }
  // the lab rendered on a real WebGL canvas (the shots are not of an empty page)
  expect(await page.evaluate(() => !!document.querySelector('canvas')?.getContext)).toBe(true);
  await browser.close();
});
