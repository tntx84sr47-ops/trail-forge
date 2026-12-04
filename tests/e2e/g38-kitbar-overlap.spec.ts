import { test } from '@playwright/test';
import { mkdirSync, writeFileSync } from 'node:fs';
import { centerOf, launch, tap } from './helpers/touch';

/**
 * G38: construction kit bar (place / rotate / cancel) at the three phone sizes, EN/RU, for every kit: armed by real taps in the
 * Build window, then the bar must fit, not cover or be covered by the Action/Fire/Aim orbs, hotbar, Bag/Craft/Menu/language buttons
 * or the minimap; its buttons must be topmost and >= 44 px; real taps on rotate and cancel must work. Emulation, not a physical iPhone.
 */
const VIEWPORTS = [{ width: 956, height: 440 }, { width: 874, height: 402 }, { width: 844, height: 390 }];
type Row = { vp: string; lang: string; kit: string; check: string; status: 'PASS' | 'FAIL'; note?: string };
const rows: Row[] = [];

test('G38: kit bar overlap and touch', async () => {
  test.setTimeout(3_000_000);
  mkdirSync('docs/shots/g38', { recursive: true });
  for (const vp of process.env.G38_ONE ? VIEWPORTS.slice(0, 1) : VIEWPORTS) {
    const tag = `${vp.width}x${vp.height}`;
    const { browser, page, cdp } = await launch(vp);
    await page.evaluate(() => { document.getElementById('tutSkip')?.click(); setInterval(() => document.querySelectorAll('.q1-scene,.q1-foot').forEach((e) => e.remove()), 150); });
    await page.waitForTimeout(800);
    for (const lg of ['en', 'ru']) {
      const cur = (await page.evaluate(() => document.querySelector('[data-act="lang"]')!.textContent ?? '')).trim().toLowerCase();
      if (cur !== lg) { await tap(cdp, await centerOf(page, '[data-act="lang"]'), 70); await page.waitForTimeout(500); }
      const open = async () => {
        await page.evaluate(() => { const t = (window as any).__tf; for (const id of ['wood', 'stone', 'plank', 'rope', 'fiber', 'scrap', 'iron', 'brick', 'clay', 'hide']) t.state.inventory.push({ id, qty: 400 }); t.state.quests.scenes.length = 0; t.command({ type: 'openPanel', panel: 'build' }); });
        await page.waitForTimeout(700);
      };
      await open();
      const kits = await page.evaluate(() => [...document.querySelectorAll<HTMLElement>('[data-w1-kit]')].map((e) => e.dataset.w1Kit!));
      for (const kit of kits) {
        const rec = (check: string, ok: boolean, note?: string) => { rows.push({ vp: tag, lang: lg, kit, check, status: ok ? 'PASS' : 'FAIL', note }); console.log(`${ok ? 'PASS' : 'FAIL'} ${tag} ${lg} ${kit} ${check}${note ? ' :: ' + note : ''}`); };
        if (!(await page.evaluate(() => (window as any).__tf.state.panel === 'build'))) await open();
        const sel = `[data-w1-kit="${kit}"]`;
        await page.evaluate((s) => document.querySelector(s)?.scrollIntoView({ block: 'center', inline: 'center' }), sel);
        await page.waitForTimeout(200);
        await tap(cdp, await centerOf(page, sel), 70);
        await page.waitForTimeout(400);
        await page.evaluate(() => (document.querySelector('.panel [data-x], .pn-x') as HTMLElement | null)?.click());
        await page.waitForTimeout(700);
        const shown = await page.evaluate(() => { const e = document.querySelector('#w1-kitbar') as HTMLElement | null; return !!e && !e.hidden && e.getClientRects().length > 0; });
        rec('kit bar shows after arming by real tap', shown);
        if (!shown) continue;
        const r = await page.evaluate(() => {
          const vw = innerWidth, vh = innerHeight; const bar = document.querySelector('#w1-kitbar') as HTMLElement; const br = bar.getBoundingClientRect(); const out: string[] = [];
          if (br.left < -1 || br.right > vw + 1 || br.bottom > vh + 1 || br.top < -1) out.push(`bar off ${[br.left, br.top, br.right, br.bottom].map(Math.round)}`);
          const hit = (a: DOMRect, b: DOMRect) => a.left < b.right - 2 && a.right > b.left + 2 && a.top < b.bottom - 2 && a.bottom > b.top + 2;
          const others = [...document.querySelectorAll<HTMLElement>('[data-btn], #hotbar, #minimapWrap, [data-act]')].filter((e) => !bar.contains(e) && e.getClientRects().length > 0 && getComputedStyle(e).visibility !== 'hidden' && getComputedStyle(e).display !== 'none');
          for (const o of others) { const orc = o.getBoundingClientRect(); if (orc.width > 0 && hit(br, orc)) out.push(`overlaps ${o.id || o.dataset.btn || o.dataset.act || o.className}`); }
          for (const b of [...bar.querySelectorAll<HTMLElement>('button')].filter((x) => x.getClientRects().length > 0)) {
            const rc = b.getBoundingClientRect(); const t = document.elementFromPoint(rc.left + rc.width / 2, rc.top + rc.height / 2);
            if (rc.width < 44 || rc.height < 44) out.push(`${b.dataset.w1k} small ${Math.round(rc.width)}x${Math.round(rc.height)}`);
            if (!t || !(t === b || b.contains(t))) out.push(`${b.dataset.w1k} covered by ${(t as HTMLElement | null)?.id || (t as HTMLElement | null)?.className}`);
          }
          return { out, w: Math.round(br.width), h: Math.round(br.height) };
        });
        rec('bar fits, no overlap with orbs/hotbar/minimap/HUD buttons, buttons topmost and >= 44px', r.out.length === 0, r.out.join('; ') + ` bar=${r.w}x${r.h}`);
        if (kit === kits[0] || r.out.length) await page.screenshot({ path: `docs/shots/g38/${tag}-${lg}-${kit}.png` });
        const rot0 = await page.evaluate(() => (window as any).__tf.state.build.rot);
        await tap(cdp, await centerOf(page, '[data-w1k="rot"]'), 70);
        await page.waitForTimeout(300);
        rec('real tap on rotate rotates', (await page.evaluate(() => (window as any).__tf.state.build.rot)) !== rot0);
        await tap(cdp, await centerOf(page, '[data-w1k="off"]'), 70);
        await page.waitForTimeout(400);
        rec('real tap on cancel hides the bar', await page.evaluate(() => { const e = document.querySelector('#w1-kitbar') as HTMLElement; return e.hidden || e.getClientRects().length === 0; }));
        await page.evaluate(() => (window as any).__tf.command({ type: 'openPanel', panel: 'build' }));
        await page.waitForTimeout(500);
      }
      await page.evaluate(() => (window as any).__tf.command({ type: 'openPanel', panel: null }));
    }
    await browser.close();
    writeFileSync('docs/qa/g38-kitbar-overlap.json', JSON.stringify({ emulation: 'Playwright Chromium SwiftShader', physicalPhone: false, rows }, null, 2));
  }
});
