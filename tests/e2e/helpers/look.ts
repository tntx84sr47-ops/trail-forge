/**
 * Shared helpers for graphics e2e (ITEMS/GFX, GFX-11; see coord/FEEDBACK.md 2026-12-14): open the iPhone path, clear the
 * one-off UI that covers shots, and find a camera spot that is not inside a building.
 */
import { chromium, type Page } from '@playwright/test';
import { APP, SWIFT } from './touch';

export const PHONE_VP = { width: 956, height: 440 };
export const IPHONE_UA =
  'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1';

/**
 * iPhone UA (composer off) + `query` (usually ?gpu=1): waits for `__tf`, hides the rotate gate, skips the tutorial, sets
 * the quality, clears the story/quest scenes. Collects shader / WebGL errors in `errors`.
 */
export async function openPhone(query: string, quality = 'high') {
  const browser = await chromium.launch({ headless: true, args: SWIFT });
  const context = await browser.newContext({ viewport: PHONE_VP, hasTouch: true, isMobile: true, userAgent: IPHONE_UA });
  const page = await context.newPage();
  const errors: string[] = [];
  page.on('console', (m) => {
    if (m.type() === 'error' && /shader|webgl|program/i.test(m.text())) errors.push(m.text().slice(0, 300));
  });
  await page.goto(APP + query, { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => !!(window as unknown as { __tf?: { state?: unknown } }).__tf?.state, null, { timeout: 90_000 });
  await page.waitForTimeout(1500);
  await page.evaluate((q) => {
    const gate = document.getElementById('rotateGate');
    if (gate) gate.hidden = true;
    document.getElementById('hud')?.classList.remove('portrait-blocked');
    document.getElementById('tutSkip')?.click();
    const tf = (window as unknown as { __tf: { state: any; command(c: unknown): void } }).__tf; // eslint-disable-line @typescript-eslint/no-explicit-any
    tf.command({ type: 'setQuality', q });
    if (tf.state.quests?.scenes) tf.state.quests.scenes.length = 0;
    if (tf.state.story) tf.state.story.card = null;
  }, quality);
  return { browser, context, page, errors };
}

/** Removes what covers a shot: story / quest scene cards and the one-off "Install the game" tip. */
export function cleanUi(page: Page) {
  return page.evaluate(() => {
    document.querySelectorAll('.q1-scene,.q1-foot,#storyCard').forEach((e) => e.remove());
    const re = /Install the game|Установите игру/;
    for (const e of [...document.querySelectorAll('body *')]) {
      if (re.test(e.textContent ?? '') && ![...e.children].some((c) => re.test(c.textContent ?? ''))) {
        (e.closest('[class*=toast],[class*=tip],[role=status],[role=alert]') ?? e.parentElement ?? e).remove();
        break;
      }
    }
  });
}

/**
 * Points the free camera (`__tf.camAt`) at (x, y + aimUp, z) from `dist` metres away and `up` metres above, choosing of 8
 * directions the eye farthest from every building (so it does not land inside a wall or under a roof).
 */
export function freeView(page: Page, at: { x: number; y: number; z: number }, dist = 3, up = 1.7, aimUp = 0.9) {
  return page.evaluate(
    ([p, d, u, a]) => {
      const tf = (window as unknown as { __tf: { state: { builds: { x: number; z: number }[] }; camAt(e: number[], t: number[]): void } }).__tf;
      let best = [p.x, p.z - d];
      let bestD = -1;
      for (let k = 0; k < 8; k++) {
        const ang = (k * Math.PI) / 4;
        const ex = p.x + Math.cos(ang) * d;
        const ez = p.z + Math.sin(ang) * d;
        const near = Math.min(Infinity, ...tf.state.builds.map((b) => Math.hypot(b.x - ex, b.z - ez)));
        if (near > bestD) {
          bestD = near;
          best = [ex, ez];
        }
      }
      tf.camAt([best[0]!, p.y + u, best[1]!], [p.x, p.y + a, p.z]);
    },
    [at, dist, up, aimUp] as const,
  );
}

/**
 * Shots only: hides the one-off overlays that pop up on their own timers and cover a shot (toasts, the "Install the
 * game" PWA hint) with one style tag, so they cannot appear between cleanUi and the screenshot.
 */
export function hideOneOffs(page: Page) {
  return page.addStyleTag({ content: '#toast,#toastStack,.toast-item,#pwaHint{display:none!important}' });
}

/**
 * Points the free camera at the hero, `dist` m away along (-sin yaw, -cos yaw) plus `side` m across, eye at `eyeUp`,
 * aimed at `aimUp` above the feet: gear / held-item close-ups (GFX-15/16). NOTE: the hero's yaw follows the camera, so
 * this frames the hero's back three-quarter, not the face.
 */
export function heroFront(page: Page, dist = 2.2, eyeUp = 1.5, aimUp = 1.0, side = 0.6) {
  return page.evaluate(
    ([d, eu, au, sd]) => {
      const tf = (window as unknown as { __tf: { state: { player: { position: { x: number; y: number; z: number }; yaw?: number } }; camAt(e: number[], t: number[]): void } }).__tf;
      const p = tf.state.player.position, y = tf.state.player.yaw ?? 0;
      const fx = -Math.sin(y), fz = -Math.cos(y);
      tf.camAt([p.x + fx * d + fz * sd, p.y + eu, p.z + fz * d - fx * sd], [p.x, p.y + au, p.z]);
    },
    [dist, eyeUp, aimUp, side] as const,
  );
}
