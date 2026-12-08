/* QA-INBOX-1 (LIVEOPS): the owner's QA report goes from the phone to the studio with REAL touches only (tapExactly),
   at 956x440 (iPhone 17 Pro Max landscape): QA → category → note → «Send to the studio» → code on screen; the server has
   the report with the note, position, TFREPORT and a non-black screenshot; «My reports» → Delete removes it on the server.
   Offline: the report waits in the outbox and goes out by itself on the next start. Needs `npm run build:server`. */
import { test, expect, type Page } from '@playwright/test';
import { spawn, type ChildProcess } from 'node:child_process';
import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { hitCheck, launch, tapExactly } from './helpers/touch';

const PORT = 3893;
const BASE = `http://127.0.0.1:${PORT}`;
const Q = `?server=ws://127.0.0.1:${PORT}/tf-ws`;
let srv: ChildProcess | null = null;

test.beforeAll(async () => {
  srv = spawn('node', ['server/dist/tf2.mjs'], { env: { ...process.env, PORT: String(PORT), TF_DATA: mkdtempSync(join(tmpdir(), 'tf2-qa-')) }, stdio: 'ignore' });
  for (let i = 0; i < 60; i++) {
    try {
      if ((await fetch(`${BASE}/qa/health`)).ok) return;
    } catch {
      /* not up yet */
    }
    await new Promise((r) => setTimeout(r, 250));
  }
  throw new Error('server did not start');
});
test.afterAll(() => srv?.kill());

/** The language the owner sees: tap the EN/RU chip (real touch) until the game says `lang` (an import of the i18n
 *  module from the test page can be a second module instance in Vite dev, so setLocale there did not reach the game). */
const setLang = async (page: Page, cdp: Parameters<typeof tapExactly>[1], lang: 'ru' | 'en') => {
  for (let i = 0; i < 2; i++) {
    const now = ((await page.textContent('[data-act="lang"]')) ?? '').trim().toLowerCase();
    if (now === lang) return;
    await tapExactly(page, cdp, '[data-act="lang"]');
    await page.waitForTimeout(300);
  }
  expect(((await page.textContent('[data-act="lang"]')) ?? '').trim().toLowerCase()).toBe(lang);
};
const ready = async (page: Page, lang: 'ru' | 'en') => {
  await page.evaluate(async (l) => {
    document.getElementById('tutSkip')?.click();
    const tf = (window as unknown as { __tf: { command: (c: unknown) => void } }).__tf;
    tf.command({ type: 'openPanel', panel: null });
    (tf as unknown as { state: { parental: { profile: string } } }).state.parental.profile = 'adult'; // QA-INBOX-2: a child needs a grown-up; this spec is the adult flow
    localStorage.removeItem('tf-qa-mine');
    localStorage.removeItem('tf-qa-outbox');
  }, lang);
  await page.waitForTimeout(1200);
};
const scrollTo = (page: Page, sel: string) => page.evaluate((s) => document.querySelector(s)?.scrollIntoView({ block: 'center' }), sel);

/** Mean luminance of a JPEG, measured in the page (so we know the picture is the game, not a black frame). */
async function meanLuma(page: Page, b64: string): Promise<number> {
  return page.evaluate(async (data) => {
    const img = new Image();
    img.src = 'data:image/jpeg;base64,' + data;
    await img.decode();
    const c = document.createElement('canvas');
    c.width = 64;
    c.height = 36;
    const x = c.getContext('2d')!;
    x.drawImage(img, 0, 0, 64, 36);
    const d = x.getImageData(0, 0, 64, 36).data;
    let s = 0;
    for (let i = 0; i < d.length; i += 4) s += 0.2126 * d[i]! + 0.7152 * d[i + 1]! + 0.0722 * d[i + 2]!;
    return s / (d.length / 4);
  }, b64);
}

for (const lang of ['ru', 'en'] as const) {
  test(`QA report reaches the studio with a code, picture and position (${lang}) @956x440`, async () => {
    test.setTimeout(150_000);
    const { browser, page, cdp } = await launch({ width: 956, height: 440 }, Q);
    try {
      await ready(page, lang);
      await setLang(page, cdp, lang);
      await tapExactly(page, cdp, '#qaBtn');
      await page.waitForSelector('#qaOverlay [data-qs="send"]');
      await page.waitForTimeout(300);
      await page.screenshot({ path: `docs/shots/liveops-qa-open-${lang}-956x440.png` }); // what the owner sees first: Send pinned at the bottom
      expect((await hitCheck(page, '#qaOverlay [data-qs="send"]')).ok).toBe(true); // visible and topmost without scrolling
      await tapExactly(page, cdp, '[data-qc="npc-tp"]');
      await page.fill('#qaNote', lang === 'ru' ? 'Марта прыгает у колодца' : 'Marta jumps by the well');
      await scrollTo(page, '#qaSend');
      await page.screenshot({ path: `docs/shots/liveops-qa-send-${lang}-956x440.png` });
      await tapExactly(page, cdp, '#qaOverlay [data-qs="send"]');
      await page.waitForSelector('#qaCode', { timeout: 20_000 });
      const code = (await page.textContent('#qaCode'))!.trim();
      expect(code).toMatch(/^QA-[A-HJ-NP-Z2-9]{4}-[A-HJ-NP-Z2-9]{4}$/);
      await scrollTo(page, '#qaCode');
      await page.screenshot({ path: `docs/shots/liveops-qa-code-${lang}-956x440.png` });

      const rec = (await (await fetch(`${BASE}/qa/r/${code}`)).json()) as Record<string, unknown> & { pos: { x: number; z: number } | null; cats: string[]; lanes: string[]; text: string; tf: string; shot: number };
      expect(rec.cats).toEqual(['npc-tp']);
      expect(rec.lanes).toEqual(['WORLD']);
      expect(rec.note).toContain(lang === 'ru' ? 'Марта' : 'Marta');
      expect(rec.lang).toBe(lang);
      expect(rec.text).toContain('TF QA REPORT');
      expect(rec.text).toMatch(/storage kept: (granted|denied|unsupported|pending|not asked yet)/); // LIVEOPS KEEP-1
      expect(rec.tf).toMatch(/^TFREPORT1\./);
      const pos = await page.evaluate(() => (window as unknown as { __tf: { state: { player: { position: { x: number; z: number } } } } }).__tf.state.player.position);
      expect(Math.hypot(rec.pos!.x - pos.x, rec.pos!.z - pos.z)).toBeLessThan(5);
      expect(rec.shot).toBeGreaterThan(5_000);
      const jpg = Buffer.from(await (await fetch(`${BASE}/qa/r/${code}/shot.jpg`)).arrayBuffer());
      expect(jpg.subarray(0, 3).equals(Buffer.from([0xff, 0xd8, 0xff]))).toBe(true);
      const luma = await meanLuma(page, jpg.toString('base64'));
      console.log(`QA ${lang}: ${code} shot ${jpg.length} B, mean luma ${luma.toFixed(1)}`);
      expect(luma).toBeGreaterThan(12); // the game, not a black frame
      if (lang === 'en') writeFileSync('docs/shots/liveops-qa-received-shot.jpg', jpg);

      // My reports → Delete: gone on the server too.
      await scrollTo(page, '#qaSend [data-qs="mine"]');
      await tapExactly(page, cdp, '#qaSend [data-qs="mine"]');
      await page.waitForSelector(`#qaMine [data-qm="${code}"]`);
      await scrollTo(page, `#qaMine [data-qs="del"][data-code="${code}"]`);
      await page.screenshot({ path: `docs/shots/liveops-qa-mine-${lang}-956x440.png` });
      await tapExactly(page, cdp, `#qaMine [data-qs="del"][data-code="${code}"]`);
      await expect.poll(async () => (await fetch(`${BASE}/qa/r/${code}`)).status, { timeout: 10_000 }).toBe(404);
      await expect.poll(() => page.evaluate(() => (JSON.parse(localStorage.getItem('tf-qa-mine') || '[]') as unknown[]).length)).toBe(0);
    } finally {
      await browser.close();
    }
  });
}

test('offline: the report waits in the outbox and goes out on the next start @956x440', async () => {
  test.setTimeout(180_000);
  // A dead server first (nothing listens on 3894).
  const a = await launch({ width: 956, height: 440 }, `?server=ws://127.0.0.1:3894/tf-ws`);
  let outbox = '';
  try {
    await ready(a.page, 'en');
    await setLang(a.page, a.cdp, 'en');
    await tapExactly(a.page, a.cdp, '#qaBtn');
    await a.page.waitForSelector('#qaOverlay [data-qs="send"]');
    await a.page.fill('#qaNote', 'sent while offline');
    await scrollTo(a.page, '#qaSend');
    await tapExactly(a.page, a.cdp, '#qaOverlay [data-qs="send"]');
    await expect.poll(() => a.page.textContent('#qaSendOut'), { timeout: 30_000 }).toContain('No connection');
    outbox = await a.page.evaluate(() => localStorage.getItem('tf-qa-outbox') || '');
    expect((JSON.parse(outbox) as unknown[]).length).toBe(1);
    await a.page.screenshot({ path: 'docs/shots/liveops-qa-offline-en-956x440.png' });
  } finally {
    await a.browser.close();
  }
  // Next start, network back: the parked report goes out by itself.
  const b = await launch({ width: 956, height: 440 }, Q);
  try {
    await b.page.evaluate((o) => localStorage.setItem('tf-qa-outbox', o), outbox); // a new browser profile: carry the phone's storage over
    await b.page.reload({ waitUntil: 'domcontentloaded' });
    await b.page.waitForFunction(() => !!(window as unknown as { __tf?: unknown }).__tf, null, { timeout: 90_000 });
    await expect.poll(() => b.page.evaluate(() => localStorage.getItem('tf-qa-outbox')), { timeout: 30_000 }).toBe('[]');
    const mine = await b.page.evaluate(() => JSON.parse(localStorage.getItem('tf-qa-mine') || '[]') as { code: string }[]);
    expect(mine.length).toBe(1);
    const rec = (await (await fetch(`${BASE}/qa/r/${mine[0]!.code}`)).json()) as { note: string };
    expect(rec.note).toBe('sent while offline');
  } finally {
    await b.browser.close();
  }
});
