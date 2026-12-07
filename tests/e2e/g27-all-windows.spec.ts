import { test } from '@playwright/test';
import { mkdirSync, writeFileSync } from 'node:fs';
import { centerOf, launch, swipe, tap } from './helpers/touch';

/**
 * G27: every PanelId opened on the live client at the three phone viewports (EN + RU, normal layout).
 * Opening a panel uses the game's own openPanel command (most panels have no HUD button); everything under test is the real result:
 * window inside the viewport, no horizontal clipping, close control on screen and topmost, real-touch close, real-touch scroll to
 * the bottom with the footer still reachable. A panel the game refuses to open without world context is recorded BLOCKED.
 * Chromium + SwiftShader emulation, not a physical iPhone.
 */
const VIEWPORTS = [
  { width: 956, height: 440 },
  { width: 874, height: 402 },
  { width: 844, height: 390 },
];
const PANELS = [
  'inventory', 'craft', 'blueprints', 'build', 'journal', 'album', 'pause', 'menu', 'report', 'whatsnew', 'chat', 'parental', 'photo',
  'science', 'controls', 'minigames', 'village', 'craftmap', 'travel', 'away', 'skills', 'together', 'cart', 'market', 'exchange', 'hero', 'dialog',
];
type Row = { vp: string; lang: string; panel: string; check: string; status: 'PASS' | 'FAIL' | 'BLOCKED'; note?: string };
const rows: Row[] = [];

test('G27: all windows on phone viewports', async () => {
  test.setTimeout(3_000_000);
  mkdirSync('docs/shots/g27', { recursive: true });
  const vps = process.env.G27_VP ? [VIEWPORTS[Number(process.env.G27_VP)]] : process.env.G27_ONE ? VIEWPORTS.slice(0, 1) : VIEWPORTS;
  const SUF = process.env.G27_SUFFIX ?? '';
  for (const vp of vps) {
    const tag = `${vp.width}x${vp.height}`;
    const { browser, page, cdp } = await launch(vp);
    const errors: string[] = [];
    page.on('pageerror', (e) => errors.push(String(e).slice(0, 120)));
    await page.evaluate(() => {
      const st = (window as any).__tf.state;
      if (st.quests?.scenes) st.quests.scenes.length = 0;
      if (st.story) st.story.card = null;
      document.getElementById('tutSkip')?.click();
    });
    await page.waitForTimeout(1000);
    for (const lg of ['en', 'ru']) {
      const cur = (await page.evaluate(() => document.querySelector('[data-act="lang"]')!.textContent ?? '')).trim().toLowerCase();
      if (cur !== lg) {
        await tap(cdp, await centerOf(page, '[data-act="lang"]'), 70);
        await page.waitForTimeout(500);
      }
      for (const id of process.env.G27_PANELS ? process.env.G27_PANELS.split(',') : PANELS) {
        const rec = (check: string, ok: boolean, note?: string) => {
          rows.push({ vp: tag, lang: lg, panel: id, check, status: ok ? 'PASS' : 'FAIL', note });
          console.log(`${ok ? 'PASS' : 'FAIL'} ${tag} ${lg} ${id} ${check}${note ? ' :: ' + note : ''}`);
        };
        await page.evaluate(() => (window as any).__tf.command({ type: 'openPanel', panel: null }));
        await page.waitForTimeout(200);
        await page.evaluate((p) => (window as any).__tf.command({ type: 'openPanel', panel: p }), id);
        await page.waitForTimeout(700);
        const opened = await page.evaluate(() => (window as any).__tf.state.panel);
        if (opened !== id) {
          rows.push({ vp: tag, lang: lg, panel: id, check: 'opens', status: 'BLOCKED', note: `panel=${opened} (needs world context)` });
          console.log(`BLOCKED ${tag} ${lg} ${id} opens :: panel=${opened}`);
          continue;
        }
        const readGeo = () => page.evaluate(() => {
          const vis = (e: Element) => { const r = e.getBoundingClientRect(); return r.width > 0 && r.height > 0; };
          const panel = (document.querySelector('#panel:not([hidden])') ?? document.querySelector('#menu:not([hidden])') ?? document.querySelector('.dlg:not([hidden])')) as HTMLElement | null;
          const pr = panel?.getBoundingClientRect();
          const closers = [...document.querySelectorAll('.pn-x, .cm-close, [data-hdone], .dlg-x, #panel [data-x], #menu [data-x], #bResume')].filter(vis);
          const c = closers[0]?.getBoundingClientRect();
          const feet = [...document.querySelectorAll('.pn-foot button, .dlg-foot button, .hp-foot button, #bResume')].filter(vis).map((e) => e.getBoundingClientRect());
          return {
            panel: pr ? { l: Math.round(pr.left), t: Math.round(pr.top), r: Math.round(pr.right), b: Math.round(pr.bottom) } : null,
            closer: c ? { l: Math.round(c.left), t: Math.round(c.top), r: Math.round(c.right), b: Math.round(c.bottom) } : null,
            feetBottom: feet.length ? Math.max(...feet.map((r) => r.bottom)) : null,
            hz: panel ? panel.scrollWidth - panel.clientWidth : 0,
            vw: innerWidth, vh: innerHeight,
          };
        });
        let geo = await readGeo();
        for (let i = 0; i < 6; i++) {
          await page.waitForTimeout(250);
          const g2 = await readGeo();
          const same = JSON.stringify(g2) === JSON.stringify(geo);
          geo = g2;
          if (same) break;
        }
        if (geo.panel) {
          rec('window inside viewport', geo.panel.l >= -1 && geo.panel.t >= -1 && geo.panel.r <= geo.vw + 1 && geo.panel.b <= geo.vh + 1, JSON.stringify(geo.panel));
          rec('no horizontal clipping', geo.hz <= 1, `scrollW-clientW=${geo.hz}`);
        } else rec('window container found', false, 'no #panel/#menu/.dlg visible');
        // LEAD: 'menu' is the title menu (save export / load / Enter frontier): it has no close control by design, Enter frontier leaves it
        if (id !== 'menu') rec('close control on screen', !!geo.closer && geo.closer.t >= 0 && geo.closer.b <= geo.vh && geo.closer.r <= geo.vw && geo.closer.l >= 0, JSON.stringify(geo.closer));
        if (geo.feetBottom != null) rec('footer inside viewport', geo.feetBottom <= geo.vh + 1, `bottom=${Math.round(geo.feetBottom)} vh=${geo.vh}`);
        const sc = await page.evaluate(() => {
          const panel = (document.querySelector('#panel:not([hidden])') ?? document.querySelector('#menu:not([hidden])') ?? document.querySelector('.dlg:not([hidden])')) as HTMLElement | null;
          if (!panel) return null;
          const el = [panel, ...panel.querySelectorAll<HTMLElement>('*')].filter((e) => !['TEXTAREA', 'INPUT', 'PRE'].includes(e.tagName) && e.scrollHeight > e.clientHeight + 4 && ['auto', 'scroll'].includes(getComputedStyle(e).overflowY)).sort((a, b) => b.clientHeight - a.clientHeight)[0];
          if (!el) return { scrollable: false };
          el.setAttribute('data-g27-sc', '1');
          (window as any).__g27sc = `${el.tagName}#${el.id}.${String(el.className).split(' ')[0]} sh=${el.scrollHeight} ch=${el.clientHeight}`;
          const r = el.getBoundingClientRect();
          return { scrollable: true, x: r.left + r.width / 2, top: r.top, h: r.height };
        });
        if (sc && (sc as any).scrollable) {
          const s = sc as { x: number; top: number; h: number };
          for (let i = 0; i < 14; i++) {
            await swipe(cdp, { x: s.x, y: s.top + s.h - 12 }, { x: s.x, y: s.top + 12 }, 8);
            await page.waitForTimeout(80);
            const left = await page.evaluate(() => { const e = document.querySelector('[data-g27-sc]') as HTMLElement; return e.scrollHeight - e.clientHeight - e.scrollTop; });
            if (left <= 2) break;
          }
          const left = await page.evaluate(() => { const e = document.querySelector('[data-g27-sc]') as HTMLElement; return e.scrollHeight - e.clientHeight - e.scrollTop; });
          rec('touch scroll reaches the bottom', left <= 2, `left=${Math.round(left)} scroller=${await page.evaluate(() => (window as any).__g27sc)}`);
          await page.evaluate(() => document.querySelector('[data-g27-sc]')?.removeAttribute('data-g27-sc'));
        }
        await page.screenshot({ path: `docs/shots/g27/${SUF}${tag}-${lg}-${id}.png` });
        const closeSel = await page.evaluate(() => {
          const e = [...document.querySelectorAll('.pn-x, .cm-close, [data-hdone], .dlg-x, #panel [data-x], #menu [data-x], #bResume')].find((x) => { const r = x.getBoundingClientRect(); return r.width > 0 && r.height > 0; });
          if (!e) return null;
          e.setAttribute('data-g27-close', '1');
          return '[data-g27-close]';
        });
        if (!closeSel) { if (id !== 'menu') rec('has a close control', false); continue; }
        const hit = await page.evaluate((s) => {
          const el = document.querySelector(s) as HTMLElement; const r = el.getBoundingClientRect();
          const t = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
          const nm = (e: Element | null) => (e ? `${e.tagName.toLowerCase()}${e.id ? '#' + e.id : ''}.${String(e.className).split(' ')[0]}"${(e.textContent ?? '').trim().slice(0, 10)}"` : 'nothing');
          return { ok: !!t && (t === el || el.contains(t)), note: `close=${nm(el)} top=${nm(t)}` };
        }, closeSel);
        rec('close topmost at centre', hit.ok, hit.note);
        await tap(cdp, await centerOf(page, closeSel), 70);
        await page.waitForTimeout(400);
        const after = await page.evaluate(() => (window as any).__tf.state.panel);
        rec('real tap on close closes', after == null, `panel=${after}`);
        await page.evaluate(() => document.querySelector('[data-g27-close]')?.removeAttribute('data-g27-close'));
      }
    }
    rows.push({ vp: tag, lang: '-', panel: '-', check: 'no page errors', status: errors.length ? 'FAIL' : 'PASS', note: errors.join(' | ') });
    await browser.close();
    writeFileSync(`docs/qa/g27-all-windows${SUF}${process.env.G27_VP ? '-vp' + process.env.G27_VP : ''}.json`, JSON.stringify({ emulation: 'Playwright Chromium SwiftShader', physicalPhone: false, rows }, null, 2));
  }
});
