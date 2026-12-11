import { chromium, type Page, type CDPSession } from '@playwright/test';

export const SWIFT = ['--use-gl=angle', '--use-angle=swiftshader-webgl', '--ignore-gpu-blocklist'];
export const APP = process.env.TF_APP ?? 'http://127.0.0.1:4851/';

export type Pt = { x: number; y: number };
export type Finger = Pt & { id: number };

export async function launch(viewport = { width: 844, height: 390 }, query = '') {
  const browser = await chromium.launch({ headless: true, args: SWIFT });
  const context = await browser.newContext({ viewport, hasTouch: true, isMobile: true });
  const page = await context.newPage();
  await page.goto(APP + query, { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => !!(window as unknown as { __tf?: { goCamp?: unknown } }).__tf?.goCamp, null, {
    timeout: 90_000,
  });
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

export async function touch(cdp: CDPSession, type: 'touchStart' | 'touchMove' | 'touchEnd' | 'touchCancel', fingers: Finger[]) {
  await cdp.send('Input.dispatchTouchEvent', { type, touchPoints: fingers.map((f) => ({ x: f.x, y: f.y, id: f.id })) });
}

export async function tap(cdp: CDPSession, p: Pt, holdMs = 60) {
  await touch(cdp, 'touchStart', [{ ...p, id: 1 }]);
  await new Promise((r) => setTimeout(r, holdMs));
  await touch(cdp, 'touchEnd', []);
}

export async function swipe(cdp: CDPSession, from: Pt, to: Pt, steps = 12, id = 1) {
  await touch(cdp, 'touchStart', [{ ...from, id }]);
  for (let i = 1; i <= steps; i++) {
    const t = i / steps;
    await touch(cdp, 'touchMove', [{ x: from.x + (to.x - from.x) * t, y: from.y + (to.y - from.y) * t, id }]);
    await new Promise((r) => setTimeout(r, 16));
  }
  await touch(cdp, 'touchEnd', []);
}

export async function centerOf(page: Page, selector: string): Promise<Pt> {
  const r = await page.evaluate((s) => {
    const el = document.querySelector(s) as HTMLElement | null;
    if (!el) return null;
    const b = el.getBoundingClientRect();
    return { x: b.left + b.width / 2, y: b.top + b.height / 2 };
  }, selector);
  if (!r) throw new Error('no element ' + selector);
  return r;
}

/** The element a real finger would hit at the centre of `selector` (topmost element there), or why it is not the selector. */
export async function hitCheck(page: Page, selector: string): Promise<{ ok: boolean; pt: Pt; hit: string }> {
  return page.evaluate((s) => {
    const el = document.querySelector(s) as HTMLElement | null;
    if (!el) return { ok: false, pt: { x: 0, y: 0 }, hit: 'no element ' + s };
    const b = el.getBoundingClientRect();
    const pt = { x: b.left + b.width / 2, y: b.top + b.height / 2 };
    const top = document.elementFromPoint(pt.x, pt.y) as HTMLElement | null;
    const name = top ? `${top.tagName.toLowerCase()}${top.id ? '#' + top.id : ''}${top.className && typeof top.className === 'string' ? '.' + top.className.trim().split(/\s+/).join('.') : ''}` : 'nothing';
    return { ok: !!top && (top === el || el.contains(top)), pt, hit: name };
  }, selector);
}

/** LEAD G4: a real touch on `selector`, but only after checking that the element is what the finger lands on.
 *  A covered button fails with the name of what covers it, instead of a silent miss (see the fire2 and q1-skip bugs). */
export async function tapExactly(page: Page, cdp: CDPSession, selector: string, holdMs = 60): Promise<void> {
  const r = await hitCheck(page, selector);
  if (!r.ok) throw new Error(`tapExactly: ${selector} is covered by ${r.hit} at ${Math.round(r.pt.x)},${Math.round(r.pt.y)}`);
  await tap(cdp, r.pt, holdMs);
}

/** LEAD: wait until `selector` stops moving (same box on two reads 120 ms apart). A panel slides in with a CSS transition; a real tap
 *  made while it is still sliding lands beside the button — and under SwiftShader the slide takes longer than a fixed 700 ms wait. */
export async function settled(page: Page, selector: string, timeoutMs = 8000): Promise<void> {
  const read = () =>
    page.evaluate((s) => {
      const e = document.querySelector(s) as HTMLElement | null;
      if (!e) return '';
      const b = e.getBoundingClientRect();
      return [b.left, b.top, b.right, b.bottom].map(Math.round).join(',');
    }, selector);
  const t0 = Date.now();
  let prev = await read();
  while (Date.now() - t0 < timeoutMs) {
    await page.waitForTimeout(120);
    const cur = await read();
    if (cur && cur === prev) return;
    prev = cur;
  }
}

/** LEAD: wait until the hero stops being moved by the game's own start-up (camp placement after a page reload lands a few seconds late
 *  under SwiftShader). A spec that builds something next to the hero right after `page.reload()` otherwise builds it in the wrong place and
 *  the hero is teleported away from it. Resolves when the position is the same on reads 1.5 s apart (or after the timeout). */
export async function bootSettled(page: Page, timeoutMs = 25_000): Promise<void> {
  const read = () => page.evaluate(() => { const p = (window as unknown as { __tf?: { state?: { player?: { position?: { x: number; z: number } } } } }).__tf?.state?.player?.position; return p ? `${p.x.toFixed(1)},${p.z.toFixed(1)}` : ''; });
  const t0 = Date.now();
  let prev = await read();
  let stableSince = Date.now();
  while (Date.now() - t0 < timeoutMs) {
    await page.waitForTimeout(250);
    const cur = await read();
    if (cur !== prev) { prev = cur; stableSince = Date.now(); }
    else if (Date.now() - stableSince >= 1500) return;
  }
}
