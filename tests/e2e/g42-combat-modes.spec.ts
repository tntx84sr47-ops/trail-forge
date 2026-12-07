import { test } from '@playwright/test';
import { mkdirSync, writeFileSync } from 'node:fs';
import { centerOf, launch, swipe, tap, touch, type Finger } from './helpers/touch';

/**
 * G42 (owner queue): two-finger Aim+Fire, Jump/Action/Crouch by real touch, cancel and pointercancel on Aim, nothing behind an open
 * bag, across normal / left-hand / child / max button scale / a stale saved orb layout. Emulation (SwiftShader), not a physical iPhone.
 * Complements G26 (normal+left-hand aim/fire) and G41 (layout modes on Bag/Craft/Menu).
 */
const VIEWPORTS = [{ width: 956, height: 440 }, { width: 874, height: 402 }, { width: 844, height: 390 }];
const MODES = [
  { id: 'normal', left: false, kid: false, scale: 1, stale: false },
  { id: 'left-hand', left: true, kid: false, scale: 1, stale: false },
  { id: 'child', left: false, kid: true, scale: 1, stale: false },
  { id: 'max-scale', left: false, kid: false, scale: 1.3, stale: false },
  { id: 'stale-layout', left: false, kid: false, scale: 1, stale: true },
];
type Row = { vp: string; mode: string; check: string; status: 'PASS' | 'FAIL'; note?: string };
const rows: Row[] = [];

test('G42: combat orbs across layout modes', async () => {
  test.setTimeout(3_000_000);
  mkdirSync('docs/shots/g42', { recursive: true });
  for (const vp of process.env.G42_ONE ? VIEWPORTS.slice(0, 1) : VIEWPORTS) {
    const tag = `${vp.width}x${vp.height}`;
    const { browser, page, cdp } = await launch(vp);
    // LEAD: a Q1 scene card that opens mid-run covers the orbs for the later modes (they failed only in the last two modes of the smaller sizes)
    await page.evaluate(() => { setInterval(() => { const st = (window as any).__tf.state; if (st.quests?.scenes) st.quests.scenes.length = 0; document.querySelectorAll('.q1-scene,.q1-foot').forEach((e) => e.remove()); }, 150); });
    await page.evaluate(() => {
      document.getElementById('tutSkip')?.click();
      setInterval(() => document.querySelectorAll('.q1-scene,.q1-foot').forEach((e) => e.remove()), 150);
    });
    await page.waitForTimeout(800);
    for (const mode of process.env.G42_ONE ? MODES.slice(0, 2) : process.env.G42_MODES ? MODES.filter((m) => process.env.G42_MODES!.split(',').includes(m.id)) : MODES) {
      const rec = (check: string, ok: boolean, note?: string) => {
        rows.push({ vp: tag, mode: mode.id, check, status: ok ? 'PASS' : 'FAIL', note });
        console.log(`${ok ? 'PASS' : 'FAIL'} ${tag} ${mode.id} ${check}${note ? ' :: ' + note : ''}`);
      };
      await page.evaluate((m) => {
        const tf = (window as any).__tf;
        tf.command({ type: 'openPanel', panel: null });
        tf.goVillageCenter('lakeside');
        localStorage.removeItem('tf-controls');
        if (m.stale) {
          const layout: Record<string, { x: number; y: number }> = {};
          for (const k of ['jump', 'crouch', 'action', 'aim', 'fire', 'party']) layout[k] = { x: 900, y: 400 };
          localStorage.setItem('tf-controls', JSON.stringify({ leftHand: false, btnScale: 1, opacity: 1, layout }));
        }
        tf.command({ type: 'setControls', leftHand: m.left, btnScale: m.scale });
        tf.command({ type: 'setChildMode', on: m.kid });
        const st = tf.game.state;
        st.hotbar[0] = 'dart_rifle';
        st.hotbarIndex = 0;
        st.familyMode = false;
        if (st.quests?.scenes) st.quests.scenes.length = 0;
        if (st.story) st.story.card = null;
      }, mode);
      await page.waitForTimeout(1000);
      // Force a reload of controls from localStorage for stale-layout after setControls overwrote it
      if (mode.stale) {
        await page.evaluate(() => {
          const tf = (window as any).__tf;
          const layout: Record<string, { x: number; y: number }> = {};
          for (const k of ['jump', 'crouch', 'action', 'aim', 'fire', 'party']) layout[k] = { x: innerWidth - 20, y: innerHeight - 20 };
          localStorage.setItem('tf-controls', JSON.stringify({ leftHand: false, btnScale: 1, opacity: 1, layout }));
          // poke applyControlChrome by flipping leftHand
          tf.command({ type: 'setControls', leftHand: true });
          tf.command({ type: 'setControls', leftHand: false });
        });
        await page.waitForTimeout(600);
      }

      const hud = await page.evaluate(() => {
        const vw = innerWidth, vh = innerHeight; const out: string[] = [];
        for (const e of [...document.querySelectorAll<HTMLElement>('.orb[data-btn]')]) {
          if (e.hidden || e.getClientRects().length === 0) continue;
          const r = e.getBoundingClientRect();
          const t = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
          if (r.left < -2 || r.top < -2 || r.right > vw + 2 || r.bottom > vh + 2) out.push(`${e.dataset.btn} off ${[r.left, r.top, r.right, r.bottom].map(Math.round)}`);
          else if (!t || !(t === e || e.contains(t))) out.push(`${e.dataset.btn} covered by ${(t as HTMLElement | null)?.className || t?.tagName}`);
        }
        return out;
      });
      rec('combat orbs on screen and topmost', hud.length === 0, hud.slice(0, 4).join('; '));

      // Jump / Action / Crouch real taps
      for (const btn of ['jump', 'action', 'crouch'] as const) {
        const before = await page.evaluate((k) => {
          const c = (window as any).__tf.controls || (window as any).__tf.hud?.controls;
          // fall back: read live class state
          return { on: document.querySelector(`[data-btn="${k}"]`)?.classList.contains('on') || document.querySelector(`[data-btn="${k}"]`)?.classList.contains('latched') };
        }, btn);
        const c = await centerOf(page, `[data-btn="${btn}"]`);
        await touch(cdp, 'touchStart', [{ ...c, id: 1 }]);
        await page.waitForTimeout(120);
        const held = await page.evaluate((k) => document.querySelector(`[data-btn="${k}"]`)?.classList.contains('on') === true, btn);
        await touch(cdp, 'touchEnd', []);
        await page.waitForTimeout(200);
        if (btn === 'crouch') {
          const latched = await page.evaluate(() => document.querySelector('[data-btn="crouch"]')?.classList.contains('latched') === true);
          rec('real tap on crouch latches it', latched, String(latched));
          // unlatch for clean state
          await tap(cdp, await centerOf(page, '[data-btn="crouch"]'), 70);
          await page.waitForTimeout(200);
        } else {
          rec(`real hold on ${btn} lights the orb`, held, `held=${held}`);
        }
        void before;
      }

      // Aim cancel: press aim, release -> aiming false
      await page.evaluate(() => {
        let n = 0; const seen = new Set<string>();
        (window as any).__shots = 0;
        clearInterval((window as any).__shotWatch);
        (window as any).__shotWatch = setInterval(() => {
          for (const p of (window as any).__tf.game.state.projectiles) if (!seen.has(p.id)) { seen.add(p.id); n++; (window as any).__shots = n; }
        }, 20);
      });
      const aimC = await centerOf(page, '[data-btn="aim"]');
      const fireEl = await page.evaluate(() => { const e = document.querySelector('[data-btn="fire"]') as HTMLElement | null; return e && !e.hidden && e.getClientRects().length > 0; });
      await touch(cdp, 'touchStart', [{ ...aimC, id: 1 }]);
      await page.waitForTimeout(400);
      const aiming = await page.evaluate(() => (window as any).__tf.game.state.player.aiming === true);
      rec('real hold on Aim sets aiming', aiming);
      await touch(cdp, 'touchEnd', []);
      await page.waitForTimeout(400);
      const cleared = await page.evaluate(() => (window as any).__tf.game.state.player.aiming === false);
      rec('releasing Aim clears aiming', cleared);

      // pointercancel on Aim also clears
      await touch(cdp, 'touchStart', [{ ...aimC, id: 1 }]);
      await page.waitForTimeout(300);
      await touch(cdp, 'touchCancel', []);
      await page.waitForTimeout(400);
      const afterCancel = await page.evaluate(() => (window as any).__tf.game.state.player.aiming === false);
      rec('touchCancel on Aim clears aiming', afterCancel);

      // Aim + Fire two fingers (skip if Fire hidden — no ranged in hotbar somehow)
      if (fireEl) {
        const fireC = await centerOf(page, '[data-btn="fire"]');
        const beforeShots = await page.evaluate(() => (window as any).__shots ?? 0);
        const f1: Finger = { ...aimC, id: 1 };
        const f2: Finger = { ...fireC, id: 2 };
        await touch(cdp, 'touchStart', [f1]);
        await page.waitForTimeout(250);
        await touch(cdp, 'touchStart', [f1, f2]);
        await page.waitForTimeout(200);
        await touch(cdp, 'touchEnd', [f1]); // lift fire only by ending all then? CDP: empty lifts all. Keep aim: send touchEnd with only aim? Spec says touchEnd [] lifts all.
        // End both
        await touch(cdp, 'touchEnd', []);
        await page.waitForTimeout(800);
        const afterShots = await page.evaluate(() => (window as any).__shots ?? 0);
        rec('Aim+Fire two fingers fires at least one shot', afterShots > beforeShots, `shots ${beforeShots} -> ${afterShots}`);
      } else {
        rec('Aim+Fire two fingers fires at least one shot', false, 'Fire orb hidden');
      }

      // Behind bag: aim+fire must do nothing
      await tap(cdp, await centerOf(page, '[data-act="bag"]'), 70);
      await page.waitForTimeout(600);
      const open = await page.evaluate(() => (window as any).__tf.game.state.panel);
      rec('bag opens by real tap', open === 'inventory', String(open));
      if (open === 'inventory' && fireEl) {
        const fireC = await centerOf(page, '[data-btn="fire"]');
        const sb = await page.evaluate(() => (window as any).__shots ?? 0);
        // LEAD: both fingers land in the same event. A tap on the world outside an open window closes it (T29 tap-outside), so a
        // second finger arriving 200 ms later fired legitimately on a window that was already closed ("shots 1 -> 2" was a stale test)
        await touch(cdp, 'touchStart', [{ ...aimC, id: 1 }, { ...fireC, id: 2 }]);
        await page.waitForTimeout(200);
        await touch(cdp, 'touchEnd', []);
        await page.waitForTimeout(500);
        const sa = await page.evaluate(() => (window as any).__shots ?? 0);
        const aimB = await page.evaluate(() => (window as any).__tf.game.state.player.aiming === true);
        rec('no shot behind open bag', sa === sb, `shots ${sb} -> ${sa}`);
        rec('no aiming behind open bag', !aimB, `aiming=${aimB}`);
        // stick swipe while bag open (the touch above closed the window by tap-outside: open it again first)
        await page.evaluate(() => (window as any).__tf.command({ type: 'openPanel', panel: 'inventory' }));
        await page.waitForTimeout(500);
        const startX = mode.left ? vp.width * 0.82 : vp.width * 0.18;
        const p0 = await page.evaluate(() => { const p = (window as any).__tf.game.state.player.position; return { x: p.x, z: p.z }; });
        await swipe(cdp, { x: startX, y: vp.height * 0.7 }, { x: startX, y: vp.height * 0.7 - 80 }, 10);
        await page.waitForTimeout(400);
        const p1 = await page.evaluate(() => { const p = (window as any).__tf.game.state.player.position; return { x: p.x, z: p.z }; });
        const mv = Math.hypot(p1.x - p0.x, p1.z - p0.z);
        rec('no movement behind open bag', mv < 0.3, `moved ${mv.toFixed(2)} m`);
        await page.evaluate(() => (window as any).__tf.command({ type: 'openPanel', panel: null }));
        await page.waitForTimeout(400);
      }
      await page.screenshot({ path: `docs/shots/g42/${tag}-${mode.id}.png` });
    }
    await browser.close();
  }
  mkdirSync('docs/qa', { recursive: true });
  if (!process.env.G42_ONE) writeFileSync('docs/qa/g42-combat-modes.json', JSON.stringify({ rows }, null, 2));
});
