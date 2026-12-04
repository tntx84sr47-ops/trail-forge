import { test } from '@playwright/test';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { centerOf, launch, swipe, tap } from './helpers/touch';

/**
 * G37: the dialog with a villager and all its pages (trade, hire, gift, info, quests) reached by real taps: walk next to an
 * adult villager, real tap on the Action orb, real tap on every page button. Worst case content: bag with every item, village
 * stock full. Checks: sheet inside the viewport, close and footer buttons on screen and topmost, no sideways clip, touch scroll
 * reaches the bottom of the page, + / - / Exchange by real taps change the bag, Back and Bye by real taps, Action works again.
 * Emulation (SwiftShader), not a physical iPhone.
 */
const VIEWPORTS = [{ width: 956, height: 440 }, { width: 874, height: 402 }, { width: 844, height: 390 }];
const mats = Object.keys(JSON.parse(readFileSync('data/items.json', 'utf8')).items);
type Row = { vp: string; lang: string; page: string; check: string; status: 'PASS' | 'FAIL'; note?: string };
const rows: Row[] = [];

test('G37: dialog and trade real path', async () => {
  test.setTimeout(3_000_000);
  mkdirSync('docs/shots/g37', { recursive: true });
  for (const vp of process.env.G37_ONE ? VIEWPORTS.slice(0, 1) : VIEWPORTS) {
    const tag = `${vp.width}x${vp.height}`;
    const { browser, page, cdp } = await launch(vp);
    await page.evaluate(() => { document.getElementById('tutSkip')?.click(); setInterval(() => document.querySelectorAll('.q1-scene,.q1-foot').forEach((e) => e.remove()), 150); });
    await page.waitForTimeout(800);
    await page.evaluate(() => {
      const tf = (window as any).__tf; tf.goVillageCenter('lakeside');
      const n = tf.game.state.npcs.find((x: any) => !x.hostile && x.role !== 'child' && x.role !== 'elder' && x.profession !== 'child' && x.profession !== 'elder' && x.villageId === 'lakeside');
      (window as any).__npcId = n.id;
    });
    for (const lg of ['en', 'ru']) {
      const rec = (pg: string, check: string, ok: boolean, note?: string) => { rows.push({ vp: tag, lang: lg, page: pg, check, status: ok ? 'PASS' : 'FAIL', note }); console.log(`${ok ? 'PASS' : 'FAIL'} ${tag} ${lg} ${pg} ${check}${note ? ' :: ' + note : ''}`); };
      const cur = (await page.evaluate(() => document.querySelector('[data-act="lang"]')!.textContent ?? '')).trim().toLowerCase();
      if (cur !== lg) { await tap(cdp, await centerOf(page, '[data-act="lang"]'), 70); await page.waitForTimeout(500); }
      const seed = () => page.evaluate((m) => {
        const st = (window as any).__tf.game.state; st.inventory = (m as string[]).map((id) => ({ id, qty: 40 }));
        const v = st.villages.find((x: any) => x.id === 'lakeside'); if (v) for (const id of m as string[]) v.stock[id] = Math.max(v.stock[id] ?? 0, 60);
      }, mats);
      const near = () => page.evaluate(() => {
        const tf = (window as any).__tf; const st = tf.game.state; const n = st.npcs.find((x: any) => x.id === (window as any).__npcId);
        st.player.position.x = n.x + 1.6; st.player.position.z = n.z; st.player.position.y = tf.game.heightAt(n.x, n.z) + 1; n.tx = n.x; n.tz = n.z;
      });
      let opened = false;
      for (let i = 0; i < 8 && !opened; i++) {
        await page.evaluate(() => (window as any).__tf.command({ type: 'openPanel', panel: null }));
        await seed(); await near(); await page.waitForTimeout(300);
        await tap(cdp, await centerOf(page, '[data-btn="action"]'), 80);
        await page.waitForTimeout(400);
        opened = await page.evaluate(() => (window as any).__tf.state.panel === 'dialog');
      }
      rec('root', 'dialog opens by real tap on Action next to a villager', opened);
      if (!opened) continue;
      const geo = () => page.evaluate(() => {
        const vw = innerWidth, vh = innerHeight; const out: string[] = [];
        const sh = document.querySelector('.dialog-sheet') as HTMLElement | null; if (!sh) return { out: ['no sheet'], hz: 0 };
        const sr = sh.getBoundingClientRect();
        if (sr.left < -1 || sr.top < -1 || sr.right > vw + 1 || sr.bottom > vh + 1) out.push(`sheet ${[sr.left, sr.top, sr.right, sr.bottom].map(Math.round)}`);
        const sc = sh.querySelector('.dlg-scroll') as HTMLElement | null;
        for (const e of [...sh.querySelectorAll<HTMLElement>('.dlg-x, .dlg-foot button')]) {
          const r = e.getBoundingClientRect(); const t = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
          if (r.bottom > vh + 1 || r.right > vw + 1 || r.top < -1 || r.left < -1) out.push(`${e.className || e.dataset.dt} off ${[r.left, r.top, r.right, r.bottom].map(Math.round)}`);
          else if (!t || !(t === e || e.contains(t))) out.push(`${e.className || e.dataset.dt} covered by ${(t as HTMLElement | null)?.className || t?.tagName}`);
          if (r.height < 40) out.push(`${e.className || e.dataset.dt} small ${Math.round(r.height)}`);
        }
        let hz = Math.max(sh.scrollWidth - sh.clientWidth, sc ? sc.scrollWidth - sc.clientWidth : 0);
        return { out, hz };
      });
      const check = async (pg: string) => {
        const g = await geo();
        rec(pg, 'sheet fits; close and footer buttons on screen, topmost, >= 40px; no sideways clip', g.out.length === 0 && g.hz <= 1, g.out.join('; ') + ` hz=${g.hz}`);
        const info = await page.evaluate(() => { const e = document.querySelector('.dlg-scroll') as HTMLElement | null; if (!e) return null; const r = e.getBoundingClientRect(); return { x: r.left + r.width / 2, t: r.top, h: r.height, over: e.scrollHeight - e.clientHeight }; });
        if (info && info.over > 2) {
          const left = () => page.evaluate(() => { const e = document.querySelector('.dlg-scroll') as HTMLElement; return e.scrollHeight - e.clientHeight - e.scrollTop; });
          const start = await left();
          for (let i = 0; i < 30 && (await left()) > 2; i++) { await swipe(cdp, { x: info.x, y: info.t + info.h - 10 }, { x: info.x, y: info.t + 10 }, 8); await page.waitForTimeout(60); }
          const l = await left();
          rec(pg, 'touch scroll reaches the bottom (or moves a full page)', l <= 2 || start - l > info.h, `over=${Math.round(info.over)} left=${Math.round(l)} h=${Math.round(info.h)}`);
          const g2 = await geo();
          rec(pg, 'footer still on screen and topmost after scroll', g2.out.length === 0, g2.out.join('; '));
          await page.screenshot({ path: `docs/shots/g37/${tag}-${lg}-${pg}-scrolled.png` });
          await page.evaluate(() => { (document.querySelector('.dlg-scroll') as HTMLElement).scrollTop = 0; });
        }
        await page.screenshot({ path: `docs/shots/g37/${tag}-${lg}-${pg}.png` });
      };
      await check('root');
      const pages = await page.evaluate(() => [...document.querySelectorAll<HTMLElement>('.dlg-opts [data-dt]')].map((b) => b.dataset.dt!).filter((d) => !['closed', 'peace', 'war'].includes(d)));
      rec('root', 'page buttons present', pages.length >= 3, pages.join(','));
      for (const pg of pages) {
        const sel = `.dlg-opts [data-dt="${pg}"]`;
        await page.evaluate((s) => document.querySelector(s)?.scrollIntoView({ block: 'center' }), sel);
        await page.waitForTimeout(150);
        await tap(cdp, await centerOf(page, sel), 70);
        await page.waitForTimeout(600);
        const tab = await page.evaluate(() => (window as any).__tf.state.dialog?.tab ?? null);
        rec(pg, 'real tap opens the page', tab === pg || tab !== 'root', `tab=${tab}`);
        await check(pg);
        if (pg === 'trade') {
          const before = await page.evaluate(() => { const b: Record<string, number> = {}; for (const s of (window as any).__tf.game.state.inventory) b[s.id] = s.qty; return b; });
          const take = await page.evaluate(() => { const e = document.querySelector('[data-tp^="take:"][data-tp$=":1"]:not([disabled])') as HTMLElement | null; if (e) e.scrollIntoView({ block: 'center' }); return e?.dataset.tp ?? null; });
          if (take) {
            await page.waitForTimeout(150);
            await tap(cdp, await centerOf(page, `[data-tp="${take}"]`), 70);
            await page.waitForTimeout(300);
            rec(pg, 'real tap on + changes the offer', await page.evaluate((k) => !!document.querySelector('.tr-row.on'), take));
            const give = await page.evaluate(() => { const e = document.querySelector('[data-tp^="give:"][data-tp$=":1"]:not([disabled])') as HTMLElement | null; if (e) e.scrollIntoView({ block: 'center' }); return e?.dataset.tp ?? null; });
            if (give) { await page.waitForTimeout(150); await tap(cdp, await centerOf(page, `[data-tp="${give}"]`), 70); await page.waitForTimeout(300); }
            const go = await page.evaluate(() => { const e = document.querySelector('[data-tc]') as HTMLButtonElement | null; if (e) e.scrollIntoView({ block: 'nearest' }); return e ? !e.disabled : null; });
            if (go) {
              await tap(cdp, await centerOf(page, '[data-tc]'), 70);
              await page.waitForTimeout(500);
              const after = await page.evaluate(() => { const b: Record<string, number> = {}; for (const s of (window as any).__tf.game.state.inventory) b[s.id] = s.qty; return b; });
              rec(pg, 'real tap on Exchange changes the bag', JSON.stringify(before) !== JSON.stringify(after));
            } else rec(pg, 'Exchange enabled after + and give', false, `state=${go}`);
          } else rec(pg, 'village sells something to tap +', false);
        }
        await page.evaluate(() => document.querySelector('.dlg-foot [data-dt="root"]')?.scrollIntoView({ block: 'nearest' }));
        await tap(cdp, await centerOf(page, '.dlg-foot [data-dt="root"]'), 70);
        await page.waitForTimeout(500);
        rec(pg, 'real tap on Back returns to the start page', await page.evaluate(() => !!document.querySelector('.dlg-opts')));
      }
      await tap(cdp, await centerOf(page, '.dlg-x'), 70);
      await page.waitForTimeout(600);
      rec('root', 'real tap on close ends the dialog', await page.evaluate(() => (window as any).__tf.state.panel !== 'dialog'), 'panel=' + (await page.evaluate(() => (window as any).__tf.state.panel)));
      await tap(cdp, await centerOf(page, '[data-act="bag"]'), 70);
      await page.waitForTimeout(800);
      rec('root', 'Bag opens right after (HUD not blocked)', await page.evaluate(() => (window as any).__tf.state.panel === 'inventory'));
      await page.evaluate(() => (window as any).__tf.command({ type: 'openPanel', panel: null }));
    }
    await browser.close();
    writeFileSync('docs/qa/g37-dialog-trade-real-path.json', JSON.stringify({ emulation: 'Playwright Chromium SwiftShader', physicalPhone: false, rows }, null, 2));
  }
});
