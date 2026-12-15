import { test, expect, chromium } from '@playwright/test';
import { APP, SWIFT } from './helpers/touch';

/**
 * WORLD W100 HORSE-TRUST-ROOM (S-cb09ee2) in the real client: a local second member (a child, __TF.game.addPlayer, no
 * hub) crouches next to a wild horse while the host stands far away; the horse's trust grows from her calm presence
 * and at full trust it becomes HER horse (owner = her member id). Before W100 only the host's presence counted.
 * 956x440 touch, SwiftShader (not an iPhone). Trust starts at 85 to keep the run short (the full climb is unit-tested).
 * Shot: docs/shots/world-w100-horse-trust-room-956x440.png (the won horse next to the child).
 */
type TF = { state: any; game?: any; heightAt(x: number, z: number): number; camAt(eye: number[] | null, at?: number[]): void }; // eslint-disable-line @typescript-eslint/no-explicit-any

test('a child in the room wins a wild horse by calm presence', async () => {
  test.setTimeout(240_000);
  const browser = await chromium.launch({ headless: true, args: SWIFT });
  const context = await browser.newContext({ viewport: { width: 956, height: 440 }, hasTouch: true, isMobile: true });
  const page = await context.newPage();
  await page.goto(APP + '?world=1&jac=0', { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => !!(window as unknown as { __tf?: TF }).__tf?.camAt, null, { timeout: 90_000 });
  await page.addStyleTag({ content: '#tf-region-card,#pwaHint{display:none!important}' });
  const setup = await page.evaluate(() => {
    const w = window as unknown as { __tf: TF; __TF?: { game: any } }; // eslint-disable-line @typescript-eslint/no-explicit-any
    const tf = w.__tf;
    const g = tf.game ?? w.__TF!.game;
    const st = tf.state;
    document.getElementById('tutSkip')?.click();
    const ok = g.addPlayer('kid', { profile: 'child', char: 'hero' });
    const h = st.horses.find((q: any) => !q.tamed); // eslint-disable-line @typescript-eslint/no-explicit-any
    if (!ok || !h) return { ok: false, horse: !!h };
    h.mounted = false;
    const hx = h.x, hz = h.z;
    const kid = st.slices.kid.player;
    kid.mounted = false;
    // the host 60 m away, the child 4 m from the horse
    st.player.mounted = false;
    const host = st.player.position;
    host.x = hx + 60; host.z = hz + 60; host.y = tf.heightAt(host.x, host.z) + 0.5;
    g.command({ type: 'crouch', on: true }, 'kid');
    ((st.horseLife ??= {}).trust ??= {})[h.id] = { v: 85, fed: -1 };
    setInterval(() => {
      st.quests.scenes.length = 0; if (st.story) st.story.card = null; st.weather = 'clear'; st.timeOfDay = 0.42;
      if (!h.tamed) { h.x = hx; h.z = hz; }
      const k = st.slices.kid?.player;
      if (k) { k.position.x = hx + 4; k.position.z = hz; k.position.y = tf.heightAt(hx + 4, hz) + 0.2; k.crouching = true; }
    }, 50);
    (window as unknown as { __w100: unknown }).__w100 = { id: h.id, hx, hz };
    return { ok: true, id: h.id };
  });
  expect(setup.ok).toBe(true);
  await page.waitForFunction((id) => {
    const st = (window as unknown as { __tf: TF }).__tf.state;
    return !!st.horses.find((q: { id: string; tamed?: boolean }) => q.id === id)?.tamed;
  }, setup.id, { timeout: 120_000 });
  const r = await page.evaluate((id) => {
    const tf = (window as unknown as { __tf: TF }).__tf;
    const st = tf.state;
    const h = st.horses.find((q: { id: string }) => q.id === id);
    const { hx, hz } = (window as unknown as { __w100: { hx: number; hz: number } }).__w100;
    const y = tf.heightAt(hx, hz);
    const k = st.slices.kid?.player?.position ?? { x: hx + 4, z: hz }; const mx = (h.x + k.x) / 2, mz = (h.z + k.z) / 2; const hp = st.player.position; hp.x = mx; hp.z = mz - 6; hp.y = tf.heightAt(hp.x, hp.z) + 0.3; // the horse is won: bring the host over so the drawn horse is in range for the shot
    tf.camAt([mx + 6, y + 8, mz + 9], [mx, y + 0.6, mz]);
    return { owner: st.horseLife?.ids?.[id]?.owner ?? null, tamed: h.tamed, me: st.activeId, h: [h.x, h.y, h.z].map(Math.round), k: [k.x, k.z].map(Math.round), y: Math.round(y), host: [st.player.position.x, st.player.position.z].map(Math.round) };
  }, setup.id);
  await page.waitForTimeout(1500);
  await page.screenshot({ path: 'docs/shots/world-w100-horse-trust-room-956x440.png' });
  console.log('W100', JSON.stringify(r));
  expect(r.tamed).toBe(true);
  expect(r.owner).toBe('kid');
  await browser.close();
});
