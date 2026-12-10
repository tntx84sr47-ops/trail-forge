/* eslint-disable @typescript-eslint/no-explicit-any */
import { test, expect, chromium } from '@playwright/test';
import { mkdirSync, writeFileSync } from 'node:fs';
import { APP, SWIFT } from './helpers/touch';

/**
 * L1 RU sweep (coord/RELEASE-BOARD.md): the main screens in Russian at 956x440, one 956x440 screenshot each in
 * docs/shots/ru-sweep/ and a clipping check: a button/label/heading whose text is wider or taller than its box while
 * the box hides overflow (RU is ~25 % longer than EN). The report goes to docs/shots/ru-sweep/REPORT.md.
 * Chromium + SwiftShader emulation, not a physical iPhone. Panels open by command (touch paths are the lanes' own e2e).
 */
const OUT = 'docs/shots/ru-sweep';
const SCREENS: { id: string; panel?: string; prep?: string }[] = [
  { id: 'menu', panel: 'menu' },
  { id: 'craft', panel: 'craft' },
  { id: 'bag', panel: 'inventory' },
  { id: 'worn', panel: 'inventory', prep: 'gear' },
  { id: 'journal', panel: 'journal' },
  { id: 'market', panel: 'market' },
  { id: 'exchange', panel: 'exchange' },
  { id: 'stable', prep: 'stable' },
  { id: 'hero-editor', panel: 'hero' },
  { id: 'blueprints', panel: 'blueprints' },
  { id: 'build', panel: 'build' },
  { id: 'album', panel: 'album' },
  { id: 'chat', panel: 'chat' },
  { id: 'village', panel: 'village' },
  { id: 'skills', panel: 'skills' },
  { id: 'controls', panel: 'controls' },
  { id: 'parental', panel: 'parental' },
  { id: 'together', panel: 'together' },
  { id: 'report', panel: 'report' },
  { id: 'whatsnew', panel: 'whatsnew' },
  { id: 'minigames', panel: 'minigames' },
  { id: 'craftmap', panel: 'craftmap' },
  { id: 'travel', panel: 'travel' },
];

const clipped = () => {
  const out: string[] = [];
  const root = (document.getElementById('panel') && !(document.getElementById('panel') as HTMLElement).hidden ? document.getElementById('panel') : document.body) as HTMLElement;
  const scope = [root, document.getElementById('menu'), document.getElementById('tf-horse-stable')].filter(Boolean) as HTMLElement[];
  for (const r of scope) {
    for (const e of r.querySelectorAll<HTMLElement>('button, h1, h2, h3, label, small, .btn, [role="tab"], .st-slot, .tile, .mn-tile, .ld-cell small')) {
      const b = e.getBoundingClientRect();
      if (b.width < 8 || b.height < 8) continue;
      const cs = getComputedStyle(e);
      if (cs.visibility === 'hidden' || cs.display === 'none') continue;
      if (!/[A-Za-z\u0400-\u04FF]{2}/.test(e.innerText || '')) continue; // icon-only boxes are not a translation problem
      const hides = /hidden|clip/.test(cs.overflowX) || /hidden|clip/.test(cs.overflowY) || cs.textOverflow === 'ellipsis';
      const w = e.scrollWidth - e.clientWidth > 2;
      const h = e.scrollHeight - e.clientHeight > 2;
      const spill = e.tagName === 'BUTTON' && w; // overflow: visible text spilling out of its button frame
      if ((hides && (w || h)) || spill) out.push(`${(e.innerText || e.getAttribute('aria-label') || e.className).trim().slice(0, 48)} | box ${Math.round(b.width)}x${Math.round(b.height)} | content ${e.scrollWidth}x${e.scrollHeight}`);
    }
  }
  return [...new Set(out)];
};

for (const vp of [{ width: 956, height: 440 }, { width: 844, height: 390 }]) test(`L1 RU sweep: screenshots + no clipped RU strings on the main screens @${vp.width}x${vp.height}`, async () => {
  test.setTimeout(300_000);
  const tag = `${vp.width}x${vp.height}`;
  mkdirSync(OUT, { recursive: true });
  const browser = await chromium.launch({ headless: true, args: [...SWIFT, ...(process.env.TF_NO_SANDBOX ? ['--no-sandbox'] : [])], executablePath: process.env.PW_EXE || undefined });
  const context = await browser.newContext({ viewport: vp, hasTouch: true, isMobile: true });
  await context.addInitScript(() => localStorage.setItem('tf.locale', 'ru'));
  const page = await context.newPage();

  // start screen first (before the game is entered)
  await page.goto(APP + '?title=1&gpu=1&server=ws://127.0.0.1:1/tf-ws', { waitUntil: 'domcontentloaded' });
  const startShown = await page.waitForSelector('#st-new', { state: 'visible', timeout: 90_000 }).then(() => true, () => false);
  await page.waitForTimeout(700);
  const report: string[] = [];
  const bad: Record<string, string[]> = {};
  if (startShown) {
    await page.screenshot({ path: `${OUT}/start-${tag}.png` });
    const c = await page.evaluate(clipped);
    report.push(`| start | ${c.length} |`);
    await page.goto(APP + '?gpu=1', { waitUntil: 'domcontentloaded' });
    if (c.length) bad.start = c;
  } else report.push('| start | BLOCKED: title screen did not appear |');

  await page.waitForFunction(() => !!(window as any).__tf?.goCamp, null, { timeout: 90_000 });
  await page.waitForTimeout(1500);
  await page.evaluate(() => {
    const tf = (window as any).__tf;
    tf.command({ type: 'setQuality', q: 'low' });
    tf.goCamp();
    document.getElementById('tutSkip')?.click();
    if (tf.state.quests?.scenes) tf.state.quests.scenes.length = 0;
    if (tf.state.story) tf.state.story.card = null;
    document.getElementById('rotateGate')?.setAttribute('hidden', '');
    tf.command({ type: 'callHorse' });
  });
  await page.waitForTimeout(1500);

  for (const s of SCREENS) {
    await page.evaluate(() => (window as any).__tf.command({ type: 'openPanel', panel: null }));
    await page.waitForTimeout(250);
    if (s.prep === 'stable') {
      const ok = await page.evaluate(async () => {
        const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));
        (document.querySelector('#tf-horse-aa [data-ha="toggle"]') as HTMLElement | null)?.click();
        await wait(800);
        (document.querySelector('#tf-horse-aa [data-ha="stable"]') as HTMLElement | null)?.click();
        await wait(900);
        return !!document.querySelector('#tf-horse-stable.on');
      });
      if (!ok) { report.push(`| ${s.id} | BLOCKED: sheet did not open |`); continue; }
    } else {
      await page.evaluate((p) => (window as any).__tf.command({ type: 'openPanel', panel: p }), s.panel!);
      await page.waitForTimeout(900);
      if (s.prep === 'gear') {
        await page.evaluate(() => (document.querySelector('[data-inv-tab="gear"]') as HTMLElement | null)?.click());
        await page.waitForTimeout(500);
      }
    }
    await page.screenshot({ path: `${OUT}/${s.id}-${tag}.png` });
    const c = await page.evaluate(clipped);
    report.push(`| ${s.id} | ${c.length} |`);
    if (c.length) bad[s.id] = c;
    await page.evaluate(() => { (window as any).__tf.command({ type: 'openPanel', panel: null }); document.getElementById('tf-horse-stable')?.classList.remove('on'); });
  }
  await browser.close();

  const lines = [
    `# RU sweep (L1) — ${tag}, locale ru`,
    '',
    'Emulation (Chromium + SwiftShader), not an iPhone. Clipped = box hides overflow and the text does not fit.',
    '',
    '| screen | clipped elements |', '|---|---|', ...report, '',
    ...Object.entries(bad).flatMap(([k, v]) => [`## ${k}`, ...v.map((x) => `- ${x}`), '']),
  ];
  writeFileSync(`${OUT}/REPORT-${tag}.md`, lines.join('\n'));
  expect(bad, 'RU strings clipped in their boxes (see docs/shots/ru-sweep/REPORT-*.md)').toEqual({});
});
