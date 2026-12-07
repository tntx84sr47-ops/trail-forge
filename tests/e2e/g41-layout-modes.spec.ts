import { test } from '@playwright/test';
import { mkdirSync, writeFileSync } from 'node:fs';
import { centerOf, launch, swipe, tap, settled } from './helpers/touch';

/**
 * G41: the HUD in the four layout modes (normal, left-hand, child mode, both) at the three phone sizes, EN/RU, in a village.
 * (1) every visible HUD control is on screen, topmost at its center, and no two controls overlap; (2) real taps Bag / Craft / Menu
 * open the window, a real tap on its close closes it, and the lang chip answers right after (immediate different button);
 * (3) a real swipe in the movement zone (left 40%, mirrored for left-hand) moves the player; (4) a real tap on each hotbar slot
 * selects it. Emulation (SwiftShader), not a physical iPhone.
 */
const VIEWPORTS = [{ width: 956, height: 440 }, { width: 874, height: 402 }, { width: 844, height: 390 }];
const MODES = [
  { id: 'normal', left: false, kid: false }, { id: 'left-hand', left: true, kid: false },
  { id: 'child', left: false, kid: true }, { id: 'left+child', left: true, kid: true },
];
type Row = { vp: string; lang: string; mode: string; check: string; status: 'PASS' | 'FAIL'; note?: string };
const rows: Row[] = [];

test('G41: layout modes', async () => {
  test.setTimeout(3_000_000);
  mkdirSync('docs/shots/g41', { recursive: true });
  // LEAD: G41_VP=2 runs only the third size (844x390) so one failing size can be reproduced in minutes, not 17
  const sizes = process.env.G41_VP ? [VIEWPORTS[Number(process.env.G41_VP)]!] : process.env.G41_ONE ? VIEWPORTS.slice(0, 1) : VIEWPORTS;
  for (const vp of sizes) {
    const tag = `${vp.width}x${vp.height}`;
    const { browser, page, cdp } = await launch(vp);
    await page.evaluate(() => { document.getElementById('tutSkip')?.click(); setInterval(() => document.querySelectorAll('.q1-scene,.q1-foot').forEach((e) => e.remove()), 150); });
    await page.waitForTimeout(800);
    for (const lg of ['en', 'ru']) {
      await page.evaluate(() => { const tf = (window as any).__tf; tf.command({ type: 'setChildMode', on: false }); tf.command({ type: 'setControls', leftHand: false }); });
      await page.waitForTimeout(500);
      const cur = (await page.evaluate(() => document.querySelector('[data-act="lang"]')!.textContent ?? '')).trim().toLowerCase();
      if (cur !== lg) { await tap(cdp, await centerOf(page, '[data-act="lang"]'), 70); await page.waitForTimeout(500); }
      for (const mode of process.env.G41_MODES ? MODES.filter((m) => process.env.G41_MODES!.split(',').includes(m.id)) : process.env.G41_ONE ? MODES.slice(0, 2) : MODES) {
        const rec = (check: string, ok: boolean, note?: string) => { rows.push({ vp: tag, lang: lg, mode: mode.id, check, status: ok ? 'PASS' : 'FAIL', note }); console.log(`${ok ? 'PASS' : 'FAIL'} ${tag} ${lg} ${mode.id} ${check}${note ? ' :: ' + note : ''}`); };
        await page.evaluate((m) => {
          const tf = (window as any).__tf; tf.command({ type: 'openPanel', panel: null }); tf.goVillageCenter('lakeside');
          tf.command({ type: 'setControls', leftHand: m.left }); tf.command({ type: 'setChildMode', on: m.kid });
          tf.game.state.inventory = ['wood', 'stone', 'meat', 'fiber', 'hide', 'scrap'].map((id) => ({ id, qty: 30 }));
        }, mode);
        await page.waitForTimeout(900);

        const hud = await page.evaluate(() => {
          const vw = innerWidth, vh = innerHeight; const out: string[] = [];
          const els = [...document.querySelectorAll<HTMLElement>('[data-act], .orb[data-btn], #hotbar > *')].filter((e) => { const r = e.getBoundingClientRect(); const cs = getComputedStyle(e); return r.width > 0 && r.height > 0 && cs.visibility !== 'hidden' && cs.display !== 'none' && cs.pointerEvents !== 'none'; });
          const name = (e: HTMLElement) => e.dataset.act ? `act:${e.dataset.act}` : e.dataset.btn ? `orb:${e.dataset.btn}` : `hotbar:${[...e.parentElement!.children].indexOf(e)}`;
          for (const e of els) {
            const r = e.getBoundingClientRect(); const t = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
            if (r.left < -1 || r.top < -1 || r.right > vw + 1 || r.bottom > vh + 1) out.push(`${name(e)} off-screen ${[r.left, r.top, r.right, r.bottom].map(Math.round)}`);
            else if (!t || !(t === e || e.contains(t) || t.contains(e))) out.push(`${name(e)} covered by ${(t as HTMLElement | null)?.className || t?.tagName}`);
          }
          for (let i = 0; i < els.length; i++) for (let j = i + 1; j < els.length; j++) {
            if (els[i].contains(els[j]) || els[j].contains(els[i])) continue;
            const a = els[i].getBoundingClientRect(), b = els[j].getBoundingClientRect();
            const w = Math.min(a.right, b.right) - Math.max(a.left, b.left), h = Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top);
            const round = (e: HTMLElement, r: DOMRect) => Math.abs(r.width - r.height) < 2 && parseFloat(getComputedStyle(e).borderTopLeftRadius) >= r.width / 2 - 1;
            if (round(els[i], a) && round(els[j], b)) {
              const d = Math.hypot(a.left + a.width / 2 - (b.left + b.width / 2), a.top + a.height / 2 - (b.top + b.height / 2));
              if (d < a.width / 2 + b.width / 2 - 3) out.push(`${name(els[i])} overlaps ${name(els[j])} circles by ${Math.round(a.width / 2 + b.width / 2 - d)}px`);
              continue;
            }
            if (w > 3 && h > 3) out.push(`${name(els[i])} overlaps ${name(els[j])} ${Math.round(w)}x${Math.round(h)}`);
          }
          return { out, n: els.length };
        });
        rec(`HUD controls (${hud.n}) on screen, topmost, no overlap`, hud.out.length === 0, hud.out.slice(0, 5).join('; '));
        await page.screenshot({ path: `docs/shots/g41/${tag}-${lg}-${mode.id}.png` });

        for (const act of ['bag', 'craft', 'menu']) {
          await tap(cdp, await centerOf(page, `[data-act="${act}"]`), 70);
          await page.waitForTimeout(700);
          const open = await page.evaluate(() => (window as any).__tf.game.state.panel);
          rec(`real tap ${act} opens a window`, open !== null, String(open));
          if (open === null) continue;
          const closeSel = await page.evaluate(() => { const c = document.querySelector('#panel .pn-x, #panel [data-x], #menu [data-x], #menu .pn-x, .cm-close, [data-hdone]') as HTMLElement | null; if (!c) return null; c.scrollIntoView({ block: 'nearest' }); return c.matches('.pn-x') ? '#panel .pn-x' : c.matches('[data-x]') ? '[data-x]' : c.matches('.cm-close') ? '.cm-close' : '[data-hdone]'; });
          if (!closeSel) { rec(`${act} has a close control`, false); await page.evaluate(() => (window as any).__tf.command({ type: 'openPanel', panel: null })); continue; }
          await settled(page, closeSel);
          await tap(cdp, await centerOf(page, closeSel), 70);
          await page.waitForTimeout(600);
          const closed = await page.evaluate(() => (window as any).__tf.game.state.panel);
          rec(`real tap on ${act} close closes it`, closed === null, String(closed));
          if (closed !== null) { await page.evaluate(() => (window as any).__tf.command({ type: 'openPanel', panel: null })); continue; }
          if (mode.kid) {
            const next = act === 'bag' ? 'craft' : 'bag';
            await tap(cdp, await centerOf(page, `[data-act="${next}"]`), 70);
            await page.waitForTimeout(600);
            const o2 = await page.evaluate(() => (window as any).__tf.game.state.panel);
            rec(`${next} answers right after ${act} close (lang chip is hidden in child mode)`, o2 !== null, String(o2));
            await page.evaluate(() => (window as any).__tf.command({ type: 'openPanel', panel: null }));
            continue;
          }
          const before = (await page.evaluate(() => document.querySelector('[data-act="lang"]')!.textContent ?? '')).trim();
          await tap(cdp, await centerOf(page, '[data-act="lang"]'), 70);
          await page.waitForTimeout(500);
          const after = (await page.evaluate(() => document.querySelector('[data-act="lang"]')!.textContent ?? '')).trim();
          rec(`lang chip answers right after ${act} close`, before !== after, `${before} -> ${after}`);
          await tap(cdp, await centerOf(page, '[data-act="lang"]'), 70);
          await page.waitForTimeout(500);
        }

        const startX = mode.left ? vp.width * 0.82 : vp.width * 0.18, y0 = vp.height * 0.7;
        const pos = () => page.evaluate(() => { const p = (window as any).__tf.game.state.player.position; return { x: p.x, z: p.z }; });
        const p0 = await pos();
        await swipe(cdp, { x: startX, y: y0 }, { x: startX, y: y0 - 90 }, 12);
        await page.evaluate(() => new Promise((r) => setTimeout(r, 1)));
        const p1 = await pos();
        const moved = Math.hypot(p1.x - p0.x, p1.z - p0.z);
        rec(`real swipe in the ${mode.left ? 'right' : 'left'} movement zone moves the player`, moved > 0.15, `moved ${moved.toFixed(2)} m`);

        const slots = await page.evaluate(() => [...document.querySelectorAll<HTMLElement>('#hotbar > *')].filter((e) => e.getBoundingClientRect().width > 0).length);
        let hit = 0;
        for (let i = 0; i < slots; i++) {
          const before = await page.evaluate(() => JSON.stringify((window as any).__tf.game.state.activeId ?? (window as any).__tf.game.state.hotbarIndex ?? null));
          const c = await page.evaluate((k) => { const e = document.querySelectorAll<HTMLElement>('#hotbar > *')[k]; const r = e.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; }, i);
          await tap(cdp, c, 70);
          await page.waitForTimeout(150);
          const sel = await page.evaluate((k) => { const e = document.querySelectorAll<HTMLElement>('#hotbar > *')[k]; return e.classList.contains('on') || e.classList.contains('active') || e.classList.contains('sel'); }, i);
          if (sel) hit++;
          void before;
        }
        rec(`real tap on each hotbar slot selects it (${slots} slots)`, slots > 0 && hit === slots, `${hit}/${slots}`);
        await page.evaluate(() => (window as any).__tf.command({ type: 'openPanel', panel: null }));
      }
    }
    await browser.close();
  }
  mkdirSync('docs/qa', { recursive: true });
  if (!process.env.G41_ONE && !process.env.G41_VP && !process.env.G41_MODES) writeFileSync('docs/qa/g41-layout-modes.json', JSON.stringify({ rows }, null, 2));
});
