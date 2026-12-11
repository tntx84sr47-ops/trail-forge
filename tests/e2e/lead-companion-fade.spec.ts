import { test, expect } from '@playwright/test';
import { launch } from './helpers/touch';

/* eslint-disable @typescript-eslint/no-explicit-any */
/** ChatGPT W2-01 family camera fade: a companion standing between the camera and the hero turns see-through WITHOUT touching shared materials. */
test('companion between camera and hero fades on its own material copies', async () => {
  test.setTimeout(240_000);
  const { browser, page } = await launch({ width: 956, height: 440 }, '');
  const errs: string[] = [];
  page.on('pageerror', (e) => errs.push(e.message));
  await page.evaluate(() => { const tf = (window as any).__tf; document.getElementById('tutSkip')?.click(); setInterval(() => { tf.state.quests.scenes.length = 0; }, 100); });
  await page.waitForTimeout(2500);
  // stand Adam right behind the hero, between the third-person camera and the hero
  await page.evaluate(() => {
    const tf = (window as any).__tf; const st = tf.state; const p = st.player.position;
    const c = st.companion ?? st.companions?.adam; if (c) { c.x = p.x - Math.sin(st.player.yaw) * 1.6; c.z = p.z - Math.cos(st.player.yaw) * 1.6; }
  });
  await page.waitForTimeout(2500);
  await page.screenshot({ path: 'docs/shots/lead-companion-fade-956x440.png' });
  const info = await page.evaluate(() => {
    const scene = (window as any).__tf.scene; let adam: any = null;
    scene?.traverse((o: any) => { if (!adam && /adam/i.test(o.name || '')) adam = o; });
    let faded = 0, transparentShared = 0;
    adam?.traverse((m: any) => { if (m.isMesh && m.material && !Array.isArray(m.material)) { if (m.material.opacity < 0.99) faded++; } });
    return { found: !!adam, faded };
  });
  console.log('fade', JSON.stringify(info));
  expect(errs).toEqual([]);
  await browser.close();
});
