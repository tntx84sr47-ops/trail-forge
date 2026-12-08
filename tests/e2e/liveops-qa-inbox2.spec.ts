/* QA-INBOX-2 (LIVEOPS): a child or toddler cannot send a QA report on their own tap (real touches, 956x440):
   child profile, no PIN → Send asks a grown-up; a quick tap on «Hold to send» sends nothing, a 1.9 s hold sends;
   child with a PIN → a wrong PIN is refused, the right one sends; adult → one tap as before;
   Pause > Report → «Send to the studio» opens the QA window. Needs `npm run build:server`. */
import { test, expect, type Page } from '@playwright/test';
import { spawn, execSync, type ChildProcess } from 'node:child_process';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { hitCheck, launch, tap, tapExactly } from './helpers/touch';

const PORT = 3897;
const BASE = `http://127.0.0.1:${PORT}`;
const Q = `?server=ws://127.0.0.1:${PORT}/tf-ws`;
let srv: ChildProcess | null = null;

test.beforeAll(async () => {
  execSync('npm run build:server', { stdio: 'ignore' });
  srv = spawn('node', ['server/dist/tf2.mjs'], { env: { ...process.env, PORT: String(PORT), TF_DATA: mkdtempSync(join(tmpdir(), 'tf2-qa2-')) }, stdio: 'ignore' });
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

const count = async () => ((await (await fetch(`${BASE}/qa/health`)).json()) as { count: number }).count;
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
const ready = async (page: Page, lang: 'ru' | 'en', profile: 'child' | 'adult', pin = '') => {
  await page.evaluate(
    async ({ l, p, pin }) => {
      document.getElementById('tutSkip')?.click();
      const tf = (window as unknown as { __tf: { state: { parental: { profile: string; pinHash: string } }; command: (c: unknown) => void } }).__tf;
      tf.command({ type: 'openPanel', panel: null });
      tf.state.parental.profile = p;
      tf.state.parental.pinHash = pin;
      localStorage.removeItem('tf-qa-mine');
    },
    { l: lang, p: profile, pin },
  );
  await page.waitForTimeout(800);
};
const openAndSend = async (page: Page, cdp: Parameters<typeof tapExactly>[1], note: string) => {
  await tapExactly(page, cdp, '#qaBtn');
  await page.waitForSelector('#qaOverlay [data-qs="send"]');
  await page.waitForTimeout(300);
  await page.fill('#qaNote', note);
  await tapExactly(page, cdp, '#qaOverlay [data-qs="send"]');
};

test('child, no PIN: a quick tap sends nothing, a grown-up hold sends (RU) @956x440', async () => {
  test.setTimeout(150_000);
  const { browser, page, cdp } = await launch({ width: 956, height: 440 }, Q);
  try {
    await ready(page, 'ru', 'child');
    await setLang(page, cdp, 'ru');
    const before = await count();
    await openAndSend(page, cdp, 'мой телефон 89123456789');
    await page.waitForSelector('[data-gate="hold"]');
    await page.waitForTimeout(400); // the step scrolls itself into view
    await expect(page.locator('#qaSendOut')).toContainText('Нужен взрослый');
    await page.screenshot({ path: 'docs/shots/liveops-qa2-child-hold-ru-956x440.png' });
    await tapExactly(page, cdp, '[data-gate="hold"]'); // a child's quick tap
    await page.waitForTimeout(2000);
    expect(await count()).toBe(before);
    await expect(page.locator('#qaCode')).toHaveCount(0);
    const r = await hitCheck(page, '[data-gate="hold"]');
    expect(r.ok).toBe(true);
    await tap(cdp, r.pt, 1900); // a grown-up holds
    await page.waitForSelector('#qaCode', { timeout: 20_000 });
    expect(await count()).toBe(before + 1);
    const code = (await page.textContent('#qaCode'))!.trim();
    const rec = (await (await fetch(`${BASE}/qa/r/${code}`)).json()) as { note: string; text: string };
    expect(rec.note).toBe('мой телефон [number]');
    expect(rec.text).not.toContain('89123456789');
    await page.evaluate(() => document.querySelector('#qaCode')?.scrollIntoView({ block: 'center' }));
    await page.screenshot({ path: 'docs/shots/liveops-qa2-child-sent-ru-956x440.png' });
  } finally {
    await browser.close();
  }
});

test('child with a parent PIN: wrong PIN refused, right PIN sends; Cancel sends nothing (EN) @956x440', async () => {
  test.setTimeout(150_000);
  const { browser, page, cdp } = await launch({ width: 956, height: 440 }, Q);
  try {
    await ready(page, 'en', 'child');
    await setLang(page, cdp, 'en');
    await page.evaluate(async () => {
      const tf = (window as unknown as { __tf: { state: { parental: { pinHash: string } } } }).__tf;
      // hashPin of '2468' (shared/parental.ts FNV-1a), computed here so the test does not depend on module URLs
      let h = 2166136261;
      for (const ch of '2468') {
        h ^= ch.charCodeAt(0);
        h = Math.imul(h, 16777619);
      }
      tf.state.parental.pinHash = `p${(h >>> 0).toString(16)}`;
    });
    const before = await count();
    await openAndSend(page, cdp, 'cancel me');
    await page.waitForSelector('[data-gate="pin"]');
    await page.waitForTimeout(400);
    await tapExactly(page, cdp, '[data-gate="cancel"]');
    await page.waitForTimeout(800);
    expect(await count()).toBe(before);
    await tapExactly(page, cdp, '#qaOverlay [data-qs="send"]');
    await page.waitForSelector('[data-gate="pin"]');
    await page.waitForTimeout(400);
    await page.fill('[data-gate="pin"]', '1111');
    await tapExactly(page, cdp, '[data-gate="ok"]');
    await expect(page.locator('[data-gate="msg"]')).toContainText('Wrong PIN');
    await page.screenshot({ path: 'docs/shots/liveops-qa2-child-pin-en-956x440.png' });
    expect(await count()).toBe(before);
    await page.fill('[data-gate="pin"]', '2468');
    await tapExactly(page, cdp, '[data-gate="ok"]');
    await page.waitForSelector('#qaCode', { timeout: 20_000 });
    expect(await count()).toBe(before + 1);
  } finally {
    await browser.close();
  }
});

test('the owner (adult profile → parental adult since S-235ca06, gate reads parental only S-90283dc): one tap sends; Pause > Report opens the QA window @956x440', async () => {
  test.setTimeout(150_000);
  const { browser, page, cdp } = await launch({ width: 956, height: 440 }, Q);
  try {
    await ready(page, 'en', 'adult'); // S-235ca06: the title flow sets parental from Dad's age (lead-profile-age-rules e2e checks that part)
    await setLang(page, cdp, 'en');
    await page.evaluate(() => localStorage.setItem('tf.profiles.v1', JSON.stringify({ v: 1, list: [{ id: 'dad1', name: 'Dad', kind: 'adult', app: '', controls: 'adventurer', lang: 'en', age: 40 }], active: 'dad1' })));
    await page.evaluate(() => (window as unknown as { __tf: { command: (c: unknown) => void } }).__tf.command({ type: 'openPanel', panel: 'report' }));
    await page.waitForSelector('[data-r="studio"]', { state: 'visible' });
    await page.waitForTimeout(500);
    await page.screenshot({ path: 'docs/shots/liveops-qa2-pause-en-956x440.png' });
    await tapExactly(page, cdp, '[data-r="studio"]');
    await page.waitForSelector('#qaOverlay [data-qs="send"]', { state: 'visible', timeout: 10_000 });
    await page.waitForTimeout(300);
    const before = await count();
    await page.fill('#qaNote', 'from the pause menu');
    await tapExactly(page, cdp, '#qaOverlay [data-qs="send"]');
    await page.waitForSelector('#qaCode', { timeout: 20_000 });
    await expect(page.locator('[data-gate-mode]')).toHaveCount(0);
    expect(await count()).toBe(before + 1);
  } finally {
    await browser.close();
  }
});
