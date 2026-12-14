/* eslint-disable @typescript-eslint/no-explicit-any */
import { test, expect } from '@playwright/test';
import path from 'node:path';
import { launch } from './helpers/touch';

const SHARED = '/@fs' + path.resolve('shared');

/**
 * LAIR-ART (COMBAT): every open-world boss lair has its own landmark in the world (v2), 1 merged mesh per lair, shown
 * near the camera only; wildflowers around the heart once the boss was finished. 956x440 emulated touch.
 * Shots: docs/shots/lair-art-<boss>-956x440.png (the hero stands outside the wake ring, facing the heart).
 */
const LAIRS = ['boss_breakwood', 'boss_murk_guardian', 'boss_squall', 'boss_white_elk', 'boss_lost_lights_turtle'];

test('LAIR-ART: a landmark at each open-world lair, flowers once calmed', async () => {
  test.setTimeout(420_000);
  const { browser, page } = await launch({ width: 956, height: 440 }, '?world=2');
  await page.addStyleTag({ content: '#tf-region-card{display:none!important}' });
  await page.evaluate(() => {
    const tf = (window as any).__tf;
    document.getElementById('tutSkip')?.click();
    if (tf.state.story) tf.state.story.card = null;
    tf.state.timeOfDay = 0.45;
    tf.state.weather = 'clear';
    // clean shot: hide every DOM layer but the 3D canvas
    const keep = new Set<Element>();
    for (const c of document.querySelectorAll('canvas')) { if ((c as HTMLCanvasElement).width < 400) continue; let e: Element | null = c; while (e) { keep.add(e); e = e.parentElement; } }
    for (const e of document.querySelectorAll('body *')) if (!keep.has(e)) (e as HTMLElement).style.visibility = 'hidden';
  });
  const seen: Record<string, unknown> = {};
  for (const id of LAIRS) {
    const r = await page.evaluate(async ([id, shared]) => {
      const tf = (window as any).__tf;
      const st = tf.state;
      // the lair centre: from the map model (same provider the sim uses)
      const arena = (await import(/* @vite-ignore */ shared + '/combat/lair-marks.ts')).allLairs(st).find((a: any) => a.id === id);
      const art = (await import(/* @vite-ignore */ shared + '/combat/lair-art-model.ts')).lairArt(arena);
      const h = art.heart;
      const ox = h.x - arena.x;
      const oz = h.z - arena.z;
      const d = Math.hypot(ox, oz) || 1;
      // the hero stands behind the camera (outside the wake ring, out of frame); a free camera frames the heart
      const p = st.player.position;
      p.x = h.x + (ox / d) * 34;
      p.z = h.z + (oz / d) * 34;
      p.y = tf.game.heightAt(p.x, p.z) + 0.1;
      st.player.yaw = Math.atan2(h.x - p.x, h.z - p.z);
      const ex = h.x + (ox / d) * 19 + (oz / d) * 6;
      const ez = h.z + (oz / d) * 19 - (ox / d) * 6;
      tf.camAt([ex, tf.game.heightAt(ex, ez) + 4.5, ez], [h.x, tf.game.heightAt(h.x, h.z) + 1.6, h.z]);
      if (id === 'boss_white_elk') { st.combat ??= {}; st.combat.arenas = { ...(st.combat.arenas ?? {}), boss_white_elk: { wins: 1 } }; }
      await new Promise((r) => setTimeout(r, 2500));
      return { stats: { ...(window as any).__tfB1.lairArt }, bosses: (st.combat?.bosses ?? []).length };
    }, [id, SHARED] as const);
    console.log('LAIR-ART', id, JSON.stringify(r));
    seen[id] = r;
    expect((r as any).stats.ids).toContain(id);
    expect((r as any).bosses, 'standing outside the wake ring: no boss woke').toBe(0);
    await page.screenshot({ path: `docs/shots/lair-art-${id.replace('boss_', '')}-956x440.png` });
  }
  expect((seen.boss_white_elk as any).stats.flowers).toBeGreaterThan(0);
  await browser.close();
});
