import { test } from '@playwright/test';
import { mkdirSync, writeFileSync } from 'node:fs';
import { centerOf, launch, swipe, tap } from './helpers/touch';

/**
 * G39: the village market (goods, trade packs, parcels) with a village in reach, opened by real taps (Menu -> Market), at the
 * three phone sizes, EN/RU. Window fits, close on screen and topmost, tabs by real tap, quantity chips, touch scroll to the bottom
 * of each tab, a real Sell tap changes the bag and coins, real tap on close. Emulation, not a physical iPhone.
 */
const VIEWPORTS = [{ width: 956, height: 440 }, { width: 874, height: 402 }, { width: 844, height: 390 }];
type Row = { vp: string; lang: string; tab: string; check: string; status: 'PASS' | 'FAIL'; note?: string };
const rows: Row[] = [];

test('G39: market near a village', async () => {
  test.setTimeout(3_000_000);
  mkdirSync('docs/shots/g39', { recursive: true });
  for (const vp of process.env.G39_ONE ? VIEWPORTS.slice(0, 1) : VIEWPORTS) {
    const tag = `${vp.width}x${vp.height}`;
    const { browser, page, cdp } = await launch(vp);
    await page.evaluate(() => { document.getElementById('tutSkip')?.click(); setInterval(() => document.querySelectorAll('.q1-scene,.q1-foot').forEach((e) => e.remove()), 150); });
    await page.waitForTimeout(800);
    for (const lg of ['en', 'ru']) {
      const cur = (await page.evaluate(() => document.querySelector('[data-act="lang"]')!.textContent ?? '')).trim().toLowerCase();
      if (cur !== lg) { await tap(cdp, await centerOf(page, '[data-act="lang"]'), 70); await page.waitForTimeout(500); }
      await page.evaluate(() => {
        const tf = (window as any).__tf; tf.command({ type: 'openPanel', panel: null }); tf.goVillageCenter('lakeside');
        const st = tf.game.state; st.coins = 5000; const vv = st.villages.find((x: any) => x.id === 'lakeside'); if (vv) { vv.stock.coins = 9999; vv.stock.wood = 1; }
        st.inventory = ['wood', 'stone', 'meat', 'fiber', 'hide', 'scrap', 'plank', 'rope', 'iron', 'clay', 'brick', 'berries', 'fish'].map((id) => ({ id, qty: 60 }));
      });
      await page.waitForTimeout(500);
      const rec = (tab: string, check: string, ok: boolean, note?: string) => { rows.push({ vp: tag, lang: lg, tab, check, status: ok ? 'PASS' : 'FAIL', note }); console.log(`${ok ? 'PASS' : 'FAIL'} ${tag} ${lg} ${tab} ${check}${note ? ' :: ' + note : ''}`); };
      await tap(cdp, await centerOf(page, '[data-act="menu"]'), 70);
      await page.waitForSelector('[data-m="market"]', { state: 'visible', timeout: 60_000 });
      await page.evaluate(() => document.querySelector('[data-m="market"]')?.scrollIntoView({ block: 'center' }));
      await page.waitForTimeout(200);
      await tap(cdp, await centerOf(page, '[data-m="market"]'), 70);
      await page.waitForSelector('.mk-sheet', { timeout: 30_000 }).catch(() => null);
      await page.waitForTimeout(500);
      const open = await page.evaluate(() => !!document.querySelector('.mk-sheet'));
      rec('open', 'real tap Menu -> Market opens the market', open);
      if (!open) continue;
      const geo = () => page.evaluate(() => {
        const vw = innerWidth, vh = innerHeight; const out: string[] = [];
        const pn = document.querySelector('#panel') as HTMLElement; const pr = pn.getBoundingClientRect();
        if (pr.left < -1 || pr.top < -1 || pr.right > vw + 1 || pr.bottom > vh + 1) out.push(`panel ${[pr.left, pr.top, pr.right, pr.bottom].map(Math.round)}`);
        const sheet = document.querySelector('.mk-sheet') as HTMLElement; const hz = Math.max(pn.scrollWidth - pn.clientWidth, sheet.scrollWidth - sheet.clientWidth);
        for (const e of [...pn.querySelectorAll<HTMLElement>('.pn-x, [data-x], [data-mt]')]) {
          if (e.getClientRects().length === 0) continue;
          const r = e.getBoundingClientRect(); const t = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
          if (r.right > vw + 1 || r.left < -1) out.push(`${e.dataset.mt || e.className || 'x'} sideways`);
          if (e.dataset.mt && (r.height < 36)) out.push(`tab small ${Math.round(r.height)}`);
          if (!(e.dataset.x || e.classList.contains('pn-x')) && (r.top < -1 || r.bottom > vh + 1)) continue;
          if (!t || !(t === e || e.contains(t))) { if (r.top >= 0 && r.bottom <= vh) out.push(`${e.dataset.mt || e.className || 'x'} covered by ${(t as HTMLElement | null)?.className || t?.tagName}`); }
        }
        return { out, hz };
      });
      const scrollEl = () => page.evaluate(() => {
        const pn = document.querySelector('#panel') as HTMLElement;
        const e = [pn, ...pn.querySelectorAll<HTMLElement>('*')].find((x) => x.scrollHeight > x.clientHeight + 4 && ['auto', 'scroll'].includes(getComputedStyle(x).overflowY));
        if (!e) return null; const r = e.getBoundingClientRect(); return { x: r.left + r.width / 2, t: r.top, h: r.height, over: e.scrollHeight - e.clientHeight, id: e.className || e.id };
      });
      for (const tab of ['goods', 'packs', 'parcels']) {
        await page.evaluate((t2) => document.querySelector(`[data-mt="${t2}"]`)?.scrollIntoView({ block: 'center', inline: 'center' }), tab);
        await page.waitForTimeout(150);
        await tap(cdp, await centerOf(page, `[data-mt="${tab}"]`), 70);
        await page.waitForTimeout(500);
        rec(tab, 'real tap on the tab selects it', await page.evaluate((t2) => !!document.querySelector(`[data-mt="${t2}"].on, [data-mt="${t2}"][aria-selected="true"], [data-mt="${t2}"].sel, [data-mt="${t2}"].active`), tab));
        const g = await geo();
        rec(tab, 'window fits; close and tabs on screen/topmost; no sideways clip', g.out.length === 0 && g.hz <= 1, g.out.join('; ') + ` hz=${g.hz}`);
        const sc = await scrollEl();
        if (sc) {
          const left = () => page.evaluate(() => { const pn = document.querySelector('#panel') as HTMLElement; const e = [pn, ...pn.querySelectorAll<HTMLElement>('*')].find((x) => x.scrollHeight > x.clientHeight + 4 && ['auto', 'scroll'].includes(getComputedStyle(x).overflowY)); return e ? e.scrollHeight - e.clientHeight - e.scrollTop : 0; });
          const start = await left();
          for (let i = 0; i < 30 && (await left()) > 2; i++) { await swipe(cdp, { x: sc.x, y: sc.t + sc.h - 12 }, { x: sc.x, y: sc.t + 12 }, 8); await page.waitForTimeout(60); }
          const l = await left();
          rec(tab, 'touch scroll reaches bottom (or moves a full page)', l <= 2 || start - l > sc.h, `over=${Math.round(sc.over)} left=${Math.round(l)} el=${sc.id}`);
          await page.screenshot({ path: `docs/shots/g39/${tag}-${lg}-${tab}-bottom.png` });
          await page.evaluate(() => { const pn = document.querySelector('#panel') as HTMLElement; for (const e of [pn, ...pn.querySelectorAll<HTMLElement>('*')]) e.scrollTop = 0; });
        }
        await page.screenshot({ path: `docs/shots/g39/${tag}-${lg}-${tab}.png` });
        if (tab === 'goods') {
          const before = await page.evaluate(() => { const st = (window as any).__tf.game.state; return { coins: st.coins, wood: st.inventory.find((s: any) => s.id === 'wood')?.qty ?? 0 }; });
          await page.evaluate(() => document.querySelector('[data-mq="5"]')?.scrollIntoView({ block: 'center' }));
          await page.waitForTimeout(150);
          if (await page.evaluate(() => !!document.querySelector('[data-mq="5"]'))) { await tap(cdp, await centerOf(page, '[data-mq="5"]'), 70); await page.waitForTimeout(300); }
          const sellSel = '[data-ms="wood"]';
          const can = await page.evaluate((s) => { const e = document.querySelector(s) as HTMLButtonElement | null; if (e) e.scrollIntoView({ block: 'center' }); return e ? !e.disabled : null; }, sellSel);
          if (can) {
            await page.waitForTimeout(150);
            await tap(cdp, await centerOf(page, sellSel), 70);
            await page.waitForTimeout(600);
            const after = await page.evaluate(() => { const st = (window as any).__tf.game.state; return { coins: st.coins, wood: st.inventory.find((s: any) => s.id === 'wood')?.qty ?? 0 }; });
            rec(tab, 'real tap on Sell x5 changes bag and coins', after.wood < before.wood && after.coins > before.coins, JSON.stringify({ before, after }));
          } else rec(tab, 'Sell wood enabled', false, `state=${can}`);
        }
      }
      await page.evaluate(() => (document.querySelector('#panel') as HTMLElement).scrollTo?.(0, 0));
      await tap(cdp, await centerOf(page, '#panel .pn-x, #panel [data-x]'), 70);
      await page.waitForTimeout(500);
      rec('close', 'real tap on close closes the market', await page.evaluate(() => (window as any).__tf.state.panel === null), 'panel=' + (await page.evaluate(() => (window as any).__tf.state.panel)));
      await tap(cdp, await centerOf(page, '[data-act="bag"]'), 70);
      await page.waitForTimeout(700);
      rec('close', 'Bag opens right after', await page.evaluate(() => (window as any).__tf.state.panel === 'inventory'));
      await page.evaluate(() => (window as any).__tf.command({ type: 'openPanel', panel: null }));
    }
    await browser.close();
    writeFileSync('docs/qa/g39-market-near-village.json', JSON.stringify({ emulation: 'Playwright Chromium SwiftShader', physicalPhone: false, rows }, null, 2));
  }
});
