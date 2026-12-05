import { test, expect, chromium } from '@playwright/test';
import { readFileSync } from 'node:fs';
import { APP, SWIFT } from './helpers/touch';

/**
 * RU gate: every panel opened in Russian at 956x440 must show no English words (Latin runs of 3+ letters), except
 * the few allowed tokens below. Opened by command, not by touch (touch paths are covered by the lanes' own e2e).
 * Emulation, not an iPhone. When this fails, the message names the panel and the words.
 */
const PANELS = 'inventory craft blueprints build journal album menu report whatsnew chat parental photo science controls minigames village craftmap travel away skills together cart market exchange hero dialog'.split(' ');
const ALLOWED = /^(PIN|HP|RU|EN|OK|FPS|III|II|IV|PvP|dev)$/;

// a shown raw key is one t() could not find, so match by the key families (first segment) en.json uses
const PREFIXES = new Set(Object.keys(JSON.parse(readFileSync('client/src/i18n/en.json', 'utf8'))).map((k) => k.split('.')[0]!));

for (const locale of ['ru', 'en'] as const)
test(`${locale.toUpperCase()} sweep: no raw i18n keys${locale === 'ru' ? ' and no English words' : ''} in any panel`, async () => {
  test.setTimeout(300_000);
  const browser = await chromium.launch({ headless: true, args: SWIFT });
  const context = await browser.newContext({ viewport: { width: 956, height: 440 }, hasTouch: true, isMobile: true });
  await context.addInitScript((l) => localStorage.setItem('tf.locale', l), locale);
  const page = await context.newPage();
  await page.goto(APP + '?gpu=1', { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => !!(window as any).__tf?.goCamp, null, { timeout: 90_000 });
  await page.waitForTimeout(1500);
  await page.evaluate(() => {
    const tf = (window as any).__tf;
    tf.command({ type: 'setQuality', q: 'low' });
    tf.goCamp();
    document.getElementById('tutSkip')?.click();
    if (tf.state.quests?.scenes) tf.state.quests.scenes.length = 0;
    if (tf.state.story) tf.state.story.card = null;
  });
  // every toast shown during the sweep is collected too (they vanish in ~3 s, so a MutationObserver keeps them)
  await page.evaluate(() => {
    const seen: string[] = ((window as any).__sweepToasts = []);
    new MutationObserver(() => document.querySelectorAll('.toast-item').forEach((e) => seen.includes(e.textContent!) || seen.push(e.textContent!))).observe(document.body, { childList: true, subtree: true, characterData: true });
  });
  const bad: Record<string, string[]> = {};
  for (const id of PANELS) {
    const r = await page.evaluate(async (id) => {
      const tf = (window as any).__tf;
      if (id === 'village') tf.goVillageCenter?.('lakeside');
      if (id === 'dialog') {
        const n = tf.state.npcs.find((x: any) => x.role !== 'child' && x.profession !== 'child' && !x.hostile);
        if (n) {
          tf.state.player.position.x = n.x;
          tf.state.player.position.z = n.z + 1.5;
          tf.command({ type: 'openPanel', panel: null });
          tf.command({ type: 'dialogOpen', npcId: n.id });
          await new Promise((res) => setTimeout(res, 900));
          const el = document.getElementById('panel') as HTMLElement;
          const txt = el.innerText;
          return { open: tf.state.panel, len: txt.length, words: [...new Set(txt.match(/\b[A-Za-z]{3,}\b/g) ?? [])], dotted: [...new Set(txt.match(/\b[a-z][a-z0-9_]*(?:\.[a-z0-9_]+)+\b/g) ?? [])] };
        }
      }
      tf.command({ type: 'openPanel', panel: null });
      await new Promise((res) => setTimeout(res, 150));
      tf.command({ type: 'openPanel', panel: id });
      await new Promise((res) => setTimeout(res, 900));
      const el = (id === 'menu' ? document.getElementById('menu') : document.getElementById('panel')) as HTMLElement | null;
      const txt = el && !el.hidden ? el.innerText : '';
      return { open: tf.state.panel, len: txt.length, words: [...new Set(txt.match(/\b[A-Za-z]{3,}\b/g) ?? [])], dotted: [...new Set(txt.match(/\b[a-z][a-z0-9_]*(?:\.[a-z0-9_]+)+\b/g) ?? [])] };
    }, id);
    expect(r.len, `${id} opened with text (panel=${r.open})`).toBeGreaterThan(10);
    if (id === 'whatsnew' && locale === 'ru') await page.screenshot({ path: 'docs/shots/world-ru-sweep-whatsnew-956x440.png' });
    const raw = r.dotted.filter((x) => PREFIXES.has(x.split('.')[0]!)).map((x) => `key:${x}`);
    const w = [...raw, ...(locale === 'ru' ? r.words.filter((x) => !ALLOWED.test(x)) : [])];
    if (w.length) bad[id] = w;
  }
  const toasts: string[] = await page.evaluate(() => (window as any).__sweepToasts);
  const tw = [...new Set(toasts.flatMap((x) => [...(x.match(/\b[a-z][a-z0-9_]*(?:\.[a-z0-9_]+)+\b/g) ?? []).filter((d) => PREFIXES.has(d.split('.')[0]!)).map((d) => `key:${d}`), ...(locale === 'ru' ? (x.match(/\b[A-Za-z]{3,}\b/g) ?? []).filter((w) => !ALLOWED.test(w)) : [])]))];
  if (tw.length) bad.toasts = tw;
  await browser.close();
  expect(bad, locale === 'ru' ? 'English words or raw keys left in RU panels' : 'raw i18n keys shown in EN panels').toEqual({});
});
