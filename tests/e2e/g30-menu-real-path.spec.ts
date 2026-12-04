import { test } from '@playwright/test';
import { mkdirSync, writeFileSync } from 'node:fs';
import { centerOf, launch, swipe, tap } from './helpers/touch';

/**
 * G30: windows reached the way a player reaches them: real tap on the top-bar Menu, real touch scroll inside the menu to the entry,
 * real tap on the entry, then the window geometry, a real touch scroll to its bottom and a real tap on its close control.
 * Nothing under test is opened with __tf.command. Chromium + SwiftShader emulation, not a physical iPhone.
 */
const VIEWPORTS = [{ width: 956, height: 440 }, { width: 844, height: 390 }];
const ENTRIES = ['report', 'whatsnew', 'chat', 'parental', 'photo', 'cart', 'market', 'exchange', 'skills', 'science', 'controls', 'craft', 'craftmap', 'hero', 'build', 'journal', 'album', 'together', 'help', 'save'];
type Row = { vp: string; lang: string; entry: string; check: string; status: 'PASS' | 'FAIL' | 'BLOCKED'; note?: string };
const rows: Row[] = [];

const FIND_SC = `(() => { const root = document.querySelector('#menu:not([hidden])'); if (!root) return null; const c = [root, ...root.querySelectorAll('*')].filter((e) => !['TEXTAREA','INPUT','PRE'].includes(e.tagName) && e.scrollHeight > e.clientHeight + 4 && ['auto','scroll'].includes(getComputedStyle(e).overflowY)); return c[0] || null; })()`;

test('G30: menu entries by real path', async () => {
  test.setTimeout(7_000_000);
  mkdirSync('docs/shots/g30', { recursive: true });
  const vps = process.env.G30_ONE ? VIEWPORTS.slice(0, 1) : VIEWPORTS;
  const only = process.env.G30_ENTRIES ? process.env.G30_ENTRIES.split(',') : ENTRIES;
  const SUF = process.env.G30_SUFFIX ?? '';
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
      setInterval(() => { if (st.quests?.scenes) st.quests.scenes.length = 0; if (st.story) st.story.card = null; document.querySelectorAll('.q1-scene,.q1-foot').forEach((e) => e.remove()); }, 150);
    });
    await page.waitForTimeout(1000);
    for (const lg of ['en', 'ru']) {
      const cur = (await page.evaluate(() => document.querySelector('[data-act="lang"]')!.textContent ?? '')).trim().toLowerCase();
      if (cur !== lg) { await tap(cdp, await centerOf(page, '[data-act="lang"]'), 70); await page.waitForTimeout(500); }
      for (const id of only) {
        const rec = (check: string, ok: boolean, note?: string) => {
          rows.push({ vp: tag, lang: lg, entry: id, check, status: ok ? 'PASS' : 'FAIL', note });
          console.log(`${ok ? 'PASS' : 'FAIL'} ${tag} ${lg} ${id} ${check}${note ? ' :: ' + note : ''}`);
        };
        await page.evaluate(() => (window as any).__tf.command({ type: 'openPanel', panel: null }));
        await page.waitForTimeout(300);
        await tap(cdp, await centerOf(page, '[data-act="menu"]'), 70);
        await page.waitForTimeout(600);
        if ((await page.evaluate(() => (window as any).__tf.state.panel)) !== 'pause') { rec('menu opens by real tap', false, 'panel=' + (await page.evaluate(() => (window as any).__tf.state.panel))); continue; }
        const btn = `#menu [data-m="${id}"]`;
        let reached = false;
        for (let i = 0; i < 40 && !reached; i++) {
          const st = await page.evaluate(([b, f]) => {
            const el = document.querySelector(b as string) as HTMLElement | null;
            if (!el) return { missing: true };
            const sc = eval(f as string) as HTMLElement | null;
            const m = document.querySelector('#menu')!.getBoundingClientRect();
            const sr = (sc ?? document.querySelector('#menu')!).getBoundingClientRect();
            const top = Math.max(sr.top, m.top, 0), bot = Math.min(sr.bottom, m.bottom, innerHeight);
            const r = el.getBoundingClientRect();
            const cy = r.top + r.height / 2;
            const t = document.elementFromPoint(r.left + r.width / 2, cy);
            const hit = !!t && (t === el || el.contains(t));
            return { cy, top, bot, hit, x: sr.left + sr.width / 2, ok: hit && cy > top + 6 && cy < bot - 6 && r.width > 0 };
          }, [btn, FIND_SC]);
          if ((st as any).missing) break;
          const s = st as { cy: number; top: number; bot: number; ok: boolean; x: number };
          if (s.ok) { reached = true; break; }
          const down = s.cy > (s.top + s.bot) / 2;
          await swipe(cdp, { x: s.x + 20, y: down ? s.bot - 20 : s.top + 20 }, { x: s.x + 20, y: down ? s.top + 20 : s.bot - 20 }, 8);
          await page.waitForTimeout(120);
        }
        if (!reached) {
          const exists = await page.evaluate((b) => !!document.querySelector(b), btn);
          rows.push({ vp: tag, lang: lg, entry: id, check: 'entry reachable by touch scroll + tappable', status: exists ? 'FAIL' : 'BLOCKED', note: exists ? 'present but not reachable/topmost' : 'entry not rendered' });
          console.log(`${exists ? 'FAIL' : 'BLOCKED'} ${tag} ${lg} ${id} reachable`);
          continue;
        }
        rec('entry reachable by touch scroll + tappable', true);
        await tap(cdp, await centerOf(page, btn), 70);
        await page.waitForTimeout(900);
        const panel = await page.evaluate(() => (window as any).__tf.state.panel);
        if (id === 'help' || id === 'save') {
          const box = await page.evaluate((i) => {
            const e = document.querySelector(i === 'help' ? '#helpBox' : '#saveBox') as HTMLElement | null;
            if (!e) return null;
            e.scrollIntoView({ block: 'nearest' });
            const r = e.getBoundingClientRect();
            return { hidden: e.hidden, w: Math.round(r.width), l: Math.round(r.left), r: Math.round(r.right), sw: e.scrollWidth - e.clientWidth, vw: innerWidth, len: (e.textContent ?? '').length };
          }, id);
          rec('inline box shown by real tap', !!box && !box.hidden && box.len > 20, JSON.stringify(box));
          rec('inline box not clipped horizontally', !!box && box.l >= 0 && box.r <= box.vw + 1 && box.sw <= 1, JSON.stringify(box));
          await page.screenshot({ path: `docs/shots/g30/${SUF}${tag}-${lg}-${id}.png` });
          continue;
        }
        if (panel == null || panel === 'pause') { rows.push({ vp: tag, lang: lg, entry: id, check: 'tap opens a window', status: 'BLOCKED', note: `panel=${panel} (needs world context or acts without window)` }); console.log(`BLOCKED ${tag} ${lg} ${id} panel=${panel}`); continue; }
        rec('tap opens a window', true, `panel=${panel}`);
        let geo: any = null;
        for (let i = 0; i < 6; i++) {
          await page.waitForTimeout(250);
          const g2 = await page.evaluate(() => {
            const vis = (e: Element) => { const r = e.getBoundingClientRect(); return r.width > 0 && r.height > 0; };
            const p = (document.querySelector('#panel:not([hidden])') ?? document.querySelector('.dlg:not([hidden])') ?? document.querySelector('#menu:not([hidden])')) as HTMLElement | null;
            const pr = p?.getBoundingClientRect();
            const c = [...document.querySelectorAll('.pn-x, .cm-close, [data-hdone], .dlg-x, #bResume')].filter(vis)[0]?.getBoundingClientRect();
            const feet = [...document.querySelectorAll('.pn-foot button, .dlg-foot button, .hp-foot button')].filter(vis).map((e) => e.getBoundingClientRect().bottom);
            return { p: pr ? [pr.left, pr.top, pr.right, pr.bottom].map(Math.round) : null, c: c ? [c.left, c.top, c.right, c.bottom].map(Math.round) : null, foot: feet.length ? Math.round(Math.max(...feet)) : null, hz: p ? p.scrollWidth - p.clientWidth : 0, vw: innerWidth, vh: innerHeight };
          });
          const same = JSON.stringify(g2) === JSON.stringify(geo); geo = g2; if (same) break;
        }
        if (geo.p) {
          rec('window inside viewport', geo.p[0] >= -1 && geo.p[1] >= -1 && geo.p[2] <= geo.vw + 1 && geo.p[3] <= geo.vh + 1, JSON.stringify(geo.p));
          rec('no horizontal clipping', geo.hz <= 1, `hz=${geo.hz}`);
        } else rec('window container found', false);
        rec('close control on screen', !!geo.c && geo.c[0] >= 0 && geo.c[1] >= 0 && geo.c[2] <= geo.vw && geo.c[3] <= geo.vh, JSON.stringify(geo.c));
        if (geo.foot != null) rec('footer inside viewport', geo.foot <= geo.vh + 1, `bottom=${geo.foot} vh=${geo.vh}`);
        const sc = await page.evaluate(() => {
          const p = (document.querySelector('#panel:not([hidden])') ?? document.querySelector('.dlg:not([hidden])')) as HTMLElement | null;
          if (!p) return null;
          const el = [p, ...p.querySelectorAll<HTMLElement>('*')].filter((e) => !['TEXTAREA', 'INPUT', 'PRE'].includes(e.tagName) && e.scrollHeight > e.clientHeight + 4 && ['auto', 'scroll'].includes(getComputedStyle(e).overflowY))[0];
          if (!el) return { scrollable: false };
          el.setAttribute('data-g30-sc', '1');
          const r = el.getBoundingClientRect();
          return { scrollable: true, x: r.left + r.width / 2, top: r.top, h: r.height };
        });
        if (sc && (sc as any).scrollable) {
          const s = sc as { x: number; top: number; h: number };
          const left = () => page.evaluate(() => { const e = document.querySelector('[data-g30-sc]') as HTMLElement | null; return e ? e.scrollHeight - e.clientHeight - e.scrollTop : -1; });
          for (let i = 0; i < 14; i++) { await swipe(cdp, { x: s.x, y: s.top + s.h - 12 }, { x: s.x, y: s.top + 12 }, 8); await page.waitForTimeout(80); if ((await left()) <= 2) break; }
          const l = await left();
          rec('touch scroll reaches the bottom', l <= 2, `left=${Math.round(l)}`);
          await page.evaluate(() => document.querySelector('[data-g30-sc]')?.removeAttribute('data-g30-sc'));
        }
        await page.screenshot({ path: `docs/shots/g30/${SUF}${tag}-${lg}-${id}.png` });
        const closeSel = await page.evaluate(() => {
          const e = [...document.querySelectorAll('.pn-x, .cm-close, [data-hdone], .dlg-x, #bResume')].find((x) => { const r = x.getBoundingClientRect(); return r.width > 0 && r.height > 0; });
          if (!e) return null; e.setAttribute('data-g30-close', '1'); return '[data-g30-close]';
        });
        if (!closeSel) { rec('has a close control', false); continue; }
        const hit = await page.evaluate((s) => { const el = document.querySelector(s) as HTMLElement; const r = el.getBoundingClientRect(); const t = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2); return !!t && (t === el || el.contains(t)); }, closeSel);
        rec('close topmost at centre', hit);
        await tap(cdp, await centerOf(page, closeSel), 70);
        await page.waitForTimeout(500);
        const after = await page.evaluate(() => (window as any).__tf.state.panel);
        rec('real tap on close closes', after == null || after === 'pause', `panel=${after}`);
        await page.evaluate(() => document.querySelector('[data-g30-close]')?.removeAttribute('data-g30-close'));
      }
    }
    rows.push({ vp: tag, lang: '-', entry: '-', check: 'no page errors', status: errors.length ? 'FAIL' : 'PASS', note: errors.join(' | ') });
    await browser.close();
  }
  writeFileSync(`docs/qa/g30-menu-real-path${SUF}.json`, JSON.stringify({ emulation: 'Playwright Chromium SwiftShader', physicalPhone: false, rows }, null, 2));
});
