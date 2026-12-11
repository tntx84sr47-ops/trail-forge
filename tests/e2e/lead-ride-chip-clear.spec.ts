import { test, expect } from '@playwright/test';
import { launch } from './helpers/touch';

/* eslint-disable @typescript-eslint/no-explicit-any */
/** The Ride / Call button used to sit on top of the goal chip under the minimap («Lead Blizzard · 1/3») and the haul chip hid half of
 *  «Forest Edge · tap map» (ITEMS note 2026-12-11). With a horse near, at the owner's 956x440 and the two smaller phone sizes, with and
 *  without a ranged tool (Fire / Aim stack), no other visible button may overlap the Ride button, and the village line is not under the haul chip. */
for (const [w, h] of [[956, 440], [932, 430], [844, 390]] as const) {
  for (const tool of ['axe', 'dart_rifle'] as const) {
    test(`Ride button clear of every other button @${w}x${h} with ${tool}`, async () => {
      test.setTimeout(240_000);
      const { page, browser } = await launch({ width: w, height: h }, '?jac=0');
      await page.evaluate((tool) => {
        const tf = (window as any).__tf; document.getElementById('tutSkip')?.click();
        setInterval(() => { tf.state.quests.scenes.length = 0; }, 100);
        const p = tf.state.player.position; p.x = 40; p.z = 40; p.y = tf.game.heightAt(40, 40) + 1;
        tf.state.hotbar[0] = tool; tf.state.hotbarIndex = 0;
        tf.command({ type: 'callHorse' });
      }, tool);
      await page.waitForFunction(() => { const b = document.getElementById('tf-mount'); return !!b && !b.hidden && b.getBoundingClientRect().width > 4; }, null, { timeout: 60_000 });
      await page.waitForTimeout(1200);
      // the horse bar unfolds on a tap on its toggle: its buttons (Stable, Feed, ...) must not sit under the Ride button either
      const tg = await page.evaluate(() => { const b = document.querySelector('#tf-horse-aa [data-ha="toggle"]') as HTMLElement | null; if (!b) return null; const r = b.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; });
      if (tg) { await page.evaluate((t) => (document.elementFromPoint(t.x, t.y) as HTMLElement | null)?.click(), tg); await page.waitForTimeout(1200); }
      const bad = await page.evaluate(() => {
        const m = document.getElementById('tf-mount')!.getBoundingClientRect();
        const out: string[] = [];
        document.querySelectorAll('button').forEach((e) => {
          const el = e as HTMLElement;
          if (el.id === 'tf-mount' || el.closest('#tf-mount')) return;
          const cs = getComputedStyle(el); const r = el.getBoundingClientRect();
          if (r.width < 4 || r.height < 4 || cs.display === 'none' || cs.visibility === 'hidden' || el.closest('[hidden]') || Number(cs.opacity) < 0.2) return;
          const ow = Math.min(m.right, r.right) - Math.max(m.left, r.left), oh = Math.min(m.bottom, r.bottom) - Math.max(m.top, r.top);
          if (ow > 1 && oh > 1) out.push(`${el.dataset.btn || el.id || el.textContent?.trim().slice(0, 20)} (${Math.round(ow)}x${Math.round(oh)})`);
        });
        const v = document.querySelector('.tf-village-near') as HTMLElement | null; const k = document.getElementById('tf-pack-chip');
        if (v && k && !k.hidden && !v.hidden) { const a = v.getBoundingClientRect(), b = k.getBoundingClientRect(); if (Math.min(a.right, b.right) - Math.max(a.left, b.left) > 1 && Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) > 1) out.push('village line under the haul chip'); }
        return out;
      });
      expect(bad).toEqual([]);
      if (tool === 'axe' && w === 956) await page.screenshot({ path: 'docs/shots/lead-ride-chip-clear-956x440.png' });
      await browser.close();
    });
  }
}
