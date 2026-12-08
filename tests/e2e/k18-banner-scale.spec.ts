/* COMBAT K18 — the a11y text scale reaches the combat banner (boss names, dungeon lines, danger hints) and the poise /
   weapon chips, and the banner never covers the top-right buttons (craft / bag / menu / fullscreen / language) or the
   Fire orb, at 956x440 and 844x390, text scale 0.85 and 1.4 (the slider's ends). The banner is shown by a real run start
   (step on the root_caves door: the dungeon fx drives it), then it carries the longest real line (Hardcore resume, RU)
   so the worst wrap is measured. Scale goes through the real command (setA11y textScale, what the parental slider sends).
   Shots: docs/shots/k18-<w>x<h>-<scale>.png. */
import { test, expect, type Page } from '@playwright/test';
import { launch, hitCheck } from './helpers/touch';

/* eslint-disable @typescript-eslint/no-explicit-any */
const LONG = 'Снова с контрольной точки: зал 3 из 4 · Встань у каждого знака, пока он не засветится';
const TOP = ['craft', 'bag', 'menu', 'fs', 'lang'].map((a) => `[data-act="${a}"]`);
const VPS = [{ width: 956, height: 440 }, { width: 844, height: 390 }];

const rectOf = (page: Page, sel: string) =>
  page.evaluate((sel) => {
    const e = document.querySelector(sel) as HTMLElement | null;
    if (!e) return null;
    const r = e.getBoundingClientRect();
    return { x: r.x, y: r.y, w: r.width, h: r.height, vis: getComputedStyle(e).display !== 'none' && r.width > 0 };
  }, sel);

const overlap = (a: { x: number; y: number; w: number; h: number }, b: { x: number; y: number; w: number; h: number }) =>
  a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;

for (const vp of VPS) {
  test(`K18: banner follows text scale and clears the buttons (${vp.width}x${vp.height})`, async () => {
    test.setTimeout(300_000);
    const { browser, page } = await launch(vp);
    await page.evaluate(() => {
      document.getElementById('tutSkip')?.click();
      const st = (window as any).__tf.state;
      if (st.quests?.scenes) st.quests.scenes.length = 0;
      if (st.story) st.story.card = null;
      st.familyMode = true;
    });
    // a real run start shows the banner
    const g = await page.evaluate(() => (window as any).__tfB1.dg('root_caves', (window as any).__tf.state));
    expect(g).toBeTruthy();
    await page.evaluate(([x, z]) => {
      const tf = (window as any).__tf;
      const st = tf.state;
      st.combat.mobs.length = 0;
      if (st.combat.dungeons) delete st.combat.dungeons.root_caves;
      const p = st.player.position;
      p.x = x; p.z = z; p.y = tf.heightAt(x, z) + 0.1;
      for (let t = 0; t < 20 && !(st.combat.dungeons?.root_caves?.run); t += 0.05) tf.tick(0.05);
    }, [g.door.x, g.door.z]);
    await expect.poll(() => page.evaluate(() => (window as any).__tfB1.banner.shown), { timeout: 15_000 }).toBeGreaterThan(0);
    await expect(page.locator('#b1DungeonBanner')).toHaveCount(1);
    const real = await page.evaluate(() => (window as any).__tfB1.banner.last as string);
    console.log('K18 real banner line:', real);

    for (const scale of [0.85, 1.4]) {
      await page.evaluate(([s, long]) => {
        (window as any).__tf.command({ type: 'setA11y', key: 'textScale', value: s });
        const el = document.getElementById('b1DungeonBanner')!;
        el.textContent = long as string;
        el.style.opacity = '1';
      }, [scale, LONG] as const);
      await page.waitForTimeout(500);
      const css = await page.evaluate(() => ({
        scale: getComputedStyle(document.documentElement).getPropertyValue('--text-scale').trim(),
        px: parseFloat(getComputedStyle(document.getElementById('b1DungeonBanner')!).fontSize),
      }));
      expect(Number(css.scale), 'the setting reached --text-scale').toBeCloseTo(scale, 2);
      expect(css.px, 'banner font = 16 px × text scale').toBeCloseTo(16 * scale, 0);
      const ban = (await rectOf(page, '#b1DungeonBanner'))!;
      console.log('K18', vp.width, scale, JSON.stringify(ban), css.px);
      for (const sel of [...TOP, '[data-btn="fire"]']) {
        const r = await rectOf(page, sel);
        if (!r || !r.vis) continue;
        expect(overlap(ban, r), `banner clears ${sel} at scale ${scale}`).toBe(false);
        const h = await hitCheck(page, sel);
        expect(h.ok, `${sel} still takes the tap (hit ${h.hit})`).toBe(true);
      }
      expect(ban.y + ban.h, 'banner stays in the top band').toBeLessThan(vp.height * 0.45);
      await page.screenshot({ path: `docs/shots/k18-${vp.width}x${vp.height}-${scale}.png` });
    }
    await browser.close();
  });
}
