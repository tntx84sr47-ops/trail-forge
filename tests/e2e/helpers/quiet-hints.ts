/* LIVEOPS E2E-SWEEP-REST (2026-12-13): a combat spec that reads ONE banner line (a cue, a dodge praise, a net…) on a fresh
   profile now races the one-time tips: the first Hardcore fight line (S-d7450bf), the bolder-circles tip (S-be00b74), the
   dusk tip… A line that arrives while the banner holds another prio-1 line is dropped (behaviour-cues `blocked`), so the
   spec waits for nothing. launchQuiet() is launch() with every one-time hint already "seen" for this person, set before
   the game starts (so no module caches "not seen yet"). Keys: client/src/start/hint-scope.ts HINT_KEYS — the one list,
   so a new tip there is quieted here too. Not touched: seen cutscenes and «vs your last try» (they are data, not tips). */
import { chromium } from '@playwright/test';
import { HINT_KEYS } from '../../../client/src/start/hint-scope.ts';
import { APP, SWIFT } from './touch';

const KEEP = new Set(['tf.cutscenes.seen', 'tf.b1.lastTry']);
/** flags read as === '1'; counters (`….n`) read as «shown n times» against a small cap (2–3) */
export const QUIET_HINTS: Record<string, string> = Object.fromEntries(
  HINT_KEYS.filter((k) => !KEEP.has(k)).map((k) => [k, k.endsWith('.n') ? '99' : '1']),
);

export async function launchQuiet(viewport = { width: 844, height: 390 }, query = '') {
  const browser = await chromium.launch({ headless: true, args: SWIFT });
  const context = await browser.newContext({ viewport, hasTouch: true, isMobile: true });
  await context.addInitScript((keys: Record<string, string>) => {
    for (const [k, v] of Object.entries(keys)) localStorage.setItem(k, v);
  }, QUIET_HINTS);
  const page = await context.newPage();
  await page.goto(APP + query, { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => !!(window as unknown as { __tf?: { goCamp?: unknown } }).__tf?.goCamp, null, { timeout: 90_000 });
  await page.waitForTimeout(1200);
  await page.evaluate(() => {
    const gate = document.getElementById('rotateGate');
    if (gate) (gate as HTMLElement).hidden = true;
    document.getElementById('hud')?.classList.remove('portrait-blocked');
    const tf = (window as unknown as { __tf: { command: (c: unknown) => void; goCamp: () => void } }).__tf;
    tf.command({ type: 'setQuality', q: 'low' });
    tf.goCamp();
  });
  const cdp = await context.newCDPSession(page);
  return { browser, context, page, cdp };
}
