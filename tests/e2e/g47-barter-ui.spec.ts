import { test } from '@playwright/test';
import { mkdirSync, writeFileSync } from 'node:fs';
import { centerOf, launch, tap } from './helpers/touch';

/**
 * G47: dialog trade — hide uid/graded bag rows, show distinct unfair/empty/reserve copy, overpay hint,
 * no per-tick DOM rewrite while idle on the trade tab. Real Action→Trade path. Emulation only.
 */
const VIEWPORTS = [{ width: 956, height: 440 }, { width: 844, height: 390 }];
type Row = { vp: string; lang: string; check: string; status: 'PASS' | 'FAIL'; note?: string };
const rows: Row[] = [];

test('G47: barter UI refuse copy, hide uid, overpay, no redraw storm', async () => {
  test.setTimeout(900_000);
  mkdirSync('docs/shots/g47', { recursive: true });
  for (const vp of VIEWPORTS) {
    const tag = `${vp.width}x${vp.height}`;
    const { browser, page, cdp } = await launch(vp);
    await page.evaluate(() => {
      document.getElementById('tutSkip')?.click();
      setInterval(() => document.querySelectorAll('.q1-scene,.q1-foot').forEach((e) => e.remove()), 150);
    });
    await page.waitForTimeout(600);
    await page.evaluate(() => {
      const tf = (window as any).__tf;
      tf.goVillageCenter('lakeside');
      const n = tf.game.state.npcs.find(
        (x: any) => !x.hostile && x.role !== 'child' && x.role !== 'elder' && x.profession !== 'child' && x.profession !== 'elder' && x.villageId === 'lakeside',
      );
      (window as any).__npcId = n.id;
    });
    for (const lg of ['en', 'ru']) {
      const rec = (check: string, ok: boolean, note?: string) => {
        rows.push({ vp: tag, lang: lg, check, status: ok ? 'PASS' : 'FAIL', note });
        console.log(`${ok ? 'PASS' : 'FAIL'} ${tag} ${lg} ${check}${note ? ' :: ' + note : ''}`);
      };
      const cur = (await page.evaluate(() => document.querySelector('[data-act="lang"]')!.textContent ?? '')).trim().toLowerCase();
      if (cur !== lg) {
        await tap(cdp, await centerOf(page, '[data-act="lang"]'), 70);
        await page.waitForTimeout(400);
      }
      const seed = () =>
        page.evaluate(() => {
          const st = (window as any).__tf.game.state;
          st.inventory = [
            { id: 'wood', qty: 40 },
            { id: 'stone', qty: 40 },
            { id: 'axe', qty: 1, uid: 'axe-g47', g: 1, dur: 70 },
          ];
          const v = st.villages.find((x: any) => x.id === 'lakeside');
          if (v) {
            for (const k of ['wood', 'stone', 'fiber', 'food', 'hide', 'tools', 'goods']) v.stock[k] = Math.max(v.stock[k] ?? 0, 80);
          }
        });
      const near = () =>
        page.evaluate(() => {
          const tf = (window as any).__tf;
          const st = tf.game.state;
          const n = st.npcs.find((x: any) => x.id === (window as any).__npcId);
          st.player.position.x = n.x + 1.6;
          st.player.position.z = n.z;
          st.player.position.y = tf.game.heightAt(n.x, n.z) + 1;
          n.tx = n.x;
          n.tz = n.z;
        });
      let opened = false;
      for (let i = 0; i < 8 && !opened; i++) {
        await page.evaluate(() => (window as any).__tf.command({ type: 'openPanel', panel: null }));
        await seed();
        await near();
        await page.waitForTimeout(250);
        await tap(cdp, await centerOf(page, '[data-btn="action"]'), 80);
        await page.waitForTimeout(350);
        opened = await page.evaluate(() => (window as any).__tf.state.panel === 'dialog');
      }
      rec('dialog opens by Action near villager', opened);
      if (!opened) continue;
      await page.evaluate((s) => document.querySelector(s)?.scrollIntoView({ block: 'center' }), '.dlg-opts [data-dt="trade"]');
      await tap(cdp, await centerOf(page, '.dlg-opts [data-dt="trade"]'), 70);
      await page.waitForTimeout(500);
      const tradeOpen = await page.evaluate(() => !!(window as any).__tf.state.dialog && document.querySelector('[data-barter="1"]'));
      rec('Trade tab shows barter root', tradeOpen);

      const uidHidden = await page.evaluate(() => {
        const rows = [...document.querySelectorAll('[data-barter-row^="give:"]')].map((e) => (e as HTMLElement).dataset.barterRow);
        return { rows, hasAxe: rows.some((r) => r?.includes('axe')), hasWood: rows.some((r) => r === 'give:wood') };
      });
      rec('uid/graded axe hidden from give list; plain wood shown', !uidHidden.hasAxe && uidHidden.hasWood, JSON.stringify(uidHidden));

      // Unfair: take far more than give
      await page.evaluate(() => {
        const tf = (window as any).__tf;
        tf.command({ type: 'dialogTradeSet', side: 'give', itemId: 'wood', qty: 1 });
        tf.command({ type: 'dialogTradeSet', side: 'take', itemId: 'stone', qty: 50 });
      });
      await page.waitForTimeout(400);
      const unfair = await page.evaluate(() => {
        const why = document.querySelector('[data-barter-why]') as HTMLElement | null;
        const go = document.querySelector('.tr-go') as HTMLButtonElement | null;
        return { reason: why?.dataset.barterWhy ?? null, text: why?.textContent ?? '', disabled: !!go?.disabled };
      });
      rec(
        'unfair offer shows distinct why (not toast.need collapse) and disables Exchange',
        unfair.disabled && unfair.reason === 'unfair' && !!unfair.text && !/not enough resources|не хватает ресурсов/i.test(unfair.text),
        JSON.stringify(unfair),
      );

      // Overpay: give much more than take
      await page.evaluate(() => {
        const tf = (window as any).__tf;
        tf.command({ type: 'dialogTradeSet', side: 'give', itemId: 'wood', qty: 30 });
        tf.command({ type: 'dialogTradeSet', side: 'take', itemId: 'stone', qty: 1 });
      });
      await page.waitForTimeout(400);
      const over = await page.evaluate(() => {
        const el = document.querySelector('[data-barter-overpay="1"]') as HTMLElement | null;
        return { shown: !!el, text: el?.textContent ?? '' };
      });
      rec('overpay hint when give ≫ take', over.shown && over.text.length > 4, JSON.stringify(over));

      // No per-tick rewrite: capture outerHTML hash over ~1.2s idle
      const redraw = await page.evaluate(async () => {
        const root = document.querySelector('[data-barter="1"]');
        if (!root) return { ok: false, n: 0 };
        const snap = () => root.outerHTML.length + ':' + (root.textContent ?? '').length;
        const first = snap();
        let changes = 0;
        for (let i = 0; i < 12; i++) {
          await new Promise((r) => setTimeout(r, 100));
          if (snap() !== first) changes++;
        }
        return { ok: changes === 0, n: changes, first };
      });
      rec('trade DOM idle — no per-tick redraw', redraw.ok, JSON.stringify(redraw));

      await page.screenshot({ path: `docs/shots/g47/${tag}-${lg}-trade.png` });
      await tap(cdp, await centerOf(page, '.dlg-x'), 70);
      await page.waitForTimeout(300);
    }
    await browser.close();
  }
  writeFileSync(
    'docs/qa/g47-barter-ui.json',
    JSON.stringify({ emulation: true, physicalPhone: false, rows, pass: rows.filter((r) => r.status === 'PASS').length, fail: rows.filter((r) => r.status === 'FAIL').length }, null, 2),
  );
});
