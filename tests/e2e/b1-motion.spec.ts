/* OD-2b (COMBAT) — mob and boss body motion in the real client (956x440). Three staged scenes, three frames each:
   wolves walking home (legs walk, no sliding), wolves charging (run cycle, lean, rear-back before the bite) and Tinnik
   walking at the hero (heavy gait). K7-F1: three tests, each on a fresh page (one long page starved in SwiftShader). Frames: test-results/od2b/<TF_TAG>-<scene>-<n>.png (TF_TAG=before|after); the committed sheets are
   docs/shots/od2b-motion-before.png, docs/shots/od2b-motion-after.png and docs/shots/od2b-walk-closeup.png. */
import { test, expect, type Page } from '@playwright/test';
import { launch } from './helpers/touch';
import { mkdirSync } from 'node:fs';

/* eslint-disable @typescript-eslint/no-explicit-any */
const VP = { width: 956, height: 440 };
const TAG = process.env.TF_TAG ?? 'after';
const DIR = 'test-results/od2b';
const T = { x: 255, z: -195 }; // Tinnik's arena

async function frames(page: Page, scene: string, n = 3, gap = 260) {
  for (let i = 0; i < n; i++) {
    await page.waitForTimeout(gap);
    await page.screenshot({ path: `${DIR}/${TAG}-${scene}-${i + 1}.png` });
    if (process.env.TF_DEBUG) console.log(scene, i, await page.evaluate(() => { const st = (window as any).__tf.state; const p = st.player.position; return JSON.stringify({ p: [p.x.toFixed(1), p.z.toFixed(1)], yaw: st.player.yaw.toFixed(2), wt: st.walkTarget, mobs: st.combat.mobs.map((m: any) => [m.mode, m.x.toFixed(1), m.z.toFixed(1)]), boss: (st.combat.bosses ?? []).map((b: any) => [b.mode, b.x.toFixed(1), b.z.toFixed(1)]) }); }));
  }
}

/** A fresh page on the open sand west of Tinnik's arena (Family, day; audio unlocked by a real tap). K7-F1: each scene
 *  gets its own page — one 6-minute page sank to ~0.1× game time in SwiftShader and was OOM-killed (K7 audit). */
async function start() {
  mkdirSync(DIR, { recursive: true });
  const { browser, page } = await launch(VP);
  await page.addStyleTag({ content: '#q1-scene,#tf-horse-aa,.toast-item{display:none!important}' });
  await page.evaluate(() => {
    document.getElementById('tutSkip')?.click();
    const tf = (window as any).__tf;
    const st = tf.state;
    st.familyMode = true;
    st.timeOfDay = 0.5;
    Object.assign(st.companions.jacqueline, { controller: 'ai', mode: 'wait' });
    st.pet.task = 'idle';
  });
  // open sand west of Tinnik's arena: no trees between the camera and the animals
  await page.evaluate(([x, z]) => {
    const tf = (window as any).__tf;
    const p = tf.state.player.position;
    p.x = x - 48;
    p.z = z;
    p.y = tf.heightAt(p.x, p.z) + 0.1;
    tf.command({ type: 'look', yaw: Math.PI / 2, pitch: -0.3 });
  }, [T.x, T.z]);
  await page.mouse.click(30, 16); // a real pointerdown on the inert title unlocks audio (OD-2b stage 6 footfall sounds)
  await page.waitForTimeout(1500);
  return { browser, page };
}

/** Tinnik's rematch spawn at his arena; the hero stands 14 m away so he walks over. */
async function spawnTinnik(page: Page) {
  await page.evaluate(([x, z]) => {
    const tf = (window as any).__tf;
    const st = tf.state;
    st.combat.mobs.length = 0;
    (st.combat.arenas ??= {}).boss_tinnik = { wins: 1, doneAt: -1e9 };
    const p = st.player.position;
    p.x = x - 12;
    p.z = z;
    p.y = tf.heightAt(p.x, p.z) + 0.1;
  }, [T.x, T.z]);
  await page.waitForFunction(() => ((window as any).__tf.state.combat?.bosses ?? []).some((b: any) => b.id === 'boss_tinnik'), null, { timeout: 30_000 });
  await page.evaluate(() => {
    const tf = (window as any).__tf;
    const st = tf.state;
    const b = st.combat.bosses.find((x: any) => x.id === 'boss_tinnik');
    const p = st.player.position;
    const best = Math.PI / 2;
    tf.command({ type: 'look', yaw: best, pitch: -0.3 });
    // stand 14 m from Tinnik on the camera's side, so he walks into the frame
    p.x = b.x - Math.sin(best) * 14;
    p.z = b.z - Math.cos(best) * 14;
    p.y = tf.heightAt(p.x, p.z) + 0.1;
  });
}

const sideOn = (page: Page) =>
  page.evaluate(() => {
    // hero 9 m from Tinnik, 35° off the camera axis: Tinnik faces the hero, so the camera sees him side-on
    const tf = (window as any).__tf;
    const st = tf.state;
    const b = st.combat.bosses.find((x: any) => x.id === 'boss_tinnik');
    const p = st.player.position;
    // K7 audit: a chased Tinnik can stray; back home first, so the hero stands inside his arena (else he goes quiet)
    if (Math.hypot(b.x - b.home.x, b.z - b.home.z) > 8) {
      b.x = b.home.x;
      b.z = b.home.z;
      b.y = tf.heightAt(b.x, b.z);
    }
    const d = Math.PI / 2 + 0.6;
    p.x = b.x - Math.sin(d) * 9;
    p.z = b.z - Math.cos(d) * 9;
    p.y = tf.heightAt(p.x, p.z) + 0.1;
    tf.command({ type: 'look', yaw: Math.PI / 2, pitch: -0.3 });
  });

/** K7-F1: SwiftShader runs this page at 0.02–0.1× game time (measured), so a boss wind-up can outlast any wait. Steps the
 *  sim itself (the client's __tf.tick, 50 ms a step) until Tinnik reaches the wanted state, then the real renderer draws
 *  the frame. Returns his current attack, or null after `sec` game seconds. */
async function stepUntil(page: Page, want: 'tele' | 'attack' | 'free', sec: number): Promise<string | null> {
  for (let done = 0; done < sec; done += 1) {
    const cur = await page.evaluate((w) => {
      const tf = (window as any).__tf;
      for (let i = 0; i < 20; i++) {
        const b = tf.state.combat.bosses.find((x: any) => x.id === 'boss_tinnik');
        if (!b) return null;
        if (w === 'tele' ? b.mode === 'telegraph' && b.t > 1.3 : w === 'attack' ? b.mode === 'attack' : b.mode !== 'attack') return String(b.cur);
        tf.tick(0.05);
      }
      return null;
    }, want);
    if (cur !== null) return cur;
  }
  return null;
}

test('OD-2b: mobs walk and charge with body motion', async () => {
  test.setTimeout(180_000);
  const { browser, page } = await start();
  const wolves = (mode: string, dx: number, home: number, cross = 0) =>
    page.evaluate(
      ([mode, dx, home, cross]) => {
        const tf = (window as any).__tf;
        const st = tf.state;
        const p = st.player.position;
        const best = Math.PI / 2; // look() below faces +x; the camera sits behind the hero
        const fx = Math.sin(best), fz = Math.cos(best);
        st.combat.mobs.length = 0;
        for (let i = 0; i < 3; i++) {
          const along = (dx as number) + i * 1.6, side = (i - 1) * 2.4 - (cross as number);
          const x = p.x + fx * along + fz * side;
          const z = p.z + fz * along - fx * side;
          const hside = side + 2 * (cross as number);
          const hx = p.x + fx * (home as number) + fz * hside, hz = p.z + fz * (home as number) - fx * hside;
          st.combat.mobs.push({ uid: `od2b_${mode}_${i}`, id: 'touched_wolf', x, y: tf.heightAt(x, z), z, yaw: best + Math.PI, mode, t: 0, bar: 60, barMax: 60, home: { x: hx, z: hz }, target: mode === 'approach' ? st.activeId : null, k: mode === 'idle' ? { pk: 'od2b', pn: 3, rg: 30 } : { pk: 'od2b', pn: 3 } });
        }
      },
      [mode, dx, home, cross] as const,
    );
  // 1) walking home across the view: a regrouping pack (ignores players) walks back to its home 14 m to the side
  await wolves('idle', 8, 8, 5);
  await frames(page, 'walk');
  // 2) charging: approach the hero from 16 m
  await wolves('approach', 11, 11);
  await frames(page, 'charge', 3, 330);
  await browser.close();
});

test('OD-2b: a boss walks with a heavy gait, footfall dust and hoof sounds', async () => {
  test.setTimeout(300_000); // SwiftShader: game time ~0.3× wall time (see the dust wait)
  const { browser, page } = await start();
  await spawnTinnik(page);
  const dust0 = await page.evaluate(() => (window as any).__tfB1.feel.dust as number);
  await frames(page, 'boss', 3, 400);
  const dust1 = await page.evaluate(() => (window as any).__tfB1.feel.dust as number);
  console.log(`OD-2b ${TAG}: boss dust puffs while walking ${dust1 - dust0}`);
  // dust: hero steps 16 m away (side-on), Tinnik walks over; frame just after a footfall puff
  await page.evaluate(() => {
    const tf = (window as any).__tf;
    const st = tf.state;
    const b = st.combat.bosses.find((x: any) => x.id === 'boss_tinnik');
    const p = st.player.position;
    const d = Math.PI / 2 + 0.6;
    p.x = b.x - Math.sin(d) * 16;
    p.z = b.z - Math.cos(d) * 16;
    p.y = tf.heightAt(p.x, p.z) + 0.1;
    tf.command({ type: 'look', yaw: Math.PI / 2, pitch: -0.3 });
  });
  const dA = await page.evaluate(() => (window as any).__tfB1.feel.dust as number);
  // SwiftShader draws a few frames/s and the sim caps dt per frame, so game time runs ~0.3× wall time here: two footfalls
  // of a walking Tinnik can take > 15 s of wall clock (measured: boss t +0.25 s per 0.7 s)
  if (typeof dA === 'number') {
    // K7 audit: Tinnik walked only ~8 m before stopping to strike, sometimes < 2 footfalls in the budget at 0.3× game
    // time; whenever he is within 10 m he is put back at his arena home (the hero stays), so he keeps walking (and
    // stepping) until the puffs come — never out of his 32 m arena (outside it a boss goes quiet, bosses.ts)
    const end = Date.now() + 90_000;
    while (Date.now() < end && ((await page.evaluate(() => (window as any).__tfB1.feel.dust as number)) as number) < dA + 2) {
      await page.evaluate(() => {
        const tf = (window as any).__tf;
        const st = tf.state;
        const b = st.combat.bosses.find((x: any) => x.id === 'boss_tinnik');
        const p = st.player.position;
        if (!b || Math.hypot(b.x - p.x, b.z - p.z) > 10) return;
        b.x = b.home.x;
        b.z = b.home.z;
        b.y = tf.heightAt(b.x, b.z);
      });
      await page.waitForTimeout(250);
    }
    expect(await page.evaluate(() => (window as any).__tfB1.feel.dust as number)).toBeGreaterThanOrEqual(dA + 2);
  }
  else await page.waitForTimeout(1500); // code without boss dust (before shots)
  await page.waitForTimeout(120);
  await page.screenshot({ path: `${DIR}/${TAG}-dust.png` });
  if (typeof dA === 'number') {
    // OD-2b stage 6: each footfall also plays the existing hoof sound of the ground under it
    const snd = await page.evaluate(() => ({ steps: (window as any).__tfB1.feel.steps as number, log: ((window as any).__tf.fxStats().sounds as string[]).filter((x) => x.startsWith('hoof-')) }));
    console.log(`OD-2b ${TAG}: boss footfall sounds ${snd.steps}, engine log ${snd.log.join(',')}`);
    expect(snd.steps).toBeGreaterThanOrEqual(2);
    expect(snd.log.length).toBeGreaterThanOrEqual(1); // the audio engine really played a hoof sound (voices may drop some)
  }
  if (process.env.TF_DEBUG) console.log('fx', JSON.stringify(await page.evaluate(() => { const s = (window as any).__tf.fxStats(); return { p: s.particles, a: s.active, b: s.budget }; })));
  await browser.close();
});

test('OD-2b: a boss winds up and strikes along its attack shape; phase 3 ground strike', async () => {
  test.setTimeout(300_000);
  const { browser, page } = await start();
  await spawnTinnik(page);
  const teleShapes: string[] = [];
  await sideOn(page);
  for (let k = 0; k < 2; k++) {
    const cur = await stepUntil(page, 'tele', 60);
    expect(cur, `wind-up ${k + 1}`).not.toBeNull();
    teleShapes.push(String(cur));
    await page.screenshot({ path: `${DIR}/${TAG}-tele-${k + 1}.png` });
    expect(await stepUntil(page, 'attack', 15), `strike ${k + 1}`).not.toBeNull();
    await page.screenshot({ path: `${DIR}/${TAG}-strike-${k + 1}.png` });
    await sideOn(page);
  }
  console.log(`OD-2b ${TAG}: telegraphs ${teleShapes.join(',')}`);
  // 5) ground strikes throw dust: phase 3 unlocks Tinnik's strip / circle attacks; frame just after such a strike
  await page.evaluate(() => {
    const b = (window as any).__tf.state.combat.bosses.find((x: any) => x.id === 'boss_tinnik');
    b.phase = 3;
  });
  await sideOn(page);
  let slam = '';
  for (let k = 0; k < 6 && !slam; k++) {
    // only for the picture sheet (nothing asserts which attack comes): skip plain mud slams until a ground strike
    const cur = await stepUntil(page, 'attack', 30);
    if (cur === null) {
      console.log(`OD-2b ${TAG}: no ground strike in time`, await page.evaluate(() => JSON.stringify((window as any).__tf.state.combat.bosses.find((x: any) => x.id === 'boss_tinnik') ?? {}).slice(0, 160)));
      break;
    }
    if (cur !== 'mud_slam') {
      slam = cur;
      await page.screenshot({ path: `${DIR}/${TAG}-slam.png` });
    } else await stepUntil(page, 'free', 10);
    await sideOn(page);
  }
  console.log(`OD-2b ${TAG}: ground strike ${slam}`);
  const stats = await page.evaluate(() => {
    const b = (window as any).__tf.state.combat.bosses.find((x: any) => x.id === 'boss_tinnik');
    return { mode: b?.mode };
  });
  console.log(`OD-2b ${TAG}: boss mode at the end ${stats.mode}`);
  expect(stats.mode).toBeTruthy();
  await browser.close();
});
