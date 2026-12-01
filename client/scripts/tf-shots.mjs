import puppeteer from 'puppeteer-core';
import path from 'path';

const OUT = '/agent/repos/tmp-9d74054ee3be2b81/docs/shots';
const url = 'http://127.0.0.1:4851/?nocache=' + Date.now();

const browser = await puppeteer.launch({
  executablePath: '/usr/bin/google-chrome-stable',
  headless: 'new',
  args: [
    '--no-sandbox',
    '--disable-dev-shm-usage',
    '--use-gl=angle',
    '--use-angle=swiftshader',
    '--enable-webgl',
    '--ignore-gpu-blocklist',
    '--enable-unsafe-swiftshader',
  ],
});

async function shot(name, w, h, waitMs = 5000) {
  const page = await browser.newPage();
  await page.setViewport({ width: w, height: h, deviceScaleFactor: 1 });
  page.on('console', (m) => console.log('PAGE', m.type(), m.text()));
  await page.goto(url, { waitUntil: 'networkidle0', timeout: 90000 });
  await page.waitForSelector('#game-canvas', { timeout: 30000 });
  // Wait for first non-zero fps or textures
  await page.waitForFunction(() => {
    const fps = document.querySelector('#fps')?.textContent;
    const menu = document.querySelector('#menu');
    return fps && Number(fps) >= 0 && menu?.hasAttribute('hidden');
  }, { timeout: 20000 }).catch(() => {});
  await new Promise((r) => setTimeout(r, waitMs));
  const info = await page.evaluate(() => ({
    fps: document.querySelector('#fps')?.textContent,
    menuHidden: document.querySelector('#menu')?.hasAttribute('hidden'),
    tutHidden: document.querySelector('#tutorial')?.hasAttribute('hidden'),
    panel: document.querySelector('#panel')?.hasAttribute('hidden'),
  }));
  console.log(name, info);
  await page.screenshot({ path: path.join(OUT, name), type: 'png' });
  await page.close();
}

await shot('P0.1-stylized-heroes.png', 844, 390, 6000);
await shot('P0.3-start-landscape.png', 844, 390, 5000);
await shot('P0.3-start-portrait.png', 390, 844, 3000);
await browser.close();
