import { test, expect } from '@playwright/test';
import { launch, swipe } from './helpers/touch';

test('H4: camera never closer than 1.2 m to a villager, including one standing in the boom', async () => {
  test.setTimeout(180_000);
  const { browser, page, cdp } = await launch();
  const worst = await page.evaluate(() => {
    const tf = (window as unknown as { __tf: any }).__tf;
    const st = tf.game.state;
    tf.goVillageCenter('lakeside');
    const n = st.npcs.find((x: any) => !x.hostile && x.role !== 'child')!;
    const p = st.player;
    let min = Infinity;
    // stand a villager exactly where the camera boom would sit, at several yaws
    for (const yaw of [0, 1.1, 2.2, 3.3, 4.4, 5.5]) {
      p.yaw = yaw;
      for (const back of [0.4, 1.0, 2.0, 3.5, 5.0]) {
        n.x = p.position.x - Math.sin(yaw) * back;
        n.z = p.position.z - Math.cos(yaw) * back;
        n.y = p.position.y - 1;
        n.tx = n.x;
        n.tz = n.z;
        tf.cameraBasis();
        min = Math.min(min, tf.cameraMinCharDist());
      }
    }
    return min;
  });
  expect(worst).toBeGreaterThanOrEqual(1.18);

  // and with real touch swipes while a villager stands next to the hero
  await page.evaluate(() => {
    const tf = (window as unknown as { __tf: any }).__tf;
    const st = tf.game.state;
    const n = st.npcs.find((x: any) => !x.hostile && x.role !== 'child')!;
    n.x = st.player.position.x + 0.9;
    n.z = st.player.position.z - 0.5;
    n.tx = n.x;
    n.tz = n.z;
  });
  let min = Infinity;
  for (let i = 0; i < 4; i++) {
    await swipe(cdp, { x: 560, y: 200 }, { x: 740, y: 200 }, 10);
    await page.evaluate(() => {
      const tf = (window as unknown as { __tf: any }).__tf;
      const st = tf.game.state;
      const n = st.npcs.find((x: any) => !x.hostile && x.role !== 'child')!;
      n.x = st.player.position.x + 0.9;
      n.z = st.player.position.z - 0.5;
      n.tx = n.x;
      n.tz = n.z;
    });
    await page.waitForTimeout(300);
    min = Math.min(min, await page.evaluate(() => (window as unknown as { __tf: any }).__tf.cameraMinCharDist()));
  }
  expect(min).toBeGreaterThanOrEqual(1.15);
  await page.screenshot({ path: 'test-results/h4-village.png' });
  await browser.close();
});
