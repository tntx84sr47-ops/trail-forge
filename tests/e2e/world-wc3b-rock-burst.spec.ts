/* eslint-disable @typescript-eslint/no-explicit-any */
import { test, expect } from '@playwright/test';
import { launch } from './helpers/touch';

/**
 * WORLD W-C3b in the real game: the hero mines a rock with the pick. When it is mined out the rock bursts into
 * Voronoi pieces (three-pinata) that jump apart, land on the terrain and sink away, instead of shrinking. Cosmetic
 * only. 956x440 emulated touch (not an iPhone). Shots: docs/shots/world-wc3b-rock-{burst,rest}-956x440.png.
 */
test('a mined-out rock bursts into pieces that land on the ground', async () => {
  test.setTimeout(300_000);
  const { browser, page } = await launch({ width: 956, height: 440 }, '');
  await page.waitForTimeout(2500);
  const R = await page.evaluate(() => {
    const tf = (window as any).__tf;
    document.getElementById('tutSkip')?.click();
    if (tf.state.quests?.scenes) tf.state.quests.scenes.length = 0;
    if (tf.state.story) tf.state.story.card = null;
    tf.state.timeOfDay = 0.42;
    tf.state.weather = 'clear';
    const st = tf.state;
    const p = st.player.position;
    const rock = st.resources
      .filter((r: any) => r.kind === 'stone' && r.hp > 0)
      .filter((r: any) => !st.resources.some((o: any) => o !== r && o.hp > 0 && Math.hypot(o.x - r.x, o.z - r.z) < 1.5))
      .sort((a: any, b: any) => Math.hypot(a.x - p.x, a.z - p.z) - Math.hypot(b.x - p.x, b.z - p.z))[0];
    p.x = rock.x - 1.0;
    p.z = rock.z;
    p.y = tf.heightAt(p.x, p.z) + 1;
    st.hotbar[0] = 'pick';
    st.hotbarIndex = 0;
    return { id: rock.id, x: rock.x, z: rock.z };
  });
  console.log('W-C3b rock', JSON.stringify(R));
  // the pieces are made in idle time at start-up
  await page.waitForFunction(() => true);
  let done = false;
  for (let i = 0; i < 800 && !done; i++) {
    done = await page.evaluate((id: string) => {
      const tf = (window as any).__tf;
      const r = tf.state.resources.find((q: any) => q.id === id);
      if (r.hp > 0) tf.command({ type: 'action' });
      return r.hp <= 0;
    }, R.id);
    if (!done) await page.waitForTimeout(100);
  }
  expect(done, 'the rock is mined out').toBe(true);
  // look at it from the side, clean frame
  await page.evaluate(({ x, z }: any) => {
    const s = document.createElement('style');
    s.textContent = '#hud, #panel, .tf-toast, #toasts, .story-card, #storyCard, .horse-bar, #tf-horse, #tf-horse-aa, .tf-qa-btn, #tfQaBtn { visibility: hidden !important; }';
    document.head.appendChild(s);
    const tf = (window as any).__tf;
    const p = tf.state.player.position;
    p.x = x - 2.1;
    p.z = z - 2.1;
    p.y = tf.heightAt(p.x, p.z) + 1;
    tf.command({ type: 'look', yaw: Math.PI / 4, pitch: -0.55 });
  }, R);
  const hold = async (ms: number) => {
    for (let t = 0; t < ms; t += 100) {
      await page.evaluate(() => {
        const tf = (window as any).__tf;
        tf.command({ type: 'look', yaw: Math.PI / 4, pitch: -0.55 });
        tf.state.player.yaw = Math.PI / 4;
      });
      await page.waitForTimeout(100);
    }
  };
  await hold(200);
  await page.screenshot({ path: 'docs/shots/world-wc3b-rock-burst-956x440.png' });
  const s1 = await page.evaluate(() => ({ ...(window as any).__tfRockBurst }));
  await hold(2500);
  await page.screenshot({ path: 'docs/shots/world-wc3b-rock-rest-956x440.png' });
  console.log('W-C3b', JSON.stringify(s1));
  expect(s1.bursts, 'the rock burst').toBe(1);
  expect(s1.pieces).toBeGreaterThanOrEqual(6);
  await browser.close();
});
