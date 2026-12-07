/* COMBAT K14 — capture on a phone, end to end, with REAL touches only (tapExactly: the finger must land on the button
   itself, never on whatever covers it) at 956x440, right- and left-hand layouts. A real tap on the hotbar slot takes the
   blowpipe; real Fire taps (ready ring) alert the deer (👀), fill its calm bar, it falls asleep and a later dart catches
   it → album + combat.pen. Setup (deer pinned on the dot ray, as in b1-capture / T29-aim) is state; every game action is
   a touch. Shots: docs/shots/k14-capture-<right|left>-956x440.png. SwiftShader: browser correctness, not a phone. */
import { test, expect, type Page } from '@playwright/test';
import { launch, tapExactly } from './helpers/touch';

const VP = { width: 956, height: 440 };
type TF = {
  state: any; // eslint-disable-line @typescript-eslint/no-explicit-any
  game: { heightAt: (x: number, z: number) => number };
  command: (c: unknown) => void;
};
type B1 = { capture: { shown: number; last: string }; banner: { last: string } };

async function setup(page: Page, leftHand: boolean) {
  await page.addStyleTag({ content: '.q1-scene{display:none!important}' }); // G264 prologue card over the Fire orb (Grok)
  await page.evaluate((lh) => {
    document.getElementById('tutSkip')?.click();
    const g = document.getElementById('rotateGate');
    if (g) (g as HTMLElement).hidden = true;
    const st = (window as unknown as { __tf: TF }).__tf.state;
    st.familyMode = true;
    st.controls.leftHand = lh;
    if (st.quests?.scenes) st.quests.scenes.length = 0;
    if (st.story) st.story.card = null;
    if (!st.inventory.some((r: { id: string }) => r.id === 'dart_rifle')) st.inventory.push({ id: 'dart_rifle', qty: 1 });
    st.hotbar[3] = 'dart_rifle';
    st.hotbarIndex = 0;
  }, leftHand);
  await page.evaluate(() => {
    const t = (window as unknown as { __tf: TF }).__tf;
    const st = t.state;
    const deer = st.animals.find((a: { kind: string }) => a.kind === 'deer') ?? st.animals[0];
    // Stand at the camp and pick the yaw with the flattest ground 12 m ahead. The shoulder camera sits 2.3 m behind and 0.75 m to the
    // right of the head, so the dot ray runs 0.75 m to the right of the player's line; put the deer on that ray and pitch the view
    // so the ray passes 1 m above the deer's ground.
    const px0 = st.player.position.x as number;
    const pz0 = st.player.position.z as number;
    const at = (yaw: number) => ({
      x: px0 + Math.sin(yaw) * 12 + -Math.cos(yaw) * 0.75,
      z: pz0 + Math.cos(yaw) * 12 + Math.sin(yaw) * 0.75,
    });
    let yaw = 0;
    let bestRough = Infinity;
    for (let k = 0; k < 24; k++) {
      const y = (k / 24) * Math.PI * 2;
      const q = at(y);
      let rough = Math.abs(t.game.heightAt(q.x, q.z) - t.game.heightAt(px0, pz0));
      for (const f of [0.25, 0.5, 0.75, 1.25]) rough += Math.abs(t.game.heightAt(px0 + Math.sin(y) * 12 * f, pz0 + Math.cos(y) * 12 * f) - t.game.heightAt(px0, pz0)) * 0.5;
      if (rough < bestRough) {
        bestRough = rough;
        yaw = y;
      }
    }
    st.player.yaw = yaw;
    const { x: dx, z: dz } = at(yaw);
    for (const a of st.animals) {
      if (a !== deer) {
        a.x += 400;
        a.z += 400;
      }
    }
    deer.dead = false;
    // Keep the companions out of the shoulder camera so the screenshot shows the shot, not a faded body.
    const jac = st.companions.jacqueline;
    jac.controller = 'ai';
    jac.mode = 'stay';
    jac.x = px0 - 20;
    jac.z = pz0 - 20;
    // Re-applied every 20 ms: the deer wanders and the client camera nudges the pitch; the dart needs a few game seconds on SwiftShader.
    const pin = () => {
      const py = st.player.position.y as number;
      const gy = t.game.heightAt(dx, dz);
      deer.x = dx;
      deer.z = dz;
      deer.y = gy;
      const r = 12 + 2.3;
      st.player.pitch = Math.asin(Math.max(-0.5, Math.min(0.5, (py + 1.55 + 0.4 - (gy + 1.0)) / r)));
    };
    pin();
    (window as unknown as { __pin: number }).__pin = window.setInterval(pin, 20);
  });
  await page.waitForTimeout(700);
}

for (const hand of ['right', 'left'] as const) {
  test(`K14: capture with real touches only (${hand}-hand layout)`, async () => {
    test.setTimeout(240_000);
    const { browser, page, cdp } = await launch(VP);
    await setup(page, hand === 'left');
    expect(await page.evaluate(() => document.querySelector('.left-hand') !== null)).toBe(hand === 'left');
    // a real tap on hotbar slot 4 takes the blowpipe
    await tapExactly(page, cdp, '#hotbar [data-h="3"]');
    await page.waitForFunction(() => (window as unknown as { __tf: TF }).__tf.state.hotbar[(window as unknown as { __tf: TF }).__tf.state.hotbarIndex] === 'dart_rifle', null, { timeout: 5_000 });
    const fireBox = await page.evaluate(() => { const b = document.querySelector('[data-btn="fire"]')!.getBoundingClientRect(); return { x: b.x + b.width / 2 }; });
    if (hand === 'left') expect(fireBox.x, 'left hand: Fire sits on the left half').toBeLessThan(VP.width / 2);
    else expect(fireBox.x, 'right hand: Fire sits on the right half').toBeGreaterThan(VP.width / 2);

    const seen = new Set<string>();
    let shot = false;
    let taps = 0;
    for (; taps < 30; taps++) {
      const before = await page.evaluate(() => (window as unknown as { __tfB1: B1 }).__tfB1.capture.shown);
      await page.waitForFunction(() => ((window as unknown as { __tfB1: { fire?: { reload: number } } }).__tfB1.fire?.reload ?? 1) >= 1, null, { timeout: 10_000 });
      await tapExactly(page, cdp, '[data-btn="fire"]');
      await page
        .waitForFunction(
          (b) => {
            const w = window as unknown as { __tf: TF; __tfB1: B1 };
            return w.__tfB1.capture.shown > b || w.__tf.state.album.includes('deer');
          },
          before,
          { timeout: 20_000 },
        )
        .catch(() => undefined);
      const s = await page.evaluate(() => {
        const w = window as unknown as { __tf: TF; __tfB1: B1 };
        return { last: w.__tfB1.capture.last, album: w.__tf.state.album.includes('deer') as boolean };
      });
      if (s.last) seen.add(s.last);
      if (!shot && (s.last === 'capture:calm' || s.last === 'capture:almost')) {
        await page.screenshot({ path: `docs/shots/k14-capture-${hand}-956x440.png` });
        shot = true;
      }
      if (s.album) break;
      await page.waitForTimeout(400);
    }
    const end = await page.evaluate(() => {
      const w = window as unknown as { __tf: TF; __tfB1: B1 };
      return { album: w.__tf.state.album.includes('deer') as boolean, pen: w.__tf.state.combat?.pen ?? [] };
    });
    console.log(`K14 ${hand}: ${taps + 1} real Fire taps, hints ${[...seen].join(',')}`);
    expect(seen.has('capture:alert'), `first darts only alert it (${[...seen].join(',')})`).toBe(true);
    expect(end.album, `captured after ${taps + 1} taps`).toBe(true);
    expect(end.pen.find((p: { kind: string }) => p.kind === 'deer')?.n).toBe(1);
    if (!shot) await page.screenshot({ path: `docs/shots/k14-capture-${hand}-956x440.png` });
    await browser.close();
  });
}
