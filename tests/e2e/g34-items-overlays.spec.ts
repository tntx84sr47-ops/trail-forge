import { test } from '@playwright/test';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { centerOf, launch, swipe, tap } from './helpers/touch';

/**
 * G34: the bag's nested windows (repair, compare, odds and level) reached by real taps: bag -> item -> button -> overlay.
 * Bag holds 30 plain stacks and 8 unique graded tools with a long maker name. Overlay must fit the viewport, show a close
 * control on screen, scroll to the bottom by touch, close by a real tap, and the next item must be tappable immediately.
 * Emulation, not a physical iPhone.
 */
const VIEWPORTS = [{ width: 956, height: 440 }, { width: 874, height: 402 }, { width: 844, height: 390 }];
const items = JSON.parse(readFileSync('data/items.json', 'utf8'));
const PLAIN: string[] = Object.keys(items.items ?? items).filter((k) => !['axe', 'pick', 'sickle', 'hammer'].includes(k)).slice(0, 30);
type Row = { vp: string; lang: string; view: string; check: string; status: 'PASS' | 'FAIL'; note?: string };
const rows: Row[] = [];

test('G34: bag overlays by real path', async () => {
  test.setTimeout(3_000_000);
  mkdirSync('docs/shots/g34', { recursive: true });
  for (const vp of process.env.G34_ONE ? VIEWPORTS.slice(0, 1) : VIEWPORTS) {
    const tag = `${vp.width}x${vp.height}`;
    const { browser, page, cdp } = await launch(vp);
    await page.evaluate(() => { const st = (window as any).__tf.state; if (st.quests?.scenes) st.quests.scenes.length = 0; if (st.story) st.story.card = null; document.getElementById('tutSkip')?.click(); setInterval(() => document.querySelectorAll('.q1-scene,.q1-foot').forEach((e) => e.remove()), 150); });
    await page.waitForTimeout(800);
    for (const lg of ['en', 'ru']) {
      const cur = (await page.evaluate(() => document.querySelector('[data-act="lang"]')!.textContent ?? '')).trim().toLowerCase();
      if (cur !== lg) { await tap(cdp, await centerOf(page, '[data-act="lang"]'), 70); await page.waitForTimeout(500); }
      await page.evaluate((plain) => {
        const st = (window as any).__tf.state;
        const tools = ['axe', 'axe', 'axe', 'pick', 'pick', 'sickle', 'hammer', 'axe'].map((id, i) => ({ id, qty: 1, g: i % 5, dur: 30 + i * 5, uid: 'g34-' + i, by: 'Aleksandrovich-XL' }));
        st.inventory = [...(plain as string[]).map((id) => ({ id, qty: 25 })), ...tools];
        (window as any).__tf.command({ type: 'openPanel', panel: null });
      }, PLAIN);
      for (const view of (process.env.G34_VIEWS ?? 'repair-general,repair-unit,compare,odds').split(',')) {
        const rec = (check: string, ok: boolean, note?: string) => { rows.push({ vp: tag, lang: lg, view, check, status: ok ? 'PASS' : 'FAIL', note }); console.log(`${ok ? 'PASS' : 'FAIL'} ${tag} ${lg} ${view} ${check}${note ? ' :: ' + note : ''}`); };
        await page.evaluate(() => (window as any).__tf.command({ type: 'openPanel', panel: null }));
        await page.waitForTimeout(300);
        await tap(cdp, await centerOf(page, '[data-act="bag"]'), 70);
        await page.waitForTimeout(1200);
        const idx = view === 'repair-general' ? 0 : 30;
        await page.evaluate((i) => document.querySelector(`[data-inv="${i}"]`)?.scrollIntoView({ block: 'center' }), idx);
        await page.waitForTimeout(250);
        await tap(cdp, await centerOf(page, `[data-inv="${idx}"]`), 70);
        await page.waitForTimeout(500);
        const btnSel = view === 'repair-general' ? '[data-items-general] [data-items-repair]' : view === 'repair-unit' ? '.ix-btns [data-items-repair]' : view === 'compare' ? '[data-items-compare]' : '.ix-btns [data-items-odds]';
        const has = await page.evaluate((s) => !!document.querySelector(s), btnSel);
        if (!has) { rec('card button present after real tap on item', false, btnSel); continue; }
        await page.evaluate((s) => document.querySelector(s)?.scrollIntoView({ block: 'center' }), btnSel);
        await page.waitForTimeout(250);
        const hit = await page.evaluate((s) => { const e = document.querySelector(s) as HTMLElement; const r = e.getBoundingClientRect(); const t = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2); return !!t && (t === e || e.contains(t)); }, btnSel);
        rec('card button topmost where a finger lands', hit);
        await tap(cdp, await centerOf(page, btnSel), 70);
        await page.waitForTimeout(800);
        const geo = await page.evaluate(() => {
          const ov = document.querySelector('#itemsOv') as HTMLElement | null;
          if (!ov || ov.hidden) return null;
          const box = ov.querySelector('.io-box') as HTMLElement; const br = box.getBoundingClientRect();
          const x = ov.querySelector('.io-x') as HTMLElement; const xr = x.getBoundingClientRect();
          const body = ov.querySelector('.io-body') as HTMLElement;
          const sc = [body, ...body.querySelectorAll<HTMLElement>('*')].find((e) => e.scrollHeight > e.clientHeight + 4 && ['auto', 'scroll'].includes(getComputedStyle(e).overflowY)) ?? (box.scrollHeight > box.clientHeight + 4 ? box : null);
          let s: any = null;
          if (sc) { sc.setAttribute('data-g34-sc', '1'); const r = sc.getBoundingClientRect(); s = { x: r.left + r.width / 2, t: r.top, h: r.height, id: sc.tagName + '.' + sc.className + ' ' + sc.scrollHeight + '/' + sc.clientHeight }; }
          const t = document.elementFromPoint(xr.left + xr.width / 2, xr.top + xr.height / 2);
          return { box: [br.left, br.top, br.right, br.bottom].map(Math.round), x: [xr.left, xr.top, xr.right, xr.bottom].map(Math.round), xHit: !!t && (t === x || x.contains(t)), hz: box.scrollWidth - box.clientWidth, vw: innerWidth, vh: innerHeight, s };
        });
        if (!geo) { rec('overlay opens by real tap', false); continue; }
        rec('overlay opens by real tap', true);
        rec('overlay inside viewport', geo.box[0] >= -1 && geo.box[1] >= -1 && geo.box[2] <= geo.vw + 1 && geo.box[3] <= geo.vh + 1, JSON.stringify(geo.box));
        rec('no horizontal clipping', geo.hz <= 1, `hz=${geo.hz}`);
        rec('close control on screen and topmost', geo.x[0] >= 0 && geo.x[1] >= 0 && geo.x[2] <= geo.vw && geo.x[3] <= geo.vh && geo.xHit, JSON.stringify(geo.x) + ' hit=' + geo.xHit);
        await tap(cdp, await centerOf(page, '#itemsOv .io-head h3'), 70);
        await page.waitForTimeout(400);
        rec('tap on overlay title text keeps bag and overlay open', await page.evaluate(() => (window as any).__tf.state.panel === 'inventory' && !(document.querySelector('#itemsOv') as HTMLElement).hidden), 'panel=' + (await page.evaluate(() => (window as any).__tf.state.panel)));
        if ((await page.evaluate(() => (window as any).__tf.state.panel)) !== 'inventory') { await page.evaluate(() => (window as any).__tf.command({ type: 'openPanel', panel: 'inventory' })); await page.waitForTimeout(600); }
        if (geo.s) {
          const left = () => page.evaluate(() => { const e = document.querySelector('[data-g34-sc]') as HTMLElement | null; return e ? e.scrollHeight - e.clientHeight - e.scrollTop : -1; });
          const start = await left();
          let n = 0;
          for (; n < 25 && (await left()) > 2; n++) { await swipe(cdp, { x: geo.s.x, y: geo.s.t + geo.s.h - 12 }, { x: geo.s.x, y: geo.s.t + 12 }, 8); await page.waitForTimeout(60); }
          const l = await left();
          const moved = start - l;
          rec('touch scroll works (reaches bottom, or moves by touch on a very long list)', l <= 2 || moved > geo.s.h, `list=${geo.s.id} start=${Math.round(start)} left=${Math.round(l)} moved=${Math.round(moved)} swipes=${n}`);
          await page.evaluate(() => document.querySelector('[data-g34-sc]')?.removeAttribute('data-g34-sc'));
        }
        await page.screenshot({ path: `docs/shots/g34/${tag}-${lg}-${view}.png` });
        await tap(cdp, await centerOf(page, '#itemsOv [data-items-close]'), 70);
        await page.waitForTimeout(500);
        rec('real tap on close closes the overlay', await page.evaluate(() => (document.querySelector('#itemsOv') as HTMLElement).hidden));
        const still = await page.evaluate(() => (window as any).__tf.state.panel);
        rec('bag still open behind it (no accidental close)', still === 'inventory', `panel=${still}`);
        const other = view === 'odds' ? 2 : 3;
        await page.evaluate((i) => document.querySelector(`[data-inv="${i}"]`)?.scrollIntoView({ block: 'center' }), other);
        await page.waitForTimeout(200);
        await tap(cdp, await centerOf(page, `[data-inv="${other}"]`), 70);
        await page.waitForTimeout(400);
        rec('next item is tappable immediately after close', await page.evaluate((i) => !!document.querySelector(`[data-inv="${i}"].picked`), other), 'panel=' + (await page.evaluate(() => (window as any).__tf.state.panel)));
      }
    }
    await browser.close();
    writeFileSync('docs/qa/g34-items-overlays.json', JSON.stringify({ emulation: 'Playwright Chromium SwiftShader', physicalPhone: false, rows }, null, 2));
  }
});
