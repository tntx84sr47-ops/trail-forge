/* LIVEOPS VQ3 report transport, end to end on the phone viewport (956x440, touch): the owner taps QA, picks a category,
   types a note, taps "Send to developers", reads the consent sheet, taps Send → the report lands in the REAL server inbox
   (Node server, same handleReport as the Cloudflare Durable Object) and the sheet shows its code; the code opens the report
   (note, category, screenshot); "Take the report back" deletes it. A child profile without a PIN must HOLD Send 1.5 s:
   a quick tap sends nothing. Pause > Report sends the TFREPORT code. Real touches only (tapExactly). */
import { test, expect } from '@playwright/test';
import { spawn, execSync, type ChildProcess } from 'node:child_process';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { launch, tapExactly, tap, settled, hitCheck } from './helpers/touch';

const PORT = 3893;
const SRV = `http://127.0.0.1:${PORT}`;
const QUERY = `?gpu=1&server=ws://127.0.0.1:${PORT}/tf-ws`;
const VIEW = { width: 956, height: 440 };
let srv: ChildProcess;

test.beforeAll(async () => {
  execSync('npm run build:server', { stdio: 'ignore' });
  srv = spawn('node', ['server/dist/tf2.mjs'], { env: { ...process.env, PORT: String(PORT), REPORTS_TOKEN: 'e2e-owner', TF_DATA: mkdtempSync(join(tmpdir(), 'tf2-vq3-')) }, stdio: 'ignore' });
  for (let i = 0; i < 50; i++) {
    try {
      if ((await fetch(`${SRV}/reports/health`)).ok) return;
    } catch {
      /* not up yet */
    }
    await new Promise((r) => setTimeout(r, 200));
  }
  throw new Error('server did not start');
});
test.afterAll(() => srv?.kill());

const list = async () => (await (await fetch(`${SRV}/reports`, { headers: { authorization: 'Bearer e2e-owner' } })).json()).list as { code: string; cats: string[]; shot: boolean; src: string }[];

test('QA → Send to developers → consent → the report is on the server by its code; take it back', async () => {
  test.setTimeout(180_000);
  const { browser, page, cdp } = await launch(VIEW, QUERY);
  try {
    await page.evaluate(() => ((window as any).__tf.state.parental.profile = 'adult'));
    await tapExactly(page, cdp, '#qaBtn');
    await settled(page, '#qaOverlay [data-qc="gfx"]');
    await tapExactly(page, cdp, '#qaOverlay [data-qc="gfx"]');
    await page.fill('#qaNote', 'дерево висит в воздухе, пиши dad@mail.ru');
    await tapExactly(page, cdp, '#qaOverlay [data-qa="send"]');
    await settled(page, '#tfReportSend [data-rs="send"]');
    const consent = await page.locator('#tfReportSend').innerText();
    expect(consent).toMatch(/Не уходит никогда|Never sent/);
    expect(await page.locator('#tfReportSend [data-rs="shot"]').isChecked()).toBe(true);
    expect(await list()).toHaveLength(0); // nothing left the phone before Send
    await page.screenshot({ path: 'docs/shots/vq3-report-consent-956x440.png' });
    await tapExactly(page, cdp, '#tfReportSend [data-rs="send"]');
    await page.waitForSelector('#tfReportSend [data-rs="code"]', { timeout: 20_000 });
    const code = (await page.locator('#tfReportSend [data-rs="code"]').innerText()).trim();
    expect(code).toMatch(/^[0-9A-Z]{4}-[0-9A-Z]{4}-[0-9A-Z]{4}$/);
    await page.screenshot({ path: 'docs/shots/vq3-report-sent-956x440.png' });

    const got = (await (await fetch(`${SRV}/report/${code}`)).json()).report;
    expect(got.cats).toEqual(['gfx']);
    expect(got.note).toBe('дерево висит в воздухе, пиши [email]');
    expect(got.text).toContain('TF QA REPORT');
    expect(got.text).toContain('categories: Graphics');
    expect(got.text).not.toContain('dad@mail.ru');
    expect(got.shot).toBe(true);
    expect(got.src).toBe('qa');
    const shot = (await (await fetch(`${SRV}/report/${code}/shot`)).json()).shot as string;
    expect(shot).toMatch(/^data:image\/jpeg;base64,/);
    expect((await fetch(`${SRV}/report/${code}?format=text`).then((r) => r.text())).split('\n')[0]).toContain(code);

    await tapExactly(page, cdp, '#tfReportSend [data-rs="take"]');
    await expect(page.locator('#tfReportSend [data-rs="status"]')).toContainText(/удалён|deleted/);
    expect((await fetch(`${SRV}/report/${code}`)).status).toBe(404);
    await tapExactly(page, cdp, '#tfReportSend [data-rs="close"]');
    await expect(page.locator('#tfReportSend')).toHaveCount(0);
  } finally {
    await browser.close();
  }
});

test('child profile, no PIN: a quick tap on Send sends nothing; a 1.5 s hold by a grown-up sends', async () => {
  test.setTimeout(180_000);
  const { browser, page, cdp } = await launch(VIEW, QUERY);
  try {
    await page.evaluate(() => {
      const p = (window as any).__tf.state.parental;
      p.profile = 'child';
      p.pinHash = '';
    });
    const before = (await list()).length;
    if ((await page.evaluate(() => document.documentElement.lang)) !== 'ru') await tapExactly(page, cdp, '[data-act="lang"]'); // the owner plays in RU
    await tapExactly(page, cdp, '#qaBtn');
    await settled(page, '#qaOverlay [data-qa="send"]');
    await tapExactly(page, cdp, '#qaOverlay [data-qa="send"]');
    await settled(page, '#tfReportSend [data-rs="send"]');
    await expect(page.locator('#tfReportSend')).toContainText('Нужен взрослый: удерживай «Отправить» 1,5 с');
    await page.screenshot({ path: 'docs/shots/vq3-report-child-consent-ru-956x440.png' });
    await tapExactly(page, cdp, '#tfReportSend [data-rs="send"]');
    await page.waitForTimeout(2200);
    expect((await list()).length).toBe(before);
    await expect(page.locator('#tfReportSend [data-rs="code"]')).toHaveCount(0);
    const r = await hitCheck(page, '#tfReportSend [data-rs="send"]');
    expect(r.ok).toBe(true);
    await tap(cdp, r.pt, 1900); // a grown-up holds Send
    await page.waitForSelector('#tfReportSend [data-rs="code"]', { timeout: 20_000 });
    expect((await list()).length).toBe(before + 1);
    await expect(page.locator('#tfReportSend')).toContainText('Отчёт отправлен');
    await page.screenshot({ path: 'docs/shots/vq3-report-sent-ru-956x440.png' });
  } finally {
    await browser.close();
  }
});

test('Pause > Report > Send to developers sends the TFREPORT code and the error log', async () => {
  test.setTimeout(180_000);
  const { browser, page, cdp } = await launch(VIEW, QUERY);
  try {
    await page.evaluate(() => {
      (window as any).__tf.state.parental.profile = 'adult';
      (window as any).__tf.command({ type: 'openPanel', panel: 'report' });
    });
    await page.waitForSelector('[data-r="send"]', { state: 'visible', timeout: 10_000 });
    await settled(page, '[data-r="send"]');
    await page.screenshot({ path: 'docs/shots/vq3-report-pause-956x440.png' });
    await tapExactly(page, cdp, '[data-r="send"]');
    await settled(page, '#tfReportSend [data-rs="send"]');
    await page.locator('#tfReportSend [data-rs="shot"]').uncheck(); // the screenshot is a choice
    await tapExactly(page, cdp, '#tfReportSend [data-rs="send"]');
    await page.waitForSelector('#tfReportSend [data-rs="code"]', { timeout: 20_000 });
    const code = (await page.locator('#tfReportSend [data-rs="code"]').innerText()).trim();
    const got = (await (await fetch(`${SRV}/report/${code}`)).json()).report;
    expect(got.src).toBe('pause');
    expect(got.shot).toBe(false);
    expect(got.text).toMatch(/^TFREPORT1\./);
    expect(got.text).toContain('errors:');
  } finally {
    await browser.close();
  }
});
