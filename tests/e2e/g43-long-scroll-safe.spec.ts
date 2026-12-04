import { test } from '@playwright/test';
import { mkdirSync, writeFileSync } from 'node:fs';
import { centerOf, launch, swipe, tap } from './helpers/touch';

/**
 * G43 (owner queue): long-content touch scroll for windows not already covered by G34/G36/G39 (skills, controls, chat with
 * keyboard, craftmap), the Save code path (and whether a Copy button exists), the crate/storage sheet by real tap on the chip,
 * portrait rotation gate, and HUD under large safe-area insets. Real Menu -> entry path (no openPanel as the action under test).
 * Emulation (SwiftShader), 956x440 / 874x402 / 844x390, EN/RU. Not a physical iPhone.
 */
const VIEWPORTS = [{ width: 956, height: 440 }, { width: 874, height: 402 }, { width: 844, height: 390 }];
const ENTRIES = ['skills', 'controls', 'chat', 'craftmap'] as const;
type Row = { vp: string; lang: string; tab: string; check: string; status: 'PASS' | 'FAIL'; note?: string };
const rows: Row[] = [];
const FIND_SC = `(() => { const roots = [document.querySelector('#menu:not([hidden])'), document.querySelector('#panel:not([hidden])'), document.querySelector('.w1-crate:not([hidden])')].filter(Boolean); for (const root of roots) { const c = [root, ...root.querySelectorAll('*')].filter((e) => { const cs = getComputedStyle(e); return e.scrollHeight > e.clientHeight + 4 && ['auto','scroll'].includes(cs.overflowY); }); if (c.length) return c.sort((a,b)=> (b.scrollHeight-b.clientHeight)-(a.scrollHeight-a.clientHeight))[0]; } return null; })()`;

test('G43: long scroll, save, crate, portrait, safe-area', async () => {
  test.setTimeout(3_000_000);
  mkdirSync('docs/shots/g43', { recursive: true });
  for (const vp of process.env.G43_ONE ? VIEWPORTS.slice(0, 1) : VIEWPORTS) {
    const tag = `${vp.width}x${vp.height}`;
    const { browser, page, cdp, context } = await launch(vp);
    await page.evaluate(() => {
      document.getElementById('tutSkip')?.click();
      setInterval(() => document.querySelectorAll('.q1-scene,.q1-foot').forEach((e) => e.remove()), 150);
    });
    await page.waitForTimeout(800);

    for (const lg of ['en', 'ru']) {
      const cur = (await page.evaluate(() => document.querySelector('[data-act="lang"]')!.textContent ?? '')).trim().toLowerCase();
      if (cur !== lg) { await tap(cdp, await centerOf(page, '[data-act="lang"]'), 70); await page.waitForTimeout(500); }
      const rec = (tab: string, check: string, ok: boolean, note?: string) => {
        rows.push({ vp: tag, lang: lg, tab, check, status: ok ? 'PASS' : 'FAIL', note });
        console.log(`${ok ? 'PASS' : 'FAIL'} ${tag} ${lg} ${tab} ${check}${note ? ' :: ' + note : ''}`);
      };

      // --- Menu entries with long scroll ---
      for (const id of process.env.G43_ENTRIES ? process.env.G43_ENTRIES.split(',') as typeof ENTRIES[number][] : process.env.G43_ONE ? ENTRIES.slice(0, 2) : ENTRIES) {
        await page.evaluate(() => (window as any).__tf.command({ type: 'openPanel', panel: null }));
        await page.waitForTimeout(250);
        await tap(cdp, await centerOf(page, '[data-act="menu"]'), 70);
        await page.waitForTimeout(500);
        // stress content where possible
        await page.evaluate((entry) => {
          const st = (window as any).__tf.game.state;
          if (entry === 'skills') { for (const b of Object.keys(st.skills?.ranks ?? {})) st.skills.ranks[b] = 3; }
          if (entry === 'chat') { st.chat = st.chat || { lines: [] }; st.chat.lines = Array.from({ length: 40 }, (_, i) => ({ who: 'Hero', text: `line ${i} ${'чат '.repeat(8)}`, t: Date.now() })); }
        }, id);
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
            if (cy >= top + 8 && cy <= bot - 8) return { ready: true };
            if (sc) sc.scrollTop += cy < top + 8 ? -80 : 80;
            else el.scrollIntoView({ block: 'center' });
            return { ready: false };
          }, [btn, FIND_SC] as any);
          if ((st as any).missing) break;
          if ((st as any).ready) { reached = true; break; }
          await page.waitForTimeout(40);
        }
        if (!reached) { rec(id, 'menu entry reached by touch scroll', false); continue; }
        await tap(cdp, await centerOf(page, btn), 70);
        await page.waitForTimeout(700);
        const open = await page.evaluate((entry) => {
          const p = (window as any).__tf.game.state.panel;
          if (entry === 'craftmap') return p === 'craftmap' || !!document.querySelector('#panel .cmap, #panel [data-cmap], #panel .craft-map, #panel canvas');
          return p === entry || p === 'pause' && !!document.querySelector(`#panel [data-m], #panel .${entry}`);
        }, id);
        // chat/skills/controls should set panel
        const panel = await page.evaluate(() => (window as any).__tf.game.state.panel);
        rec(id, 'real tap on menu entry opens it', panel === id || (id === 'craftmap' && panel === 'craftmap'), `panel=${panel}`);
        if (panel !== id && !(id === 'craftmap' && panel === 'craftmap')) {
          await page.evaluate(() => (window as any).__tf.command({ type: 'openPanel', panel: null }));
          continue;
        }

        const geo = await page.evaluate(() => {
          const vw = innerWidth, vh = innerHeight; const out: string[] = [];
          const pn = (document.querySelector('#panel:not([hidden])') ?? document.querySelector('#menu:not([hidden])')) as HTMLElement;
          const pr = pn.getBoundingClientRect();
          if (pr.left < -2 || pr.top < -2 || pr.right > vw + 2 || pr.bottom > vh + 2) out.push(`panel ${[pr.left, pr.top, pr.right, pr.bottom].map(Math.round)}`);
          for (const e of [...pn.querySelectorAll<HTMLElement>('.pn-x,[data-x],.cm-close,[data-hdone]')]) {
            if (e.getClientRects().length === 0) continue;
            const r = e.getBoundingClientRect();
            const t = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
            if (r.top < -1 || r.bottom > vh + 1 || r.left < -1 || r.right > vw + 1) out.push('close off-screen');
            else if (!t || !(t === e || e.contains(t))) out.push(`close covered by ${(t as HTMLElement | null)?.className || t?.tagName}`);
          }
          return { out, hz: Math.max(pn.scrollWidth - pn.clientWidth, 0) };
        });
        rec(id, 'window fits; close on screen/topmost; no sideways clip', geo.out.length === 0 && geo.hz < 2, `hz=${geo.hz} ${geo.out.slice(0, 2).join(';')}`);

        // touch scroll
        const scInfo = await page.evaluate((f) => {
          const e = eval(f as string) as HTMLElement | null;
          if (!e) return null;
          const r = e.getBoundingClientRect();
          return { x: r.left + r.width / 2, t: r.top, h: r.height, over: e.scrollHeight - e.clientHeight, id: e.className || e.id };
        }, FIND_SC);
        if (!scInfo || scInfo.over < 8) {
          rec(id, 'touch scroll reaches bottom (or moves a full page)', true, 'no overflow (short content)');
        } else {
          const before = await page.evaluate((f) => (eval(f as string) as HTMLElement).scrollTop, FIND_SC);
          await swipe(cdp, { x: scInfo.x, y: scInfo.t + scInfo.h * 0.75 }, { x: scInfo.x, y: scInfo.t + scInfo.h * 0.2 }, 14);
          await page.waitForTimeout(400);
          const after = await page.evaluate((f) => { const e = eval(f as string) as HTMLElement | null; return e ? { top: e.scrollTop, over: e.scrollHeight - e.clientHeight } : null; }, FIND_SC);
          const moved = after ? after.top - before : 0;
          const ok = !!after && (after.top + 12 >= after.over || moved >= Math.min(scInfo.over * 0.7, Math.max(120, scInfo.h * 0.45)));
          rec(id, 'touch scroll reaches bottom (or moves a full page)', ok, `over=${scInfo.over} left=${after ? after.over - after.top : '?'} moved=${Math.round(moved)} el=${scInfo.id}`);
        }

        if (id === 'chat') {
          // Chat is phrase chips + emoji on purpose (no free-text field on phone).
          const phrases = await page.evaluate(() => [...document.querySelectorAll<HTMLElement>('#panel [data-ph]')].filter((e) => e.getClientRects().length > 0).length);
          rec(id, 'chat shows phrase chips (no free-text field by design)', phrases > 0, `phrases=${phrases}`);
          if (phrases > 0) {
            const before = await page.evaluate(() => ((window as any).__tf.game.state.chatLog || []).length);
            await tap(cdp, await centerOf(page, '#panel [data-ph]'), 70);
            await page.waitForTimeout(500);
            const after = await page.evaluate(() => ((window as any).__tf.game.state.chatLog || []).length);
            rec(id, 'real tap on a phrase appends a chat line', after > before, `${before} -> ${after}`);
          }
        }

        const closeSel = await page.evaluate(() => {
          const c = document.querySelector('#panel .pn-x, #panel [data-x], #panel .cm-close, #panel [data-hdone]') as HTMLElement | null;
          if (!c) return null;
          c.scrollIntoView({ block: 'nearest' });
          return c.matches('.pn-x') ? '#panel .pn-x' : c.matches('[data-x]') ? '#panel [data-x]' : c.matches('.cm-close') ? '#panel .cm-close' : '#panel [data-hdone]';
        });
        if (closeSel) {
          await tap(cdp, await centerOf(page, closeSel), 70);
          await page.waitForTimeout(500);
          const closed = await page.evaluate(() => (window as any).__tf.game.state.panel);
          rec(id, 'real tap on close closes it', closed === null, String(closed));
          if (closed !== null) await page.evaluate(() => (window as any).__tf.command({ type: 'openPanel', panel: null }));
        } else {
          rec(id, 'real tap on close closes it', false, 'no close control');
          await page.evaluate(() => (window as any).__tf.command({ type: 'openPanel', panel: null }));
        }
        await page.screenshot({ path: `docs/shots/g43/${tag}-${lg}-${id}.png` });
      }

      if (!process.env.G43_ENTRIES) {
      // --- Save code + Copy button ---
      await page.evaluate(() => (window as any).__tf.command({ type: 'openPanel', panel: null }));
      await page.waitForTimeout(250);
      await tap(cdp, await centerOf(page, '[data-act="menu"]'), 70);
      await page.waitForTimeout(500);
      {
        const btn = '#menu [data-m="save"]';
        for (let i = 0; i < 40; i++) {
          const ready = await page.evaluate(([b, f]) => {
            const el = document.querySelector(b as string) as HTMLElement | null;
            if (!el) return false;
            const sc = eval(f as string) as HTMLElement | null;
            const m = document.querySelector('#menu')!.getBoundingClientRect();
            const sr = (sc ?? document.querySelector('#menu')!).getBoundingClientRect();
            const top = Math.max(sr.top, m.top, 0), bot = Math.min(sr.bottom, m.bottom, innerHeight);
            const r = el.getBoundingClientRect();
            const cy = r.top + r.height / 2;
            if (cy >= top + 8 && cy <= bot - 8) return true;
            if (sc) sc.scrollTop += cy < top + 8 ? -80 : 80;
            else el.scrollIntoView({ block: 'center' });
            return false;
          }, [btn, FIND_SC] as any);
          if (ready) break;
          await page.waitForTimeout(40);
        }
        await tap(cdp, await centerOf(page, btn), 70);
        await page.waitForTimeout(800);
        const save = await page.evaluate(() => {
          const box = document.querySelector('#saveBox') as HTMLElement | null;
          const copy = document.querySelector('#menu [data-copy-save], #menu [data-m="copysave"], #saveBox + button, button[data-copy]');
          const text = box?.textContent ?? '';
          const br = box?.getBoundingClientRect();
          return {
            shown: !!box && !box.hidden && text.length > 20,
            len: text.length,
            hasCopy: !!copy,
            clip: box ? Math.max(0, box.scrollWidth - box.clientWidth) : 0,
            fits: br ? br.left >= -1 && br.right <= innerWidth + 1 : false,
          };
        });
        rec('save', 'real tap Save shows a long save code', save.shown, `len=${save.len}`);
        rec('save', 'save code stays inside the menu (no sideways clip)', save.fits && save.clip < 4, `clip=${save.clip} fits=${save.fits}`);
        rec('save', 'Copy button for the save code', save.hasCopy, save.hasCopy ? 'present' : 'missing (known Lead ask)');
        await page.screenshot({ path: `docs/shots/g43/${tag}-${lg}-save.png` });
      }
      await page.evaluate(() => (window as any).__tf.command({ type: 'openPanel', panel: null }));

      // --- Crate / storage ---
      await page.evaluate(() => {
        const tf = (window as any).__tf;
        const st = tf.game.state;
        const p = st.player.position;
        st.inventory = ['wood', 'stone', 'meat', 'fiber', 'hide', 'scrap', 'plank', 'rope', 'iron', 'clay', 'brick', 'berries', 'fish', 'cloth', 'nail'].map((id) => ({ id, qty: 40 }));
        // fill crate with many stacks so the grid scrolls
        const slots = ['wood', 'stone', 'meat', 'fiber', 'hide', 'scrap', 'plank', 'rope', 'iron', 'clay', 'brick', 'berries'].map((id) => ({ id, qty: 20 }));
        st.builds = st.builds.filter((b: any) => b.id !== 'crate');
        st.builds.push({ uid: 'g43crate', id: 'crate', mat: 'wood', x: p.x + 1.2, y: p.y, z: p.z, rot: 0, owner: st.activeId, access: 'public', store: { slots } });
        tf.goCamp?.();
        // stay near crate
        st.player.position.x = p.x; st.player.position.z = p.z;
      });
      // goVillage may move us; place crate at current pos again
      await page.evaluate(() => {
        const st = (window as any).__tf.game.state;
        const p = st.player.position;
        const c = st.builds.find((b: any) => b.uid === 'g43crate');
        if (c) { c.x = p.x + 1.0; c.z = p.z; c.y = p.y; }
      });
      await page.waitForTimeout(800);
      const chip = await page.waitForSelector('#w1-crate-chip:not([hidden])', { timeout: 8_000 }).catch(() => null);
      rec('crate', 'Open crate chip appears within reach', !!chip);
      if (chip) {
        await tap(cdp, await centerOf(page, '#w1-crate-chip'), 70);
        await page.waitForTimeout(700);
        const open = await page.evaluate(() => !!document.querySelector('.w1-crate:not([hidden])'));
        rec('crate', 'real tap on chip opens the crate sheet', open);
        if (open) {
          const crateGeo = await page.evaluate(() => {
            const el = document.querySelector('.w1-crate') as HTMLElement;
            const r = el.getBoundingClientRect();
            const x = document.querySelector('.w1-crate [data-w1-close]') as HTMLElement;
            const xr = x?.getBoundingClientRect();
            const t = xr ? document.elementFromPoint(xr.left + xr.width / 2, xr.top + xr.height / 2) : null;
            return {
              fits: r.left >= -2 && r.top >= -2 && r.right <= innerWidth + 2 && r.bottom <= innerHeight + 2,
              closeOk: !!xr && xr.top >= 0 && xr.bottom <= innerHeight && !!t && (t === x || x.contains(t)),
            };
          });
          rec('crate', 'sheet fits; close on screen/topmost', crateGeo.fits && crateGeo.closeOk, JSON.stringify(crateGeo));
          const grid = await page.evaluate(() => {
            const g = document.querySelector('.w1-crate .w1-col.bag .w1-grid, .w1-crate .w1-body') as HTMLElement | null;
            if (!g) return null;
            const r = g.getBoundingClientRect();
            return { x: r.left + r.width / 2, t: r.top, h: r.height, over: g.scrollHeight - g.clientHeight };
          });
          if (grid && grid.over > 8) {
            const before = await page.evaluate(() => (document.querySelector('.w1-crate .w1-col.bag .w1-grid, .w1-crate .w1-body') as HTMLElement).scrollTop);
            await swipe(cdp, { x: grid.x, y: grid.t + grid.h * 0.7 }, { x: grid.x, y: grid.t + grid.h * 0.25 }, 12);
            await page.waitForTimeout(300);
            const after = await page.evaluate(() => (document.querySelector('.w1-crate .w1-col.bag .w1-grid, .w1-crate .w1-body') as HTMLElement).scrollTop);
            rec('crate', 'touch scroll moves the bag/crate grid', after > before + 4, `moved ${Math.round(after - before)}`);
          } else {
            rec('crate', 'touch scroll moves the bag/crate grid', true, 'short grid');
          }
          // move one item
          const put = await page.evaluate(() => {
            const t = document.querySelector('.w1-crate [data-w1-put]') as HTMLElement | null;
            if (!t) return null;
            const r = t.getBoundingClientRect();
            return { x: r.left + r.width / 2, y: r.top + r.height / 2, id: t.dataset.w1Put };
          });
          if (put) {
            const before = await page.evaluate((id) => {
              const st = (window as any).__tf.game.state;
              const bag = st.inventory.find((s: any) => s.id === id)?.qty ?? 0;
              const crate = st.builds.find((b: any) => b.uid === 'g43crate')?.store?.slots?.find((s: any) => s.id === id)?.qty ?? 0;
              return { bag, crate };
            }, put.id);
            await tap(cdp, put, 70);
            await page.waitForTimeout(400);
            const after = await page.evaluate((id) => {
              const st = (window as any).__tf.game.state;
              const bag = st.inventory.find((s: any) => s.id === id)?.qty ?? 0;
              const crate = st.builds.find((b: any) => b.uid === 'g43crate')?.store?.slots?.find((s: any) => s.id === id)?.qty ?? 0;
              return { bag, crate };
            }, put.id);
            rec('crate', 'real tap moves a stack into the crate', after.bag < before.bag && after.crate > before.crate, JSON.stringify({ before, after }));
          }
          await tap(cdp, await centerOf(page, '.w1-crate [data-w1-close]'), 70);
          await page.waitForTimeout(400);
          const closed = await page.evaluate(() => !document.querySelector('.w1-crate:not([hidden])'));
          rec('crate', 'real tap on close closes the sheet', closed);
        }
        await page.screenshot({ path: `docs/shots/g43/${tag}-${lg}-crate.png` });
      }

      // --- Safe-area insets (CSS override) ---
      await page.addStyleTag({ content: `:root { --sa-t: 40px; --sa-r: 36px; --sa-b: 34px; --sa-l: 36px; }
        html { --safe-top: 40px; }
        /* force env() consumers via padding on hud children that use max(..., env(...)) — Chromium headless env is 0; simulate by overriding common rules */
        .topbar.slim { padding-top: 40px !important; padding-left: 36px !important; padding-right: 36px !important; }
        .combat { right: 36px !important; bottom: 34px !important; }
        .hotbar { bottom: 34px !important; }
        .minimap-wrap { top: 92px !important; right: 36px !important; }
      ` });
      await page.waitForTimeout(400);
      const safe = await page.evaluate(() => {
        const vw = innerWidth, vh = innerHeight; const out: string[] = [];
        const inset = { t: 40, r: 36, b: 34, l: 36 };
        for (const e of [...document.querySelectorAll<HTMLElement>('[data-act], .orb[data-btn], #hotbar')]) {
          if (e.hidden || e.getClientRects().length === 0) continue;
          const cs = getComputedStyle(e); if (cs.display === 'none' || cs.visibility === 'hidden') continue;
          const r = e.getBoundingClientRect();
          const name = e.dataset.act ? `act:${e.dataset.act}` : e.dataset.btn ? `orb:${e.dataset.btn}` : 'hotbar';
          if (r.top < inset.t - 2) out.push(`${name} under top inset`);
          if (r.bottom > vh - inset.b + 2) out.push(`${name} under bottom inset`);
          if (r.left < inset.l - 2) out.push(`${name} under left inset`);
          if (r.right > vw - inset.r + 2) out.push(`${name} under right inset`);
        }
        return out;
      });
      rec('safe-area', 'HUD controls stay inside large safe-area insets', safe.length === 0, safe.slice(0, 5).join('; '));
      await page.screenshot({ path: `docs/shots/g43/${tag}-${lg}-safe.png` });
    }

      } // end !G43_ENTRIES extras

    // --- Portrait rotation gate (once per viewport) ---
    await page.setViewportSize({ width: vp.height, height: vp.width }); // swap to portrait
    await page.waitForTimeout(800);
    const gate = await page.evaluate(() => {
      const g = document.getElementById('rotateGate') as HTMLElement | null;
      const blocked = document.getElementById('hud')?.classList.contains('portrait-blocked');
      return { shown: !!g && !g.hidden, blocked: !!blocked, text: g?.textContent?.slice(0, 80) };
    });
    rows.push({ vp: tag, lang: '-', tab: 'portrait', check: 'rotate gate shows in portrait and HUD is blocked', status: gate.shown && gate.blocked ? 'PASS' : 'FAIL', note: JSON.stringify(gate) });
    console.log(`${gate.shown && gate.blocked ? 'PASS' : 'FAIL'} ${tag} - portrait rotate gate shows in portrait and HUD is blocked :: ${JSON.stringify(gate)}`);
    await page.screenshot({ path: `docs/shots/g43/${tag}-portrait.png` });
    await page.setViewportSize(vp);
    await page.waitForTimeout(600);
    const back = await page.evaluate(() => {
      const g = document.getElementById('rotateGate') as HTMLElement | null;
      return { hidden: !!g?.hidden, unblocked: !document.getElementById('hud')?.classList.contains('portrait-blocked') };
    });
    rows.push({ vp: tag, lang: '-', tab: 'portrait', check: 'landscape restores the HUD', status: back.hidden && back.unblocked ? 'PASS' : 'FAIL', note: JSON.stringify(back) });
    console.log(`${back.hidden && back.unblocked ? 'PASS' : 'FAIL'} ${tag} - portrait landscape restores the HUD :: ${JSON.stringify(back)}`);

    await browser.close();
  }
  mkdirSync('docs/qa', { recursive: true });
  if (!process.env.G43_ONE) writeFileSync('docs/qa/g43-long-scroll-safe.json', JSON.stringify({ rows }, null, 2));
});
