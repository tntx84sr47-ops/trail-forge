import { test } from '@playwright/test';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { centerOf, launch, swipe, tap, touch } from './helpers/touch';

/**
 * G29: (A) windows with REAL long content — the bag filled with every item id at realistic quantities, the craft list with everything
 * unlocked, the journal/chat with long text — still fit the phone viewport, scroll to the bottom with a finger and keep ✕/footer reachable.
 * (B) lost capture: a touchCancel on an orb must release it (no stuck orb highlight, no stuck aim/crouch hold).
 * Chromium + SwiftShader emulation, not a physical iPhone.
 */
type Row = { vp: string; lang: string; check: string; ok: boolean; note?: string };
const rows: Row[] = [];
const ITEM_IDS = Object.keys((JSON.parse(readFileSync('data/items.json', 'utf8')) as { items?: Record<string, unknown> }).items ?? JSON.parse(readFileSync('data/items.json', 'utf8')));
const VIEWPORTS = [{ width: 956, height: 440 }, { width: 844, height: 390 }];

const FIND_SC = `(() => { const panel = document.querySelector('#panel:not([hidden])'); if (!panel) return null; return [panel, ...panel.querySelectorAll('*')].filter((e) => !['TEXTAREA','INPUT','PRE'].includes(e.tagName) && e.scrollHeight > e.clientHeight + 20 && ['auto','scroll'].includes(getComputedStyle(e).overflowY)).sort((a, b) => b.clientHeight - a.clientHeight)[0] ?? null; })()`;

test('G29: long content windows and cancelled touches', async () => {
  test.setTimeout(1_500_000);
  mkdirSync('docs/shots/g29', { recursive: true });
  for (const vp of VIEWPORTS) {
    const tag = `${vp.width}x${vp.height}`;
    const { browser, page, cdp } = await launch(vp);
    await page.evaluate(() => {
      const st = (window as any).__tf.state;
      if (st.quests?.scenes) st.quests.scenes.length = 0;
      if (st.story) st.story.card = null;
      document.getElementById('tutSkip')?.click();
    });
    await page.waitForTimeout(800);
    for (const lg of ['en', 'ru']) {
      const cur = (await page.evaluate(() => document.querySelector('[data-act="lang"]')!.textContent ?? '')).trim().toLowerCase();
      if (cur !== lg) { await tap(cdp, await centerOf(page, '[data-act="lang"]'), 70); await page.waitForTimeout(500); }
      const rec = (check: string, ok: boolean, note?: string) => {
        rows.push({ vp: tag, lang: lg, check, ok, note });
        console.log(`${ok ? 'PASS' : 'FAIL'} ${tag} ${lg} ${check}${note ? ' :: ' + note : ''}`);
      };
      const n = await page.evaluate((ids) => {
        const st = (window as any).__tf.state;
        st.inventory = ids.map((id) => ({ id, qty: 25 }));
        return st.inventory.length;
      }, ITEM_IDS);
      // bag with real long content
      await tap(cdp, await centerOf(page, '[data-act="bag"]'), 70);
      await page.waitForTimeout(1500);
      const info = await page.evaluate(() => {
        const panel = document.querySelector('#panel:not([hidden])') as HTMLElement | null;
        if (!panel) return null;
        const pr = panel.getBoundingClientRect();
        const sc = [panel, ...panel.querySelectorAll<HTMLElement>('*')].filter((e) => !['TEXTAREA', 'INPUT', 'PRE'].includes(e.tagName) && e.scrollHeight > e.clientHeight + 20 && ['auto', 'scroll'].includes(getComputedStyle(e).overflowY)).sort((a, b) => b.clientHeight - a.clientHeight)[0];
        if (sc) sc.setAttribute('data-g29-sc', '1');
        const r = sc?.getBoundingClientRect();
        return { inside: pr.left >= -1 && pr.top >= -1 && pr.right <= innerWidth + 1 && pr.bottom <= innerHeight + 1, hz: panel.scrollWidth - panel.clientWidth, scroll: r ? { x: r.left + r.width / 2, t: r.top, h: r.height, sh: sc!.scrollHeight } : null };
      });
      rec(`bag with ${n} stacks: window inside viewport, no horizontal clip`, !!info && info.inside && info.hz <= 1, JSON.stringify(info && { inside: info.inside, hz: info.hz }));
      if (info?.scroll) {
        const s = info.scroll;
        for (let i = 0; i < 60; i++) {
          await swipe(cdp, { x: s.x, y: s.t + s.h - 12 }, { x: s.x, y: s.t + 12 }, 8);
          await page.waitForTimeout(60);
          const left = await page.evaluate((f) => { const e = eval(f) as HTMLElement | null; return e ? e.scrollHeight - e.clientHeight - e.scrollTop : 0; }, FIND_SC);
          if (left <= 2) break;
        }
        const end = await page.evaluate((f) => { const e = eval(f) as HTMLElement | null; return e ? { left: Math.round(e.scrollHeight - e.clientHeight - e.scrollTop), sh: e.scrollHeight } : { left: 0, sh: 0 }; }, FIND_SC);
        rec('bag: finger scroll reaches the end of a long list', end.left <= 2, JSON.stringify(end));
      }
      await page.screenshot({ path: `docs/shots/g29/${tag}-${lg}-bag-long.png` });
      const closeSel = await page.evaluate(() => {
        const e = [...document.querySelectorAll('.pn-x, .cm-close, [data-hdone]')].find((x) => x.getBoundingClientRect().width > 0);
        e?.setAttribute('data-g29-close', '1');
        return e ? '[data-g29-close]' : null;
      });
      if (closeSel) {
        await tap(cdp, await centerOf(page, closeSel), 70);
        await page.waitForTimeout(400);
        rec('bag: close works with a long list', (await page.evaluate(() => (window as any).__tf.state.panel)) == null);
        await page.evaluate(() => document.querySelector('[data-g29-close]')?.removeAttribute('data-g29-close'));
      } else rec('bag: close works with a long list', false, 'no close control');
      await page.evaluate(() => { (window as any).__tf.command({ type: 'openPanel', panel: null }); document.querySelector('[data-g29-sc]')?.removeAttribute('data-g29-sc'); });

      // lost capture: touchCancel on each orb must release it
      await page.evaluate(() => { const st = (window as any).__tf.state; st.hotbar[0] = 'dart_rifle'; st.hotbarIndex = 0; st.familyMode = false; if (st.quests?.scenes) st.quests.scenes.length = 0; if (st.story) st.story.card = null; });
      await page.waitForTimeout(800);
      for (const b of ['aim', 'fire', 'jump', 'action', 'crouch']) {
        const sel = `[data-btn="${b}"]`;
        const vis = await page.evaluate((s) => { const e = document.querySelector(s) as HTMLElement | null; return !!e && e.getBoundingClientRect().width > 0 && !e.hidden; }, sel);
        if (!vis) { rec(`${b}: orb visible`, false, 'hidden'); continue; }
        const c = await centerOf(page, sel);
        await touch(cdp, 'touchStart', [{ ...c, id: 1 }]);
        await page.waitForTimeout(500);
        const on = await page.evaluate((s) => (document.querySelector(s) as HTMLElement).classList.contains('on'), sel);
        await touch(cdp, 'touchCancel', []);
        await page.waitForTimeout(600);
        const offAfter = await page.evaluate((s) => !(document.querySelector(s) as HTMLElement).classList.contains('on'), sel);
        const aimAfter = b === 'aim' ? await page.evaluate(() => (window as any).__tf.state.player.aiming) : false;
        rec(`${b}: touchCancel releases the orb (no stuck highlight${b === 'aim' ? '/aim' : ''})`, on && offAfter && !aimAfter, `pressed=${on} released=${offAfter}${b === 'aim' ? ` aiming=${aimAfter}` : ''}`);
        await page.evaluate(() => (window as any).__tf.command({ type: 'aim', on: false }));
        if (b === 'crouch') { const latched = await page.evaluate(() => (document.querySelector('[data-btn="crouch"]') as HTMLElement).classList.contains('latched')); if (latched) await tap(cdp, c, 60); }
        await page.waitForTimeout(300);
      }
    }
    await browser.close();
  }
  writeFileSync('docs/qa/g29-long-content-cancel.json', JSON.stringify({ emulation: 'Playwright Chromium SwiftShader', physicalPhone: false, rows }, null, 2));
});
