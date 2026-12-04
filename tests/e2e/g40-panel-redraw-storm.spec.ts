import { test } from '@playwright/test';
import { mkdirSync, writeFileSync } from 'node:fs';
import { launch } from './helpers/touch';

/**
 * G40: a window that is open and idle must not be rebuilt every tick. A rebuild swaps the DOM under the finger: the touchend lands
 * on a removed button (no click) and a scroll gesture is cancelled (see G39). For every PanelId we open it in a village with a loaded
 * bag, wait, and count how often #panel gets its children replaced and how often the scroller element changes identity.
 * Emulation (SwiftShader, 1-5 fps), so counts are per wall second and only the zero / not-zero split is a verdict.
 */
const PANELS = ['inventory', 'craft', 'blueprints', 'build', 'journal', 'album', 'pause', 'menu', 'report', 'whatsnew', 'chat', 'parental', 'photo', 'science', 'controls', 'minigames', 'village', 'craftmap', 'travel', 'away', 'skills', 'together', 'cart', 'market', 'exchange', 'hero'];
const WATCH_MS = Number(process.env.G40_MS || 5000);
type Row = { why?: string[]; panel: string; opened: boolean; redraws: number; scrollerSwaps: number; frames: number; status: 'PASS' | 'FAIL' | 'N/A' };
const rows: Row[] = [];

test('G40: idle windows do not redraw', async () => {
  test.setTimeout(1_500_000);
  mkdirSync('docs/qa', { recursive: true });
  const { page } = await launch({ width: 844, height: 390 });
  await page.evaluate(() => { document.getElementById('tutSkip')?.click(); setInterval(() => document.querySelectorAll('.q1-scene,.q1-foot').forEach((e) => e.remove()), 150); });
  await page.waitForTimeout(800);
  for (const panel of process.env.G40_ONLY ? process.env.G40_ONLY.split(',') : PANELS) {
    await page.evaluate((p) => {
      const tf = (window as any).__tf; tf.command({ type: 'openPanel', panel: null }); tf.goVillageCenter('lakeside');
      const st = tf.game.state; st.coins = 5000;
      st.inventory = ['wood', 'stone', 'meat', 'fiber', 'hide', 'scrap', 'plank', 'rope', 'iron', 'clay', 'brick', 'berries', 'fish'].map((id) => ({ id, qty: 60 }));
      tf.command({ type: 'openPanel', panel: p });
    }, panel);
    await page.waitForTimeout(1200);
    const r = await page.evaluate((ms) => new Promise<{ opened: boolean; redraws: number; swaps: number; frames: number; why: string[] }>((res) => {
      const tf = (window as any).__tf; const pn = document.querySelector('#panel') as HTMLElement;
      const opened = tf.game.state.panel !== null && pn.childElementCount > 0;
      let redraws = 0, swaps = 0, frames = 0;
      const why: string[] = [];
      const snap = () => { const s = tf.game.state; const near = s.villages.find((v: any) => v.id === 'lakeside'); const o: Record<string, string> = { coins: String(s.coins), inv: JSON.stringify(s.inventory), stock: JSON.stringify(Object.fromEntries(Object.entries(near?.stock ?? {}).map(([k, v]: any) => [k, Math.floor(v)]))), packs: JSON.stringify(s.market?.packs), trades: JSON.stringify(s.market?.trades), fam: JSON.stringify(s.market?.family), par: JSON.stringify(s.market?.parcels), players: Object.keys(s.players).join(), mounted: String(s.player.mounted), panel: String(s.panel), near: String(near?.id) }; return o; };
      let prev = snap();
      const poll = setInterval(() => { const b = snap(); for (const k of Object.keys(b)) if (b[k] !== prev[k] && why.length < 8) why.push(`${k}: ${prev[k].slice(0, 80)} -> ${b[k].slice(0, 80)}`); prev = b; }, 150);
      const sc = () => pn.querySelector('.pn-scroll, .dlg-scroll, .cs-list, .mk-sheet');
      let last = sc();
      const mo = new MutationObserver((ms2) => { for (const m of ms2) if (m.target === pn || (m.target as HTMLElement).parentElement === pn) redraws++; const cur = sc(); if (cur !== last) { swaps++; last = cur; } });
      mo.observe(pn, { childList: true, subtree: true });
      const raf = () => { frames++; if (alive) requestAnimationFrame(raf); }; let alive = true; requestAnimationFrame(raf);
      setTimeout(() => { alive = false; clearInterval(poll); mo.disconnect(); res({ opened, redraws, swaps, frames, why }); }, ms);
    }), WATCH_MS);
    const status: Row['status'] = !r.opened ? 'N/A' : r.redraws === 0 && r.swaps === 0 ? 'PASS' : 'FAIL';
    rows.push({ panel, opened: r.opened, redraws: r.redraws, scrollerSwaps: r.swaps, frames: r.frames, status, why: r.why.length ? r.why : undefined });
    console.log(`${status} ${panel} opened=${r.opened} redraws=${r.redraws} scrollerSwaps=${r.swaps} frames=${r.frames}${r.why.length ? ' why=' + JSON.stringify(r.why) : ''}`);
  }
  writeFileSync('docs/qa/g40-panel-redraw-storm.json', JSON.stringify({ viewport: '844x390', watchMs: WATCH_MS, rows }, null, 2));
});
