import { test } from '@playwright/test';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { centerOf, launch, swipe, tap } from './helpers/touch';

/**
 * G36: the craft window by real taps at the three phone sizes, EN/RU: open from the HUD hammer, every control is on screen and
 * topmost, tiles list and detail card scroll by touch, tabs by real tap, make 5 jobs (queue full), the queue strip does not
 * squeeze the list, cancel a job, close by real tap. Emulation (SwiftShader), not a physical iPhone.
 */
const VIEWPORTS = [{ width: 956, height: 440 }, { width: 874, height: 402 }, { width: 844, height: 390 }];
const mats = Object.keys(JSON.parse(readFileSync('data/items.json', 'utf8')).items);
type Row = { vp: string; lang: string; check: string; status: 'PASS' | 'FAIL'; note?: string };
const rows: Row[] = [];

test('G36: craft window real path', async () => {
  test.setTimeout(3_000_000);
  mkdirSync('docs/shots/g36', { recursive: true });
  for (const vp of process.env.G36_ONE ? VIEWPORTS.slice(0, 1) : VIEWPORTS) {
    const tag = `${vp.width}x${vp.height}`;
    const { browser, page, cdp } = await launch(vp);
    await page.evaluate(() => { document.getElementById('tutSkip')?.click(); setInterval(() => document.querySelectorAll('.q1-scene,.q1-foot').forEach((e) => e.remove()), 150); });
    await page.waitForTimeout(800);
    for (const lg of ['en', 'ru']) {
      const rec = (check: string, ok: boolean, note?: string) => { rows.push({ vp: tag, lang: lg, check, status: ok ? 'PASS' : 'FAIL', note }); console.log(`${ok ? 'PASS' : 'FAIL'} ${tag} ${lg} ${check}${note ? ' :: ' + note : ''}`); };
      const cur = (await page.evaluate(() => document.querySelector('[data-act="lang"]')!.textContent ?? '')).trim().toLowerCase();
      if (cur !== lg) { await tap(cdp, await centerOf(page, '[data-act="lang"]'), 70); await page.waitForTimeout(500); }
      await page.evaluate((m) => { const st = (window as any).__tf.state; st.inventory = (m as string[]).map((id) => ({ id, qty: 500 })); st.craftQueue = []; if (st.labor) st.labor.points = 999; (window as any).__tf.command({ type: 'openPanel', panel: null }); }, mats);
      await page.waitForTimeout(400);
      await tap(cdp, await centerOf(page, '[data-act="craft"]'), 70);
      await page.waitForSelector('.craft-sheet', { timeout: 60_000 });
      await page.waitForTimeout(800);
      const geo = () => page.evaluate(() => {
        const vw = innerWidth, vh = innerHeight; const out: string[] = [];
        const sheet = document.querySelector('.craft-sheet') as HTMLElement; const sr = sheet.getBoundingClientRect();
        if (sr.left < -1 || sr.top < -1 || sr.right > vw + 1 || sr.bottom > vh + 1) out.push(`sheet ${[sr.left, sr.top, sr.right, sr.bottom].map(Math.round)}`);
        for (const s of ['.pn-x', '.cs-map', '[data-make]', '.cs-tab']) {
          const e = document.querySelector(s) as HTMLElement | null; if (!e) { out.push('missing ' + s); continue; }
          const r = e.getBoundingClientRect(); const t = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
          if (r.bottom > vh + 1 || r.right > vw + 1 || r.top < -1) out.push(`${s} off ${[r.left, r.top, r.right, r.bottom].map(Math.round)}`);
          else if (!t || !(t === e || e.contains(t))) out.push(`${s} covered by ${(t as HTMLElement | null)?.className || t?.tagName}`);
        }
        const list = document.querySelector('.cs-list') as HTMLElement; out.push('');
        return { problems: out.filter(Boolean), listH: Math.round(list.getBoundingClientRect().height), hz: sheet.scrollWidth - sheet.clientWidth };
      });
      let g = await geo();
      rec('opened by real tap; sheet fits; close, map, tabs, make on screen and topmost', g.problems.length === 0 && g.hz <= 1, g.problems.join('; ') + ` hz=${g.hz}`);
      await page.screenshot({ path: `docs/shots/g36/${tag}-${lg}-open.png` });

      const scrollTouch = async (sel: string, label: string) => {
        const info = await page.evaluate((s) => { const e = document.querySelector(s) as HTMLElement | null; if (!e) return null; const r = e.getBoundingClientRect(); return { x: r.left + r.width / 2, t: r.top, h: r.height, over: e.scrollHeight - e.clientHeight }; }, sel);
        if (!info) { rec(`${label}: scroller present`, false); return; }
        if (info.over <= 2) { rec(`${label}: no overflow (nothing to scroll)`, true, `h=${Math.round(info.h)}`); return; }
        const left = () => page.evaluate((s) => { const e = document.querySelector(s) as HTMLElement; return e.scrollHeight - e.clientHeight - e.scrollTop; }, sel);
        const start = await left();
        for (let i = 0; i < 30 && (await left()) > 2; i++) { await swipe(cdp, { x: info.x, y: info.t + info.h - 12 }, { x: info.x, y: info.t + 12 }, 8); await page.waitForTimeout(60); }
        const l = await left();
        rec(`${label}: touch scroll reaches bottom or moves a full page`, l <= 2 || start - l > info.h, `over=${Math.round(info.over)} left=${Math.round(l)}`);
        await page.evaluate((s) => { (document.querySelector(s) as HTMLElement).scrollTop = 0; }, sel);
      };
      await scrollTouch('.cs-list', 'tiles list');
      await scrollTouch('.cs-dscroll', 'detail card');

      for (const tab of ['can', 'all']) {
        const has = await page.evaluate((t2) => !!document.querySelector(`[data-ctab="${t2}"]`), tab);
        if (!has) { rec(`tab ${tab} present`, false); continue; }
        await page.evaluate((t2) => document.querySelector(`[data-ctab="${t2}"]`)!.scrollIntoView({ inline: 'center', block: 'nearest' }), tab);
        await tap(cdp, await centerOf(page, `[data-ctab="${tab}"]`), 70);
        await page.waitForTimeout(400);
        rec(`real tap on tab ${tab} selects it`, await page.evaluate((t2) => !!document.querySelector(`[data-ctab="${t2}"].on`), tab));
      }
      // make five jobs by real taps: pick a different craftable tile each time
      let made = 0;
      for (let i = 0; i < 12 && made < 5; i++) {
        const tile = await page.evaluate((skip) => { const ts = [...document.querySelectorAll<HTMLElement>('.cs-tile.can')]; const t2 = ts.find((x) => !skip.includes(x.dataset.rid ?? '')) ?? ts[0]; if (!t2) return null; t2.scrollIntoView({ block: 'center' }); return t2.dataset.rid!; }, [] as string[]);
        if (!tile) break;
        await page.waitForTimeout(150);
        await tap(cdp, await centerOf(page, `[data-rid="${tile}"]`), 70);
        await page.waitForTimeout(300);
        const ok = await page.evaluate(() => { const b = document.querySelector('[data-make]') as HTMLButtonElement | null; if (!b || b.disabled) return false; b.scrollIntoView({ block: 'nearest' }); return true; });
        if (!ok) continue;
        await page.waitForTimeout(150);
        await tap(cdp, await centerOf(page, '[data-make]'), 70);
        await page.waitForTimeout(400);
        made = await page.evaluate(() => (window as any).__tf.state.craftQueue.length);
      }
      rec('five jobs queued by real taps on tile + make', made === 5, `queued=${made}`);
      g = await geo();
      const q = await page.evaluate(() => { const e = document.querySelector('.cs-queue') as HTMLElement | null; if (!e) return null; const r = e.getBoundingClientRect(); const x = document.querySelector('[data-cqx]') as HTMLElement | null; const xr = x?.getBoundingClientRect(); return { bottom: Math.round(r.bottom), vh: innerHeight, h: Math.round(r.height), x: xr ? [Math.round(xr.left), Math.round(xr.top), Math.round(xr.right), Math.round(xr.bottom)] : null, w: innerWidth }; });
      rec('queue strip on screen, cancel target on screen', !!q && q.bottom <= q.vh + 1 && !!q.x && q.x[3] <= q.vh && q.x[2] <= q.w, JSON.stringify(q));
      rec('list not squeezed by full queue (>= 70px)', g.listH >= 70, `listH=${g.listH}`);
      rec('controls still on screen and topmost with a full queue', g.problems.length === 0, g.problems.join('; '));
      await page.screenshot({ path: `docs/shots/g36/${tag}-${lg}-queue.png` });
      if (q?.x) {
        const before = await page.evaluate(() => (window as any).__tf.state.craftQueue.length);
        await tap(cdp, await centerOf(page, '[data-cqx]'), 70);
        await page.waitForTimeout(400);
        const after = await page.evaluate(() => (window as any).__tf.state.craftQueue.length);
        rec('real tap on a queue cancel removes a job', after < before, `before=${before} after=${after}`);
      }
      await tap(cdp, await centerOf(page, '.craft-sheet .pn-x'), 70);
      await page.waitForTimeout(600);
      rec('real tap on close closes the sheet', await page.evaluate(() => { const e = document.querySelector('.craft-sheet') as HTMLElement | null; return (window as any).__tf.state.panel !== 'craft' && (!e || e.getClientRects().length === 0); }), 'panel=' + (await page.evaluate(() => (window as any).__tf.state.panel)));
      await tap(cdp, await centerOf(page, '[data-act="bag"]'), 70);
      await page.waitForTimeout(800);
      rec('Bag opens right after (HUD not blocked)', await page.evaluate(() => !!document.querySelector('.panel .grid, .panel [data-inv]')));
      await page.evaluate(() => (window as any).__tf.command({ type: 'openPanel', panel: null }));
    }
    await browser.close();
    writeFileSync('docs/qa/g36-craft-real-path.json', JSON.stringify({ emulation: 'Playwright Chromium SwiftShader', physicalPhone: false, rows }, null, 2));
  }
});
