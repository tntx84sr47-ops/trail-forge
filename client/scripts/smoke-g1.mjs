import puppeteer from 'puppeteer-core';

const url = process.env.TF_URL || 'http://127.0.0.1:4851/';
const browser = await puppeteer.launch({
  executablePath: process.env.CHROME_PATH || '/usr/bin/google-chrome-stable',
  headless: 'new',
  args: ['--no-sandbox', '--disable-gpu', '--disable-dev-shm-usage'],
});

const page = await browser.newPage();
await page.setViewport({ width: 390, height: 844 });
const errors = [];
page.on('pageerror', (e) => errors.push(String(e)));
await page.goto(url, { waitUntil: 'load', timeout: 120000 });
await page.waitForSelector('#game-canvas', { timeout: 30000 });
await new Promise((r) => setTimeout(r, 2500));

const ok = await page.evaluate(() => {
  const c = document.querySelector('#game-canvas');
  return !!(c && c.width > 0 && c.height > 0);
});

await browser.close();
if (!ok || errors.length) {
  console.error('FAIL', { ok, errors });
  process.exit(1);
}
console.log('G1 smoke OK', url);
