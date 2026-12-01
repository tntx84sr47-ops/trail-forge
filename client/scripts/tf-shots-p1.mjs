import puppeteer from 'puppeteer-core';
import path from 'path';
const OUT = '/agent/repos/tmp-9d74054ee3be2b81/docs/shots';
const browser = await puppeteer.launch({
  executablePath: '/usr/bin/google-chrome-stable', headless: 'new',
  args: ['--no-sandbox','--disable-dev-shm-usage','--use-gl=angle','--use-angle=swiftshader','--enable-webgl','--ignore-gpu-blocklist','--enable-unsafe-swiftshader'],
});
async function shot(name, wait=8000) {
  const page = await browser.newPage();
  await page.setViewport({ width: 844, height: 390 });
  await page.goto('http://127.0.0.1:4851/?t='+Date.now(), { waitUntil: 'networkidle0', timeout: 90000 });
  await page.waitForSelector('#game-canvas');
  // wait for glb forest upgrade
  await new Promise(r => setTimeout(r, wait));
  const info = await page.evaluate(() => {
    const r = window.__THREE_RENDERER || null;
    // poke scene via canvas
    return {
      menuHidden: document.querySelector('#menu')?.hasAttribute('hidden'),
      fps: document.querySelector('#fps')?.textContent,
    };
  });
  // collect renderer.info via console hook
  const perf = await page.evaluate(() => {
    // @ts-ignore
    const tf = window.__tf;
    return tf ? { hasTf: true } : { hasTf: false };
  });
  console.log(name, info, perf);
  await page.screenshot({ path: path.join(OUT, name), type: 'png' });
  await page.close();
}
await shot('P1-forest-moontrail.png', 10000);
await shot('P1-terrain-splat.png', 7000);
await shot('P1-day.png', 6000);
await browser.close();
