/* eslint-disable @typescript-eslint/no-explicit-any */
import { test } from '@playwright/test';
import { mkdirSync, writeFileSync } from 'node:fs';
import { launch, touch, tap, centerOf, type Finger } from './helpers/touch';

/**
 * G26: real multi-touch on the live HUD. Hold Aim (finger 1), Fire with a second finger, move the left stick with a third while
 * aiming, then the same behind a window (bag open): nothing may fire or move behind the modal. Every check goes to
 * docs/qa/g26-aim-fire.json; the spec does not fail on a FAIL cell so the matrix is complete. SwiftShader emulation only.
 */
const ONE = !!process.env.G26_ONE;
const VIEWPORTS = ONE
  ? [{ width: 956, height: 440 }]
  : [
      { width: 956, height: 440 },
      { width: 874, height: 402 },
      { width: 844, height: 390 },
    ];
const LAYOUTS = ONE ? (['normal'] as const) : (['normal', 'left-hand'] as const);
type Row = { vp: string; layout: string; check: string; ok: boolean; note?: string };
const rows: Row[] = [];

test('G26: aim + fire with two and three fingers, and nothing behind a window', async () => {
  test.setTimeout(3_000_000);
  mkdirSync('docs/shots/g26', { recursive: true });
  for (const vp of VIEWPORTS) {
    for (const layout of LAYOUTS) {
      const tag = `${vp.width}x${vp.height}`;
      const { browser, page, cdp } = await launch(vp);
      const rec = (check: string, ok: boolean, note?: string) => {
        rows.push({ vp: tag, layout, check, ok, note });
        console.log(`${ok ? 'PASS' : 'FAIL'} ${tag} ${layout} ${check}${note ? ' :: ' + note : ''}`);
      };
      await page.evaluate((layout: string) => {
        const tf = (window as any).__tf;
        if (layout === 'left-hand') tf.command({ type: 'setControls', leftHand: true });
        const st = tf.state;
        if (st.quests?.scenes) st.quests.scenes.length = 0;
        if (st.story) st.story.card = null;
        document.getElementById('tutSkip')?.click();
        st.hotbar[0] = 'dart_rifle';
        st.hotbarIndex = 0;
        st.familyMode = false;
      }, layout);
      await page.waitForTimeout(1200);
      const centre = async (sel: string) => {
        const c = await centerOf(page, sel);
        const top = await page.evaluate(([x, y, s]) => {
          const el = document.querySelector(s as string) as HTMLElement;
          const t = document.elementFromPoint(x as number, y as number);
          return !!t && (t === el || el.contains(t));
        }, [c.x, c.y, sel] as any);
        return { c, top };
      };
      const aim = await centre('[data-btn="aim"]');
      const fire = await centre('[data-btn="fire"]');
      rec('Aim and Fire topmost at their centres', aim.top && fire.top, `aim=${aim.top} fire=${fire.top}`);
      const until = async (fn: () => Promise<boolean>, ms = 3500) => {
        const t0 = Date.now();
        while (Date.now() - t0 < ms) {
          if (await fn()) return true;
          await page.waitForTimeout(150);
        }
        return fn();
      };
      const aimingNow = () => page.evaluate(() => (window as any).__tf.state.player.aiming as boolean);
      const shots = () => page.evaluate(() => (window as any).__shots ?? 0);
      await page.evaluate(() => {
        // projectile counter that survives their short life
        let n = 0;
        (window as any).__log = [];
        for (const k of ['aim', 'fire']) { const e = document.querySelector(`[data-btn="${k}"]`)!; for (const t of ['pointerdown', 'pointerup', 'pointercancel']) e.addEventListener(t, () => (window as any).__log.push(k + ':' + t), true); }
        const seen = new Set<string>();
        setInterval(() => { for (const p of (window as any).__tf.state.projectiles) if (!seen.has(p.id)) { seen.add(p.id); n++; (window as any).__shots = n; } }, 10);
      });
      const f1: Finger = { ...aim.c, id: 1 };
      const f2: Finger = { ...fire.c, id: 2 };
      // CDP touchPoints always lists the fingers that stay down after the event; [] lifts everything.
      await touch(cdp, 'touchStart', [f1]);
      const solo = (await until(async () => (await aimingNow()) === true)) && (await aimingNow());
      await touch(cdp, 'touchEnd', []);
      const soloOff = (await until(async () => (await aimingNow()) === false)) ? false : true;
      rec('single finger: Aim on while held, off after release', solo === true && soloOff === false, `held=${solo} released=${soloOff}`);
      const coverAim = await page.evaluate((pts) => {
        let found = '';
        for (const [name, x, y] of pts as [string, number, number][]) {
          const t = document.elementFromPoint(x, y) as HTMLElement | null;
          const cover = t?.closest('.q1-scene,.q1-foot,.toast,#tut');
          if (cover) found += `${name} covered by .${cover.className}; `;
        }
        if (found) { const st = (window as any).__tf.state; if (st.quests?.scenes) st.quests.scenes.length = 0; if (st.story) st.story.card = null; }
        return found;
      }, [['Aim', f1.x, f1.y], ['Fire', f2.x, f2.y]] as any);
      rec('story/scene card does not appear over Aim/Fire during play', coverAim === '', coverAim || undefined);
      await page.evaluate(() => setInterval(() => { const st = (window as any).__tf.state; if (st.quests?.scenes) st.quests.scenes.length = 0; if (st.story) st.story.card = null; document.querySelectorAll('.q1-scene,.q1-foot').forEach((e) => e.remove()); }, 100));
      await page.waitForTimeout(800);
      await touch(cdp, 'touchStart', [f1]);
      const aiming = (await until(async () => (await aimingNow()) === true)) && (await aimingNow());
      rec('hold Aim with a real touch sets aiming', aiming === true, `aiming=${aiming}`);
      const before = await shots();
      await touch(cdp, 'touchStart', [f1, f2]);
      await page.waitForTimeout(80);
      await touch(cdp, 'touchEnd', [f2]);
      await until(async () => (await shots()) > before);
      const after = await shots();
      rec('second finger on Fire shoots while Aim is held', after > before, `shots ${before} -> ${after}${after > before ? '' : ' panel=' + (await page.evaluate(() => (window as any).__tf.state.panel))}`);
      const stillAiming = await page.evaluate(() => (window as any).__tf.state.player.aiming);
      rec('Aim stays held after the Fire finger lifts', stillAiming === true, `aiming=${stillAiming}`);
      await page.screenshot({ path: `docs/shots/g26/${process.env.G26_SUFFIX ?? ''}${tag}-${layout}-aim-fire.png` });

      // third finger: left stick while Aim stays down
      const zone = await page.evaluate((leftHand: boolean) => {
        const w = innerWidth, h = innerHeight;
        return { x: leftHand ? w * 0.85 : w * 0.15, y: h * 0.65, dx: leftHand ? -70 : 70 };
      }, layout === 'left-hand');
      const p0 = await page.evaluate(() => ({ ...(window as any).__tf.state.player.position }));
      const s0: Finger = { x: zone.x, y: zone.y, id: 3 };
      await touch(cdp, 'touchStart', [f1, s0]);
      for (let i = 1; i <= 10; i++) {
        await touch(cdp, 'touchMove', [f1, { x: zone.x + (zone.dx * i) / 10, y: zone.y - 4 * i, id: 3 }]);
        await page.waitForTimeout(60);
      }
      await page.waitForTimeout(700);
      const p1 = await page.evaluate(() => ({ ...(window as any).__tf.state.player.position }));
      await touch(cdp, 'touchEnd', [f1]);
      await touch(cdp, 'touchEnd', []);
      const moved = Math.hypot(p1.x - p0.x, p1.z - p0.z);
      rec('left stick moves the player while Aim is held', moved > 0.3, `moved ${moved.toFixed(2)} m`);
      const aimOff = (await until(async () => (await aimingNow()) === false)) ? false : true;
      rec('releasing Aim clears aiming', aimOff === false, `aiming=${aimOff}`);

      // behind a window (setup only: clear the stuck-aim state found above so this check measures the window, not the stuck bug)
      await page.evaluate(() => (window as any).__tf.command({ type: 'aim', on: false }));
      await page.waitForTimeout(500);
      await tap(cdp, await centerOf(page, '[data-act="bag"]'), 70);
      await page.waitForTimeout(600);
      const open = await page.evaluate(() => (window as any).__tf.state.panel);
      rec('bag opens by real tap', open === 'inventory', `panel=${open}`);
      const topBehind = await page.evaluate(([x, y]) => { const t = document.elementFromPoint(x as number, y as number) as HTMLElement | null; return t ? (t.dataset.btn ? 'orb:' + t.dataset.btn : t.className || t.tagName) : 'none'; }, [f2.x, f2.y] as any);
      rec('Fire orb is not the topmost element while the bag is open', !topBehind.startsWith('orb:'), `topmost at Fire = ${topBehind}`);
      const pb = await page.evaluate(() => ({ ...(window as any).__tf.state.player.position }));
      const sb = await shots();
      await touch(cdp, 'touchStart', [f1]);
      await page.waitForTimeout(1200);
      const aimBehind = await aimingNow();
      await touch(cdp, 'touchStart', [f1, f2]);
      await page.waitForTimeout(80);
      await touch(cdp, 'touchEnd', []);
      await page.waitForTimeout(1500);
      await touch(cdp, 'touchStart', [s0]);
      for (let i = 1; i <= 8; i++) { await touch(cdp, 'touchMove', [{ x: s0.x + (zone.dx * i) / 8, y: s0.y, id: 3 }]); await page.waitForTimeout(50); }
      await touch(cdp, 'touchEnd', []);
      await page.waitForTimeout(500);
      const sa = await shots();
      const pa = await page.evaluate(() => ({ ...(window as any).__tf.state.player.position }));
      rec('no shot fired behind the open bag', sa === sb, `shots ${sb} -> ${sa}`);
      rec('no aiming behind the open bag', aimBehind !== true, `aiming=${aimBehind}`);
      const mv = Math.hypot(pa.x - pb.x, pa.z - pb.z);
      rec('no movement behind the open bag', mv < 0.3, `moved ${mv.toFixed(2)} m`);
      await page.screenshot({ path: `docs/shots/g26/${process.env.G26_SUFFIX ?? ''}${tag}-${layout}-behind-bag.png` });
      await browser.close();
      writeFileSync(`docs/qa/g26-aim-fire${process.env.G26_SUFFIX ?? ''}.json`, JSON.stringify({ emulation: 'Playwright Chromium SwiftShader', physicalPhone: false, rows }, null, 2));
    }
  }
});
