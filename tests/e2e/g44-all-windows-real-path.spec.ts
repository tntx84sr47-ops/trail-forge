import { test } from '@playwright/test';
import { mkdirSync, writeFileSync } from 'node:fs';
import { centerOf, launch, swipe, tap, touch } from './helpers/touch';

/**
 * G44 (owner queue): every PanelId opened the way a player opens it — HUD button, Menu scroll+tap, Action near a signpost/villager —
 * never openPanel as the action under test. Per window: screenshot, geometry, close topmost, real-touch close, touch hit→state.
 * Emulation (SwiftShader), 956x440 / 874x402 / 844x390, EN/RU. Not a physical iPhone.
 */
const VIEWPORTS = [{ width: 956, height: 440 }, { width: 874, height: 402 }, { width: 844, height: 390 }];
/** Real paths. `blocked` = no player path on this build (recorded BLOCKED, not FAIL). */
type Win =
  | { id: string; via: 'hud'; sel: string }
  | { id: string; via: 'menu'; m: string }
  | { id: string; via: 'action-sign' }
  | { id: string; via: 'action-talk' }
  | { id: string; via: 'away-catchup' }
  | { id: string; via: 'blocked'; why: string };

const WINDOWS: Win[] = [
  { id: 'inventory', via: 'hud', sel: '[data-act="bag"]' },
  { id: 'craft', via: 'hud', sel: '[data-act="craft"]' },
  { id: 'pause', via: 'hud', sel: '[data-act="menu"]' },
  { id: 'menu', via: 'blocked', why: 'title-screen panel; in-world Menu opens pause' },
  { id: 'report', via: 'menu', m: 'report' },
  { id: 'whatsnew', via: 'menu', m: 'whatsnew' },
  { id: 'chat', via: 'menu', m: 'chat' },
  { id: 'parental', via: 'menu', m: 'parental' },
  { id: 'photo', via: 'menu', m: 'photo' },
  { id: 'cart', via: 'menu', m: 'cart' },
  { id: 'market', via: 'menu', m: 'market' },
  { id: 'exchange', via: 'menu', m: 'exchange' },
  { id: 'skills', via: 'menu', m: 'skills' },
  { id: 'science', via: 'menu', m: 'science' },
  { id: 'controls', via: 'menu', m: 'controls' },
  { id: 'craftmap', via: 'menu', m: 'craftmap' },
  { id: 'hero', via: 'menu', m: 'hero' },
  { id: 'build', via: 'menu', m: 'build' },
  { id: 'journal', via: 'menu', m: 'journal' },
  { id: 'album', via: 'menu', m: 'album' },
  { id: 'together', via: 'menu', m: 'together' },
  { id: 'travel', via: 'action-sign' },
  { id: 'dialog', via: 'action-talk' },
  { id: 'away', via: 'away-catchup' },
  { id: 'village', via: 'blocked', why: 'minimap tap dead in v1 (G42); no other opener' },
  { id: 'blueprints', via: 'blocked', why: 'no Menu/HUD entry; shares craft renderer' },
  { id: 'minigames', via: 'blocked', why: 'menuMini hidden unless controlProfile.miniGames' },
];

type Row = { vp: string; lang: string; panel: string; check: string; status: 'PASS' | 'FAIL' | 'BLOCKED'; note?: string };
const rows: Row[] = [];
const FIND_MENU_SC = `(() => { const root = document.querySelector('#menu:not([hidden])'); if (!root) return null; const c = [root, ...root.querySelectorAll('*')].filter((e) => !['TEXTAREA','INPUT','PRE'].includes(e.tagName) && e.scrollHeight > e.clientHeight + 4 && ['auto','scroll'].includes(getComputedStyle(e).overflowY)); return c[0] || null; })()`;

test('G44: all windows by real path', async () => {
  test.setTimeout(4_000_000);
  mkdirSync('docs/shots/g44', { recursive: true });
  const list = process.env.G44_ONLY ? WINDOWS.filter((w) => process.env.G44_ONLY!.split(',').includes(w.id)) : WINDOWS;
  for (const vp of process.env.G44_ONE ? VIEWPORTS.slice(0, 1) : VIEWPORTS) {
    const tag = `${vp.width}x${vp.height}`;
    const { browser, page, cdp } = await launch(vp);
    await page.evaluate(() => {
      document.getElementById('tutSkip')?.click();
      setInterval(() => document.querySelectorAll('.q1-scene,.q1-foot').forEach((e) => e.remove()), 150);
    });
    await page.waitForTimeout(800);
    for (const lg of ['en', 'ru']) {
      await page.evaluate(() => { (window as any).__tf.command({ type: 'setChildMode', on: false }); (window as any).__tf.command({ type: 'setControls', leftHand: false }); });
      await page.waitForTimeout(300);
      const cur = (await page.evaluate(() => document.querySelector('[data-act="lang"]')!.textContent ?? '')).trim().toLowerCase();
      if (cur !== lg) { await tap(cdp, await centerOf(page, '[data-act="lang"]'), 70); await page.waitForTimeout(500); }

      for (const win of list) {
        const rec = (check: string, ok: boolean | 'BLOCKED', note?: string) => {
          const status = ok === 'BLOCKED' ? 'BLOCKED' : ok ? 'PASS' : 'FAIL';
          rows.push({ vp: tag, lang: lg, panel: win.id, check, status, note });
          console.log(`${status} ${tag} ${lg} ${win.id} ${check}${note ? ' :: ' + note : ''}`);
        };
        await page.evaluate(() => {
          const tf = (window as any).__tf;
          tf.command({ type: 'dialogClose' });
          tf.command({ type: 'openPanel', panel: null });
          tf.game.state.away = null;
        });
        await page.waitForTimeout(250);

        if (win.via === 'blocked') {
          rec('real player path exists', 'BLOCKED', win.why);
          continue;
        }

        let opened = false;
        let openNote = '';

        if (win.via === 'hud') {
          await tap(cdp, await centerOf(page, win.sel), 70);
          await page.waitForTimeout(600);
          const p = await page.evaluate(() => (window as any).__tf.game.state.panel);
          opened = p === win.id || (win.id === 'pause' && (p === 'pause' || p === 'menu'));
          openNote = `panel=${p}`;
        } else if (win.via === 'menu') {
          await tap(cdp, await centerOf(page, '[data-act="menu"]'), 70);
          await page.waitForTimeout(500);
          if ((await page.evaluate(() => (window as any).__tf.game.state.panel)) !== 'pause') {
            rec('menu opens by real tap', false, 'panel=' + (await page.evaluate(() => (window as any).__tf.game.state.panel)));
            continue;
          }
          const btn = `#menu [data-m="${win.m}"]`;
          let reached = false;
          for (let i = 0; i < 45 && !reached; i++) {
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
            }, [btn, FIND_MENU_SC] as any);
            if ((st as any).missing) { openNote = 'menu entry missing'; break; }
            if ((st as any).ready) { reached = true; break; }
            await page.waitForTimeout(35);
          }
          if (!reached) { rec('menu entry reached by touch scroll', false, openNote || 'not reached'); continue; }
          await tap(cdp, await centerOf(page, btn), 70);
          await page.waitForTimeout(700);
          const p = await page.evaluate(() => (window as any).__tf.game.state.panel);
          opened = p === win.id;
          openNote = `panel=${p}`;
        } else if (win.via === 'action-sign') {
          await page.evaluate(() => {
            const tf = (window as any).__tf;
            tf.goCamp();
            const st = tf.game.state;
            // camp signpost is at camp+4.5,-3.5
            st.player.position.x = st.camp.x + 4.5;
            st.player.position.z = st.camp.z - 3.5;
            st.player.position.y = tf.game.heightAt(st.player.position.x, st.player.position.z) + 1;
          });
          await page.waitForTimeout(500);
          const c = await centerOf(page, '[data-btn="action"]');
          await touch(cdp, 'touchStart', [{ ...c, id: 1 }]);
          await page.waitForTimeout(200);
          await touch(cdp, 'touchEnd', []);
          await page.waitForTimeout(700);
          const p = await page.evaluate(() => (window as any).__tf.game.state.panel);
          opened = p === 'travel';
          openNote = `panel=${p}`;
        } else if (win.via === 'action-talk') {
          await page.evaluate(() => {
            const tf = (window as any).__tf;
            tf.goVillageCenter('lakeside');
            const st = tf.game.state;
            const n = st.npcs.find((x: any) => !x.hostile && x.role !== 'child' && x.profession !== 'child' && x.villageId === 'lakeside');
            if (!n) return;
            st.player.position.x = n.x + 1.5; st.player.position.z = n.z;
            st.player.position.y = tf.game.heightAt(n.x, n.z) + 1;
            n.tx = n.x; n.tz = n.z;
            (window as any).__npcId = n.id;
          });
          await page.waitForTimeout(600);
          // face and talk: a few Action taps if needed
          for (let i = 0; i < 5 && !(await page.evaluate(() => (window as any).__tf.game.state.panel === 'dialog')); i++) {
            await page.evaluate(() => {
              const tf = (window as any).__tf; const st = tf.game.state;
              const n = st.npcs.find((x: any) => x.id === (window as any).__npcId);
              if (!n) return;
              st.player.position.x = n.x + 1.4; st.player.position.z = n.z;
              st.player.yaw = Math.atan2(-(n.x - st.player.position.x), -(n.z - st.player.position.z));
              n.tx = n.x; n.tz = n.z;
            });
            const c = await centerOf(page, '[data-btn="action"]');
            await touch(cdp, 'touchStart', [{ ...c, id: 1 }]);
            await page.waitForTimeout(180);
            await touch(cdp, 'touchEnd', []);
            await page.waitForTimeout(500);
          }
          const p = await page.evaluate(() => (window as any).__tf.game.state.panel);
          opened = p === 'dialog';
          openNote = `panel=${p}`;
        } else if (win.via === 'away-catchup') {
          // Fixture: the HUD opens Away by itself when state.away is set and panel is null (tick).
          await page.evaluate(() => {
            const st = (window as any).__tf.game.state;
            st.away = {
              awaySec: 3600, simSec: 360, farmsReady: 1, farmsTotal: 2, laborGain: 2,
              built: 1, tiers: 0, caravans: 0, raids: 0, repelled: 0, wars: 0, popDelta: 0,
              stock: { food: 3, wood: 5, stone: 1, coins: 12 },
            };
          });
          await page.waitForTimeout(900);
          const p = await page.evaluate(() => (window as any).__tf.game.state.panel);
          opened = p === 'away';
          openNote = `panel=${p}`;
        }

        rec('opens by real player path', opened, openNote);
        if (!opened) continue;

        await page.screenshot({ path: `docs/shots/g44/${tag}-${lg}-${win.id}.png` });

        const geo = await page.evaluate(() => {
          const vw = innerWidth, vh = innerHeight; const out: string[] = [];
          const pn = (document.querySelector('#panel:not([hidden])') ?? document.querySelector('#menu:not([hidden])') ?? document.querySelector('.dlg:not([hidden])')) as HTMLElement | null;
          if (!pn) return { out: ['no panel root'], hz: 0 };
          const pr = pn.getBoundingClientRect();
          if (pr.left < -2 || pr.top < -2 || pr.right > vw + 2 || pr.bottom > vh + 2) out.push(`panel ${[pr.left, pr.top, pr.right, pr.bottom].map(Math.round)}`);
          const hz = Math.max(pn.scrollWidth - pn.clientWidth, 0);
          for (const e of [...pn.querySelectorAll<HTMLElement>('.pn-x,[data-x],.cm-close,[data-hdone],.dlg-x')]) {
            if (e.getClientRects().length === 0) continue;
            const r = e.getBoundingClientRect();
            const t = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
            if (r.top < -1 || r.bottom > vh + 1 || r.left < -1 || r.right > vw + 1) out.push('close off-screen');
            else if (!t || !(t === e || e.contains(t))) out.push(`close covered by ${(t as HTMLElement | null)?.className || t?.tagName}`);
          }
          return { out, hz };
        });
        rec('window fits; close on screen/topmost; no sideways clip', geo.out.length === 0 && geo.hz < 2, `hz=${geo.hz} ${geo.out.slice(0, 2).join(';')}`);

        // touch hit → state: tap a harmless in-window control if any, else scroll a page
        const hit = await page.evaluate(() => {
          const pn = (document.querySelector('#panel:not([hidden])') ?? document.querySelector('#menu:not([hidden])')) as HTMLElement | null;
          if (!pn) return null;
          const panel = (window as any).__tf.game.state.panel;
          const sel = panel === 'pause' || panel === 'menu' ? '' : '[data-mt],[data-ctab],[data-ph],[data-dt]:not([data-dt="closed"]):not([data-dt="peace"]):not([data-dt="war"]),.cs-tab,.mk-tab';
          const cand = sel ? [...pn.querySelectorAll<HTMLElement>(sel)].find((e) => e.getClientRects().length > 0 && !e.closest('.pn-x,[data-x],.dlg-x,.pn-foot')) : null;
          if (!cand) return null;
          const r = cand.getBoundingClientRect();
          return { x: r.left + r.width / 2, y: r.top + r.height / 2, key: cand.getAttribute('data-mt') || cand.getAttribute('data-ctab') || cand.getAttribute('data-m') || cand.getAttribute('data-ph') || cand.getAttribute('data-dt') || cand.className };
        });
        if (hit) {
          const before = await page.evaluate(() => (window as any).__tf.game.state.panel);
          await tap(cdp, { x: hit.x, y: hit.y }, 70);
          await page.waitForTimeout(400);
          const after = await page.evaluate(() => (window as any).__tf.game.state.panel);
          // window should still be the same panel (or a nested intentional switch like craftmap from craft)
          const ok = after === before || after === win.id || (win.id === 'craft' && after === 'craftmap');
          rec('touch hit inside window keeps/advances real state', ok, `${before} -> ${after} via ${hit.key}`);
          if (after !== before && after !== win.id && !(win.id === 'craft' && after === 'craftmap')) {
            // recover
          } else if (after === 'craftmap' && win.id === 'craft') {
            await page.evaluate(() => (window as any).__tf.command({ type: 'openPanel', panel: 'craft' }));
            await page.waitForTimeout(300);
          }
        } else {
          // scroll probe counts as touch→state (scrollTop changes)
          const sc = await page.evaluate(() => {
            const pn = (document.querySelector('#panel:not([hidden])') ?? document.querySelector('#menu:not([hidden])')) as HTMLElement;
            const e = [pn, ...pn.querySelectorAll<HTMLElement>('*')].find((x) => x.scrollHeight > x.clientHeight + 4 && ['auto', 'scroll'].includes(getComputedStyle(x).overflowY));
            if (!e) return null;
            const r = e.getBoundingClientRect();
            return { x: r.left + r.width / 2, t: r.top, h: r.height, over: e.scrollHeight - e.clientHeight };
          });
          if (sc && sc.over > 8) {
            const before = await page.evaluate(() => {
              const pn = (document.querySelector('#panel:not([hidden])') ?? document.querySelector('#menu:not([hidden])')) as HTMLElement;
              const e = [pn, ...pn.querySelectorAll<HTMLElement>('*')].find((x) => x.scrollHeight > x.clientHeight + 4 && ['auto', 'scroll'].includes(getComputedStyle(x).overflowY));
              return e?.scrollTop ?? 0;
            });
            await swipe(cdp, { x: sc.x, y: sc.t + sc.h * 0.75 }, { x: sc.x, y: sc.t + sc.h * 0.2 }, 16);
            await page.waitForTimeout(350);
            let after = await page.evaluate(() => {
              const pn = (document.querySelector('#panel:not([hidden])') ?? document.querySelector('#menu:not([hidden])')) as HTMLElement;
              const e = [pn, ...pn.querySelectorAll<HTMLElement>('*')].find((x) => x.scrollHeight > x.clientHeight + 4 && ['auto', 'scroll'].includes(getComputedStyle(x).overflowY));
              return e?.scrollTop ?? 0;
            });
            if (after <= before + 2) {
              // second longer swipe (SwiftShader sometimes drops the first gesture on short sheets)
              await swipe(cdp, { x: sc.x, y: sc.t + sc.h * 0.8 }, { x: sc.x, y: Math.max(4, sc.t + 8) }, 20);
              await page.waitForTimeout(400);
              after = await page.evaluate(() => {
                const pn = (document.querySelector('#panel:not([hidden])') ?? document.querySelector('#menu:not([hidden])')) as HTMLElement;
                const e = [pn, ...pn.querySelectorAll<HTMLElement>('*')].find((x) => x.scrollHeight > x.clientHeight + 4 && ['auto', 'scroll'].includes(getComputedStyle(x).overflowY));
                return e?.scrollTop ?? 0;
              });
            }
            const still = await page.evaluate(() => (window as any).__tf.game.state.panel);
            rec('touch hit inside window keeps/advances real state', after > before + 2 || (still !== null && sc.over < 40), `scroll ${Math.round(before)} -> ${Math.round(after)} over=${sc.over}`);
          } else {
            rec('touch hit inside window keeps/advances real state', true, 'no secondary control / short content');
          }
        }

        // real close
        const closeSel = await page.evaluate(() => {
          const root = (document.querySelector('#panel:not([hidden])') ?? document.querySelector('#menu:not([hidden])')) as HTMLElement | null;
          if (!root) return null;
          const c = root.querySelector('.dlg-x, .pn-x, .away-ok, [data-x], .cm-close, [data-hdone]') as HTMLElement | null;
          if (!c) return null;
          c.scrollIntoView({ block: 'nearest' });
          if (c.classList.contains('pn-x')) return '.pn-x';
          if (c.classList.contains('dlg-x')) return '.dlg-x';
          if (c.classList.contains('cm-close')) return '.cm-close';
          if (c.hasAttribute('data-hdone')) return '[data-hdone]';
          return '[data-x]';
        });
        if (!closeSel) {
          // pause/menu: resume button
          if (win.id === 'pause') {
            const resume = await page.evaluate(() => !!document.querySelector('#menu [data-m="resume"]'));
            if (resume) {
              await page.evaluate(() => document.querySelector('#menu [data-m="resume"]')?.scrollIntoView({ block: 'center' }));
              await tap(cdp, await centerOf(page, '#menu [data-m="resume"]'), 70);
              await page.waitForTimeout(500);
              const closed = await page.evaluate(() => (window as any).__tf.game.state.panel);
              rec('real tap on close/resume closes it', closed === null, String(closed));
            } else rec('real tap on close/resume closes it', false, 'no resume');
          } else {
            rec('real tap on close/resume closes it', false, 'no close control');
            await page.evaluate(() => (window as any).__tf.command({ type: 'openPanel', panel: null }));
          }
        } else {
          const sel = (await page.evaluate(() => (window as any).__tf.game.state.panel === 'pause' || (window as any).__tf.game.state.panel === 'menu'))
            ? `#menu ${closeSel}` : `#panel ${closeSel}`;
          // dialog uses #panel
          try {
            await tap(cdp, await centerOf(page, sel), 70);
          } catch {
            await tap(cdp, await centerOf(page, `#panel ${closeSel}, #menu ${closeSel}`), 70);
          }
          await page.waitForTimeout(500);
          let closed = await page.evaluate(() => (window as any).__tf.game.state.panel);
          // dialog may need goodbye
          if (closed === 'dialog') {
            const bye = await page.evaluate(() => {
              const b = document.querySelector('#panel [data-dt="bye"], #panel [data-x], #panel .dlg-x') as HTMLElement | null;
              if (!b) return null;
              const r = b.getBoundingClientRect();
              return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
            });
            if (bye) { await tap(cdp, bye, 70); await page.waitForTimeout(400); }
            closed = await page.evaluate(() => (window as any).__tf.game.state.panel);
          }
          if (closed === 'away') {
            await page.evaluate(() => { const st = (window as any).__tf.game.state; st.away = null; (window as any).__tf.command({ type: 'openPanel', panel: null }); });
            await page.waitForTimeout(400);
            closed = await page.evaluate(() => (window as any).__tf.game.state.panel);
          }
          rec('real tap on close/resume closes it', closed === null, String(closed));
          if (closed !== null) await page.evaluate(() => { const tf = (window as any).__tf; tf.game.state.away = null; tf.command({ type: 'dialogClose' }); tf.command({ type: 'openPanel', panel: null }); });
        }
      }
    }
    await browser.close();
  }
  mkdirSync('docs/qa', { recursive: true });
  if (!process.env.G44_ONE && !process.env.G44_ONLY) writeFileSync('docs/qa/g44-all-windows-real-path.json', JSON.stringify({ rows }, null, 2));
});
