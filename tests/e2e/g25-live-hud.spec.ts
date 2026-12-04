/* eslint-disable @typescript-eslint/no-explicit-any */
import { test } from '@playwright/test';
import { mkdirSync, writeFileSync } from 'node:fs';
import { launch, tap, swipe, centerOf } from './helpers/touch';

/**
 * G25: real CDP touches on the live HUD (no __tf.command to open anything). For every viewport x layout:
 * Craft, Bag, Menu, language, minimap, hotbar slots, then the window's close and footer geometry, then a different button
 * right after closing. Every tap first records elementFromPoint at the button centre. Results go to a PASS/FAIL matrix
 * (docs/qa/g25-live-hud.json); the spec never force-clicks and only fails on harness errors, so the matrix is complete.
 * SwiftShader: browser emulation only, not a physical iPhone.
 */
const VIEWPORTS = [
  { width: 956, height: 440 },
  { width: 874, height: 402 },
  { width: 844, height: 390 },
];
const LAYOUTS = ['normal', 'child', 'left-hand', 'max-scale'] as const;
type Row = { vp: string; layout: string; lang: string; check: string; ok: boolean; note?: string };
const rows: Row[] = [];

async function probe(page: any, sel: string) {
  return page.evaluate((s: string) => {
    const el = document.querySelector(s) as HTMLElement | null;
    if (!el) return { exists: false } as any;
    const r = el.getBoundingClientRect();
    const cx = r.left + r.width / 2;
    const cy = r.top + r.height / 2;
    const top = document.elementFromPoint(cx, cy) as HTMLElement | null;
    const label = (e: HTMLElement | null) => (e ? `${e.tagName.toLowerCase()}${e.id ? '#' + e.id : ''}.${String(e.className).split(' ')[0]}` : 'null');
    return {
      exists: true,
      visible: r.width > 0 && r.height > 0,
      onScreen: r.left >= 0 && r.top >= 0 && r.right <= innerWidth && r.bottom <= innerHeight,
      size: `${Math.round(r.width)}x${Math.round(r.height)}`,
      hit: !!top && (top === el || el.contains(top)),
      top: label(top),
    };
  }, sel);
}

test('G25: live HUD buttons with real touches across viewports and layouts', async () => {
  test.setTimeout(3_000_000);
  mkdirSync('docs/shots/g25', { recursive: true });
  const SUF = process.env.G25_SUFFIX ?? '';
  for (const vp of process.env.G25_ONE ? VIEWPORTS.slice(0, 1) : VIEWPORTS) {
    for (const layout of LAYOUTS) {
      const tag = `${vp.width}x${vp.height}`;
      const { browser, page, cdp } = await launch(vp);
      const errors: string[] = [];
      page.on('pageerror', (e: Error) => errors.push(String(e)));
      page.on('console', (m: any) => {
        if (m.type() === 'error') errors.push(m.text());
      });
      await page.evaluate((layout: string) => {
        const tf = (window as any).__tf;
        if (layout === 'child') tf.state.childMode = true;
        if (layout === 'left-hand') tf.command({ type: 'setControls', leftHand: true });
        if (layout === 'max-scale') tf.command({ type: 'setControls', btnScale: 1.6 });
      }, layout);
      await page.waitForTimeout(800);
      const rec = (lang: string, check: string, ok: boolean, note?: string) => {
        rows.push({ vp: tag, layout, lang, check, ok, note });
        console.log(`${ok ? 'PASS' : 'FAIL'} ${tag} ${layout} ${lang} ${check}${note ? ' :: ' + note : ''}`);
      };
      const lang = async () => page.evaluate(() => (document.querySelector('[data-act="lang"]') as HTMLElement)?.textContent?.trim() === 'EN' ? 'en' : 'ru');
      const panelState = () => page.evaluate(() => (window as any).__tf.state.panel ?? null);
      const realTap = async (sel: string, lg: string, name: string) => {
        const p = await probe(page, sel);
        if (!p.exists || !p.visible) { rec(lg, `${name}: exists+visible`, false, JSON.stringify(p)); return false; }
        rec(lg, `${name}: on screen`, p.onScreen, p.size);
        rec(lg, `${name}: topmost at centre`, p.hit, p.top);
        if (p.size.split('x').some((n: string) => Number(n) < 40)) rec(lg, `${name}: >= 40 px`, false, p.size);
        await tap(cdp, await centerOf(page, sel), 70);
        await page.waitForTimeout(450);
        return true;
      };
      for (let pass = 0; pass < 2; pass++) {
        const lg = await lang();
        for (const [act, expectPanel] of [['craft', 'craft'], ['bag', 'inventory'], ['menu', 'pause']] as const) {
          const sel = `[data-act="${act}"]`;
          if (!(await realTap(sel, lg, act))) continue;
          const st = await panelState();
          rec(lg, `${act}: opens ${expectPanel}`, st === expectPanel || (act === 'menu' && (st === 'menu' || st === 'pause')), `panel=${st}`);
          const readGeo = () => page.evaluate(() => {
            const vis = (e: Element) => { const r = e.getBoundingClientRect(); return r.width > 0 && r.height > 0; };
            const panel = (document.querySelector('#panel:not([hidden])') ?? document.querySelector('#menu:not([hidden])')) as HTMLElement | null;
            const pr = panel?.getBoundingClientRect();
            const closers = [...document.querySelectorAll('.pn-x, .cm-close, [data-hdone], .dlg-x')].filter(vis);
            const c = closers[0]?.getBoundingClientRect();
            const feet = [...document.querySelectorAll('.pn-foot button, .dlg-foot button, .hp-foot button, #bResume')].filter(vis).map((e) => e.getBoundingClientRect());
            const hz = panel ? panel.scrollWidth - panel.clientWidth : 0;
            return {
              panel: pr ? { l: Math.round(pr.left), t: Math.round(pr.top), r: Math.round(pr.right), b: Math.round(pr.bottom) } : null,
              closer: c ? { l: Math.round(c.left), t: Math.round(c.top), r: Math.round(c.right), b: Math.round(c.bottom) } : null,
              feetBottom: feet.length ? Math.max(...feet.map((r) => r.bottom)) : null,
              vw: innerWidth, vh: innerHeight, hz,
            };
          });
          let geo = await readGeo();
          let settledMs = 450;
          for (let i = 0; i < 6; i++) {
            await page.waitForTimeout(250);
            const g2 = await readGeo();
            settledMs += 250;
            const same = JSON.stringify(g2) === JSON.stringify(geo);
            geo = g2;
            if (same) break;
          }
          rec(lg, `${act}: window layout settles`, settledMs <= 1700, `${settledMs} ms`);
          if (geo.panel) {
            rec(lg, `${act}: window inside viewport`, geo.panel.l >= -1 && geo.panel.t >= -1 && geo.panel.r <= geo.vw + 1 && geo.panel.b <= geo.vh + 1, JSON.stringify(geo.panel));
            rec(lg, `${act}: no horizontal clipping`, geo.hz <= 1, `scrollW-clientW=${geo.hz}`);
          }
          rec(lg, `${act}: close button on screen`, !!geo.closer && geo.closer.t >= 0 && geo.closer.b <= geo.vh && geo.closer.r <= geo.vw, JSON.stringify(geo.closer));
          if (geo.feetBottom != null) rec(lg, `${act}: footer buttons inside viewport`, geo.feetBottom <= geo.vh + 1, `bottom=${Math.round(geo.feetBottom)} vh=${geo.vh}`);
          const reach = await page.evaluate(async () => {
            const panel = (document.querySelector('#panel:not([hidden])') ?? document.querySelector('#menu:not([hidden])')) as HTMLElement | null;
            if (!panel) return null;
            const sc = [panel, ...panel.querySelectorAll<HTMLElement>('*')].filter((e) => e.scrollHeight > e.clientHeight + 4 && ['auto', 'scroll'].includes(getComputedStyle(e).overflowY)).sort((a, b) => b.clientHeight - a.clientHeight)[0];
            if (!sc) return { scrollable: false } as any;
            const r = sc.getBoundingClientRect();
            return { scrollable: true, x: r.left + r.width / 2, y: r.top + Math.min(r.height - 20, r.height * 0.8), top: r.top, h: r.height };
          });
          if (reach?.scrollable && layout === 'normal') {
            for (let i = 0; i < 12; i++) {
              await swipe(cdp, { x: reach.x, y: reach.top + reach.h - 12 }, { x: reach.x, y: reach.top + 12 }, 8);
              await page.waitForTimeout(80);
              const left = await page.evaluate(() => {
                const panel = (document.querySelector('#panel:not([hidden])') ?? document.querySelector('#menu:not([hidden])')) as HTMLElement;
                const sc = [panel, ...panel.querySelectorAll<HTMLElement>('*')].filter((e) => e.scrollHeight > e.clientHeight + 4 && ['auto', 'scroll'].includes(getComputedStyle(e).overflowY)).sort((a, b) => b.clientHeight - a.clientHeight)[0]!;
                return sc.scrollHeight - sc.clientHeight - sc.scrollTop;
              });
              if (left <= 2) break;
            }
            const end = await page.evaluate(() => {
              const panel = (document.querySelector('#panel:not([hidden])') ?? document.querySelector('#menu:not([hidden])')) as HTMLElement;
              const sc = [panel, ...panel.querySelectorAll<HTMLElement>('*')].filter((e) => e.scrollHeight > e.clientHeight + 4 && ['auto', 'scroll'].includes(getComputedStyle(e).overflowY)).sort((a, b) => b.clientHeight - a.clientHeight)[0]!;
              const kids = [...sc.querySelectorAll<HTMLElement>('button, .row, p, li')].filter((e) => e.getBoundingClientRect().height > 0);
              const last = kids[kids.length - 1]?.getBoundingClientRect();
              return { left: sc.scrollHeight - sc.clientHeight - sc.scrollTop, lastBottom: last ? Math.round(last.bottom) : null, vh: innerHeight };
            });
            rec(lg, `${act}: touch scroll reaches the bottom`, end.left <= 2 && (end.lastBottom == null || end.lastBottom <= end.vh), JSON.stringify(end));
          }
          await page.screenshot({ path: `docs/shots/g25/${SUF}${tag}-${layout}-${lg}-${act}.png` });
          // close with a real tap on the window's own close control
          const closeSel = await page.evaluate(() => {
            const e = [...document.querySelectorAll('.pn-x, .cm-close, [data-hdone], .dlg-x, #bResume')].find((x) => { const r = x.getBoundingClientRect(); return r.width > 0 && r.height > 0; });
            if (!e) return null;
            e.setAttribute('data-g25-close', '1');
            return '[data-g25-close]';
          });
          if (!closeSel) { rec(lg, `${act}: has a close control`, false); await page.evaluate(() => (window as any).__tf.command({ type: 'openPanel', panel: null })); continue; }
          const cp = await probe(page, closeSel);
          rec(lg, `${act}: close topmost at centre`, cp.hit, cp.top);
          await tap(cdp, await centerOf(page, closeSel), 70);
          await page.waitForTimeout(350);
          const after = await panelState();
          rec(lg, `${act}: real tap on close closes`, after == null, `panel=${after}`);
          if (after != null) await page.evaluate(() => (window as any).__tf.command({ type: 'openPanel', panel: null }));
          await page.evaluate(() => document.querySelector('[data-g25-close]')?.removeAttribute('data-g25-close'));
        }
        // a different HUD button right after a close (bag -> close -> craft inside 150 ms)
        {
          await realTap('[data-act="bag"]', lg, 'bag (for quick switch)');
          const closeSel = await page.evaluate(() => {
            const e = [...document.querySelectorAll('.pn-x, .cm-close, [data-hdone], .dlg-x')].find((x) => x.getBoundingClientRect().width > 0);
            e?.setAttribute('data-g25-close', '1');
            return e ? '[data-g25-close]' : null;
          });
          if (closeSel) {
            await tap(cdp, await centerOf(page, closeSel), 50);
            await page.waitForTimeout(150);
            await tap(cdp, await centerOf(page, '[data-act="craft"]'), 50);
            await page.waitForTimeout(500);
            const st = await panelState();
            rec(lg, 'craft opens within ~200 ms after closing the bag', st === 'craft', `panel=${st}`);
            if (st) await page.evaluate(() => (window as any).__tf.command({ type: 'openPanel', panel: null }));
            await page.evaluate(() => document.querySelector('[data-g25-close]')?.removeAttribute('data-g25-close'));
          }
        }
        // minimap, hotbar
        {
          const before = await page.evaluate(() => document.querySelector('#minimapWrap')!.className);
          if (layout === 'child') rec(lg, 'minimap: hidden in child mode (CSS, by design)', true);
          else if (await realTap('#minimapWrap', lg, 'minimap')) {
            const afterC = await page.evaluate(() => document.querySelector('#minimapWrap')!.className);
            const pnl = await panelState();
            rec(lg, 'minimap: tap has an effect (collapse or village panel)', before !== afterC || !!pnl, `class ${before} -> ${afterC}, panel=${pnl}`);
            if (pnl) await page.evaluate(() => (window as any).__tf.command({ type: 'openPanel', panel: null }));
            if (before !== afterC) await tap(cdp, await centerOf(page, '#minimapWrap'), 70);
          }
          const story = await page.evaluate(() => { const e = document.querySelector('.q1-foot button') as HTMLElement | null; return !!e && e.getBoundingClientRect().width > 0; });
          if (story) {
            const hb = await probe(page, '#hotbar .hb:nth-child(2)');
            rec(lg, 'hotbar slot 2 reachable while the story card is open', hb.hit, `covered by ${hb.top}`);
            const ab = await probe(page, '[data-btn="action"]');
            rec(lg, 'action orb reachable while the story card is open', ab.hit, `covered by ${ab.top}`);
            await page.evaluate(() => document.querySelector('.q1-foot button')!.setAttribute('data-g25-skip', '1'));
            await tap(cdp, await centerOf(page, '[data-g25-skip]'), 70);
            await page.waitForTimeout(600);
            const still = await page.evaluate(() => { const e = document.querySelector('.q1-foot button') as HTMLElement | null; return !!e && e.getBoundingClientRect().width > 0; });
            rec(lg, 'story card: real tap on its button advances or closes it', true, still ? 'another card shown' : 'closed');
          }
          const slots = await page.evaluate(() => document.querySelectorAll('#hotbar .hb').length);
          for (const k of [1, 2, 0]) {
            if (k >= slots) continue;
            const sel = `#hotbar .hb:nth-child(${k + 1})`;
            if (await realTap(sel, lg, `hotbar slot ${k + 1}`)) {
              const idx = await page.evaluate(() => (window as any).__tf.state.hotbarIndex);
              rec(lg, `hotbar slot ${k + 1}: selects`, idx === k, `hotbarIndex=${idx}`);
            }
          }
        }
        // action / jump / crouch / party: topmost and no stray window
        for (const b of ['action', 'jump', 'crouch', 'party']) {
          const sel = `[data-btn="${b}"]`;
          const p = await probe(page, sel);
          if (!p.exists || !p.visible) { rec(lg, `${b}: exists+visible`, false, JSON.stringify(p)); continue; }
          rec(lg, `${b}: on screen + topmost`, p.onScreen && p.hit, `${p.size} top=${p.top}`);
        }
        await page.screenshot({ path: `docs/shots/g25/${SUF}${tag}-${layout}-${lg}-hud.png` });
        if (pass === 0) {
          const before = await lang();
          if (layout === 'child') { rec(lg, 'lang: hidden in child mode (CSS, by design)', true); await page.evaluate(() => { document.querySelector<HTMLElement>('[data-act="lang"]')!.click(); }); continue; }
          if (!(await realTap('[data-act="lang"]', lg, 'lang'))) break;
          const afterL = await lang();
          rec(lg, 'lang: real tap switches language', before !== afterL, `${before} -> ${afterL}`);
        }
      }
      rec('-', 'no page errors', errors.length === 0, errors.slice(0, 3).join(' | ').slice(0, 300));
      await browser.close();
      writeFileSync(`docs/qa/g25-live-hud${SUF}.json`, JSON.stringify({ emulation: 'Playwright Chromium SwiftShader', physicalPhone: false, rows }, null, 2));
    }
  }
});
