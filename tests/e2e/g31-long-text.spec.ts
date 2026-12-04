import { test } from '@playwright/test';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { launch, swipe, tap, centerOf } from './helpers/touch';

/**
 * G31: windows filled with real worst-case text: journal with every story page, album with every card unlocked,
 * chat with 12 messages of 400 characters (one of them unbroken), and the report window with a very long note.
 * Window fit, no horizontal clipping, real touch scroll to the bottom, real tap on close. Emulation, not a physical iPhone.
 */
const VIEWPORTS = [{ width: 956, height: 440 }, { width: 844, height: 390 }];
const journalIds: string[] = JSON.parse(readFileSync('data/story/journal.json', 'utf8')).pages.map((p: { id: string }) => p.id);
const albumIds: string[] = JSON.parse(readFileSync('data/album.json', 'utf8').toString()).cards.map((c: { id: string }) => c.id);
type Row = { vp: string; lang: string; panel: string; check: string; status: 'PASS' | 'FAIL'; note?: string };
const rows: Row[] = [];

test('G31: long content windows', async () => {
  test.setTimeout(3_000_000);
  mkdirSync('docs/shots/g31', { recursive: true });
  const vps = process.env.G31_VP ? [VIEWPORTS[Number(process.env.G31_VP)]] : process.env.G31_ONE ? VIEWPORTS.slice(0, 1) : VIEWPORTS;
  for (const vp of vps) {
    const tag = `${vp.width}x${vp.height}`;
    const { browser, page, cdp } = await launch(vp);
    await page.evaluate(() => { const st = (window as any).__tf.state; if (st.quests?.scenes) st.quests.scenes.length = 0; if (st.story) st.story.card = null; document.getElementById('tutSkip')?.click(); });
    await page.waitForTimeout(800);
    for (const lg of ['en', 'ru']) {
      const cur = (await page.evaluate(() => document.querySelector('[data-act="lang"]')!.textContent ?? '')).trim().toLowerCase();
      if (cur !== lg) { await tap(cdp, await centerOf(page, '[data-act="lang"]'), 70); await page.waitForTimeout(500); }
      for (const id of process.env.G31_PANELS ? process.env.G31_PANELS.split(',') : ['journal', 'album', 'chat', 'report']) {
        const rec = (check: string, ok: boolean, note?: string) => {
          rows.push({ vp: tag, lang: lg, panel: id, check, status: ok ? 'PASS' : 'FAIL', note });
          console.log(`${ok ? 'PASS' : 'FAIL'} ${tag} ${lg} ${id} ${check}${note ? ' :: ' + note : ''}`);
        };
        await page.evaluate(([ids, albums]) => {
          const st = (window as any).__tf.state;
          st.journal = [...ids as string[]];
          st.album = [...albums as string[]];
          const long = 'Очень длинное сообщение для проверки переноса строк '.repeat(8).slice(0, 400);
          st.chatLog = Array.from({ length: 12 }, (_, i) => ({ from: 'Player' + i, text: i === 5 ? 'W'.repeat(400) : long, t: i }));
          (window as any).__tf.command({ type: 'openPanel', panel: null });
        }, [journalIds, albumIds] as any);
        await page.waitForTimeout(300);
        await page.evaluate((p) => (window as any).__tf.command({ type: 'openPanel', panel: p }), id);
        await page.waitForTimeout(900);
        if (id === 'report') {
          await page.evaluate(() => { const ta = document.querySelector('#panel textarea') as HTMLTextAreaElement | null; if (ta) { ta.value = 'Длинная заметка. '.repeat(300); ta.dispatchEvent(new Event('input', { bubbles: true })); } });
          await page.waitForTimeout(300);
        }
        const geo = await page.evaluate(() => {
          const vis = (e: Element) => { const r = e.getBoundingClientRect(); return r.width > 0 && r.height > 0; };
          const p = document.querySelector('#panel:not([hidden])') as HTMLElement | null;
          const r = p?.getBoundingClientRect();
          const c = [...document.querySelectorAll('.pn-x, .cm-close, [data-hdone], .dlg-x')].filter(vis)[0]?.getBoundingClientRect();
          const wide = p ? [...p.querySelectorAll<HTMLElement>('*')].filter((e) => { const b = e.getBoundingClientRect(); return b.width > 0 && (b.right > (r!.right + 1) || b.left < r!.left - 1) && !e.closest('.pn-scroll-x,.w1-kitrow,.cs-tabs'); }).slice(0, 3).map((e) => e.tagName + '.' + String(e.className).slice(0, 20)) : [];
          return { p: r ? [r.left, r.top, r.right, r.bottom].map(Math.round) : null, c: c ? [c.left, c.top, c.right, c.bottom].map(Math.round) : null, hz: p ? p.scrollWidth - p.clientWidth : 0, wide, vw: innerWidth, vh: innerHeight };
        });
        if (!geo.p) { rec('window opens', false); continue; }
        rec('window inside viewport', geo.p[0] >= -1 && geo.p[1] >= -1 && geo.p[2] <= geo.vw + 1 && geo.p[3] <= geo.vh + 1, JSON.stringify(geo.p));
        rec('no horizontal clipping', geo.hz <= 1 && geo.wide.length === 0, `hz=${geo.hz} overflowing=${geo.wide.join(',')}`);
        rec('close control on screen', !!geo.c && geo.c[0] >= 0 && geo.c[1] >= 0 && geo.c[2] <= geo.vw && geo.c[3] <= geo.vh, JSON.stringify(geo.c));
        const sc = await page.evaluate(() => {
          const p = document.querySelector('#panel:not([hidden])') as HTMLElement;
          const el = [p, ...p.querySelectorAll<HTMLElement>('*')].filter((e) => !['TEXTAREA', 'INPUT', 'PRE'].includes(e.tagName) && e.scrollHeight > e.clientHeight + 4 && ['auto', 'scroll'].includes(getComputedStyle(e).overflowY))[0];
          if (!el) return null;
          el.setAttribute('data-g31-sc', '1');
          const r = el.getBoundingClientRect();
          return { x: r.left + r.width / 2, top: r.top, h: r.height, sh: el.scrollHeight, ch: el.clientHeight };
        });
        const left = () => page.evaluate(() => { const e = document.querySelector('[data-g31-sc]') as HTMLElement | null; return e ? e.scrollHeight - e.clientHeight - e.scrollTop : -1; });
        if (sc) {
          for (let i = 0; i < 40; i++) { await swipe(cdp, { x: sc.x, y: sc.top + sc.h - 12 }, { x: sc.x, y: sc.top + 12 }, 8); await page.waitForTimeout(80); if ((await left()) <= 2) break; }
          const l = await left();
          rec('touch scroll reaches the bottom', l <= 2, `left=${Math.round(l)} sh=${sc.sh} ch=${sc.ch}`);
          await page.evaluate(() => document.querySelector('[data-g31-sc]')?.removeAttribute('data-g31-sc'));
        } else rec('content scrollable or fits', true, 'no scroller needed');
        await page.screenshot({ path: `docs/shots/g31/${tag}-${lg}-${id}.png` });
        const closeSel = await page.evaluate(() => { const e = [...document.querySelectorAll('.pn-x, .cm-close, [data-hdone], .dlg-x')].find((x) => { const r = x.getBoundingClientRect(); return r.width > 0 && r.height > 0; }); if (!e) return null; e.setAttribute('data-g31-close', '1'); return '[data-g31-close]'; });
        if (!closeSel) { rec('has a close control', false); continue; }
        await tap(cdp, await centerOf(page, closeSel), 70);
        await page.waitForTimeout(500);
        rec('real tap on close closes', (await page.evaluate(() => (window as any).__tf.state.panel)) == null);
      }
    }
    await browser.close();
  }
  writeFileSync(`docs/qa/g31-long-text${process.env.G31_SUFFIX ?? ''}.json`, JSON.stringify({ emulation: 'Playwright Chromium SwiftShader', physicalPhone: false, rows }, null, 2));
});
