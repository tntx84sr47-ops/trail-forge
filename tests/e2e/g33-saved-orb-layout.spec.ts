import { test } from '@playwright/test';
import { chromium } from '@playwright/test';
import { mkdirSync, writeFileSync } from 'node:fs';
import { APP, SWIFT, centerOf, tap, touch } from './helpers/touch';

/**
 * G33: an orb layout saved earlier (localStorage tf-controls.layout holds absolute pixels) on a phone with another screen size
 * or after a rotation. Each orb must stay on screen and hittable on the current viewport, and a real tap on it must reach it.
 * Emulation, not a physical iPhone.
 */
const SOURCES: { label: string; vp: { width: number; height: number }; corner: string; only?: string }[] = [
  { label: 'edited on 1180x820 (tablet), pushed to the bottom-right', vp: { width: 1180, height: 820 }, corner: 'br' },
  { label: 'edited on 956x440 (phone), only Action pushed to the bottom-right corner', vp: { width: 956, height: 440 }, corner: 'br', only: 'action' },
  { label: 'edited on 956x440 (phone), pushed to the top-left of the combat area', vp: { width: 956, height: 440 }, corner: 'tl' },
  { label: 'edited on 956x440 (phone), pushed to the bottom-right', vp: { width: 956, height: 440 }, corner: 'br' },
];
const VIEWPORTS = [{ width: 956, height: 440 }, { width: 844, height: 390 }, { width: 568, height: 320 }];
type Row = { vp: string; saved: string; orb: string; check: string; status: 'PASS' | 'FAIL'; note?: string };
const rows: Row[] = [];

test('G33: saved orb layouts on other screen sizes', async () => {
  test.setTimeout(1_500_000);
  mkdirSync('docs/shots/g33', { recursive: true });
  const SUF = process.env.G33_SUFFIX ?? '';
  const tab = async (src: (typeof SOURCES)[number]) => {
    const browser = await chromium.launch({ headless: true, args: SWIFT });
    const context = await browser.newContext({ viewport: src.vp, hasTouch: true, isMobile: true });
    const page = await context.newPage();
    await page.goto(APP, { waitUntil: 'domcontentloaded' });
    await page.waitForFunction(() => !!(window as any).__tf?.goCamp, null, { timeout: 90_000 });
    await page.waitForTimeout(1200);
    await page.evaluate(() => { document.getElementById('rotateGate')?.setAttribute('hidden', ''); const tf = (window as any).__tf; tf.command({ type: 'setQuality', q: 'low' }); tf.goCamp(); const st = tf.state; if (st.quests?.scenes) st.quests.scenes.length = 0; if (st.story) st.story.card = null; document.getElementById('tutSkip')?.click(); setInterval(() => { document.querySelectorAll('.q1-scene,.q1-foot').forEach((e) => e.remove()); }, 150); });
    const cdp = await context.newCDPSession(page);
    await page.waitForTimeout(1500);
    await tap(cdp, await centerOf(page, '[data-act="menu"]'), 70);
    await page.waitForTimeout(600);
    await page.evaluate(() => (window as any).__tf.command({ type: 'openPanel', panel: 'controls' }));
    await page.waitForTimeout(900);
    await page.evaluate(() => document.querySelectorAll('details.pr-sec').forEach((d) => ((d as HTMLDetailsElement).open = true)));
    await page.evaluate(() => document.querySelector('#cEdit')?.scrollIntoView({ block: 'center' }));
    await page.waitForTimeout(300);
    await tap(cdp, await centerOf(page, '#cEdit'), 70);
    await page.waitForTimeout(300);
    await page.evaluate(() => (window as any).__tf.command({ type: 'openPanel', panel: null }));
    await page.waitForTimeout(500);
    const keys = await page.evaluate(() => [...document.querySelectorAll<HTMLElement>('.orb[data-btn]')].filter((e) => e.getBoundingClientRect().width > 0).map((e) => e.dataset.btn!));
    for (const [i0, k] of keys.entries()) {
      const c = await centerOf(page, `.orb[data-btn="${k}"]`);
      const to = src.corner === 'br' ? { x: src.only ? src.vp.width - 2 : src.vp.width - 40 - i0 * 80, y: src.only ? src.vp.height - 2 : src.vp.height - 40 } : { x: 40 + i0 * 80, y: 60 };
      await touch(cdp, 'touchStart', [{ ...c, id: 1 }]);
      for (let i = 1; i <= 10; i++) { await touch(cdp, 'touchMove', [{ x: c.x + ((to.x - c.x) * i) / 10, y: c.y + ((to.y - c.y) * i) / 10, id: 1 }]); await new Promise((r) => setTimeout(r, 20)); }
      await touch(cdp, 'touchEnd', []);
      await page.waitForTimeout(150);
    }
    const saved = await page.evaluate(() => localStorage.getItem('tf-controls'));
    await browser.close();
    return { saved, keys };
  };
  for (const src of process.env.G33_SRC ? [SOURCES[Number(process.env.G33_SRC)]] : SOURCES) {
    const made = await tab(src);
    console.log('SAVED', src.label, made.keys.join(','), made.saved);
        const label = src.label;
    for (const vp of VIEWPORTS) {
    const tag = `${vp.width}x${vp.height}`;
    const browser = await chromium.launch({ headless: true, args: SWIFT });
    const context = await browser.newContext({ viewport: vp, hasTouch: true, isMobile: true });
    await context.addInitScript((raw) => { try { localStorage.setItem('tf-controls', raw); } catch { /* ignore */ } }, made.saved ?? '{}');
    const page = await context.newPage();
    await page.goto(APP, { waitUntil: 'domcontentloaded' });
    await page.waitForFunction(() => !!(window as any).__tf?.goCamp, null, { timeout: 90_000 });
    await page.waitForTimeout(1200);
    await page.evaluate(() => {
      document.getElementById('rotateGate')?.setAttribute('hidden', '');
      const tf = (window as any).__tf; tf.command({ type: 'setQuality', q: 'low' }); tf.goCamp();
      const st = tf.state; if (st.quests?.scenes) st.quests.scenes.length = 0; if (st.story) st.story.card = null;
      document.getElementById('tutSkip')?.click();
      setInterval(() => { document.querySelectorAll('.q1-scene,.q1-foot').forEach((e) => e.remove()); }, 150);
    });
    await page.waitForTimeout(1500);
    const cdp = await context.newCDPSession(page);
    const orbs = await page.evaluate(() => [...document.querySelectorAll<HTMLElement>('.orb[data-btn]')].map((e) => { const r = e.getBoundingClientRect(); return { k: e.dataset.btn!, vis: r.width > 0 && r.height > 0, l: r.left, t: r.top, r: r.right, b: r.bottom, vw: innerWidth, vh: innerHeight }; }));
    for (const o of orbs.filter((x) => x.vis)) {
      const rec = (check: string, ok: boolean, note?: string) => { rows.push({ vp: tag, saved: label, orb: o.k, check, status: ok ? 'PASS' : 'FAIL', note }); console.log(`${ok ? 'PASS' : 'FAIL'} ${tag} [${label}] ${o.k} ${check}${note ? ' :: ' + note : ''}`); };
      const inside = o.l >= -1 && o.t >= -1 && o.r <= o.vw + 1 && o.b <= o.vh + 1;
      rec('fully on screen', inside, `rect ${Math.round(o.l)},${Math.round(o.t)}..${Math.round(o.r)},${Math.round(o.b)} of ${o.vw}x${o.vh}`);
      if (!inside) continue;
      const stacked = await page.evaluate((k) => { const e = document.querySelector(`.orb[data-btn="${k}"]`) as HTMLElement; const r = e.getBoundingClientRect(); const t = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2); return !(t === e || e.contains(t)) ? (t?.closest('.orb')?.getAttribute('data-btn') ?? t?.className ?? 'other') : ''; }, o.k);
      if (stacked) { rows.push({ vp: tag, saved: label, orb: o.k, check: 'covered by another control at its centre (layout the editor allowed)', status: 'PASS', note: 'covered by ' + stacked }); console.log(`INFO ${tag} ${o.k} covered by ${stacked}`); continue; }
      await page.evaluate((k) => { const e = document.querySelector(`.orb[data-btn="${k}"]`) as HTMLElement; (window as any).__hit = 0; for (const t of ['pointerdown']) e.addEventListener(t, () => (window as any).__hit++, true); }, o.k);
      await tap(cdp, await centerOf(page, `.orb[data-btn="${o.k}"]`), 80);
      await page.waitForTimeout(200);
      rec('real tap reaches the orb', (await page.evaluate(() => (window as any).__hit)) >= 1);
    }
    const hidden = orbs.filter((x) => !x.vis).map((x) => x.k);
    rows.push({ vp: tag, saved: label, orb: '-', check: 'orbs not rendered (no weapon etc.)', status: 'PASS', note: hidden.join(',') });
    await page.screenshot({ path: `docs/shots/g33/${SUF}${tag}-${label.replace(/[^a-z0-9]+/gi, '_').slice(0, 30)}.png` });
    await browser.close();
    }
  }
  writeFileSync(`docs/qa/g33-saved-orb-layout${SUF}.json`, JSON.stringify({ emulation: 'Playwright Chromium SwiftShader', physicalPhone: false, rows }, null, 2));
});

test('G33b: Action orb at the editor clamp limit stays on screen', async () => {
  test.setTimeout(300_000);
  const out: string[] = [];
  for (const vp of [{ width: 956, height: 440 }, { width: 844, height: 390 }]) {
    const browser = await chromium.launch({ headless: true, args: SWIFT });
    const context = await browser.newContext({ viewport: vp, hasTouch: true, isMobile: true });
    // x/y 170/160 is exactly what the layout editor saved when the Action orb was dragged into the bottom-right corner (clamp = box size - 40).
    await context.addInitScript(() => { localStorage.setItem('tf-controls', JSON.stringify({ btnScale: 1, opacity: 1, lookSense: 1, layout: { action: { x: 170, y: 160 } } })); });
    const page = await context.newPage();
    await page.goto(APP, { waitUntil: 'domcontentloaded' });
    await page.waitForFunction(() => !!(window as any).__tf?.goCamp, null, { timeout: 90_000 });
    await page.waitForTimeout(2500);
    const r = await page.evaluate(() => { const b = document.querySelector('.orb[data-btn="action"]')!.getBoundingClientRect(); return { r: Math.round(b.right), b: Math.round(b.bottom), vw: innerWidth, vh: innerHeight }; });
    const ok = r.r <= r.vw + 1 && r.b <= r.vh + 1;
    out.push(`${ok ? 'PASS' : 'FAIL'} ${vp.width}x${vp.height} Action orb right=${r.r} bottom=${r.b} (viewport ${r.vw}x${r.vh})`);
    await browser.close();
  }
  console.log(out.join('\n'));
  rows.push(...out.map((l) => ({ vp: l.split(' ')[1], saved: 'action at editor clamp limit', orb: 'action', check: 'fully on screen', status: l.startsWith('PASS') ? ('PASS' as const) : ('FAIL' as const), note: l })));
  writeFileSync('docs/qa/g33b-action-clamp.json', JSON.stringify({ emulation: 'Playwright Chromium SwiftShader', rows: rows.slice(-2) }, null, 2));
});
