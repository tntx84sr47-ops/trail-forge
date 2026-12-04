import { test, expect } from '@playwright/test';
import { launch, tap } from './helpers/touch';

/**
 * T-5 stage 2: G6 stem music wired into the live game. A real touch unlocks the AudioContext, then the 3 stems of
 * the camp theme must start and the procedural director must go quiet. Headless: proves wiring/state only, not how it sounds.
 */
const VP = { width: 956, height: 440 };
type Probe = { music: { on: boolean; theme: string; part: string; intensity: number; voices: number } };

test('T5-music: camp theme starts after a real touch, follows day/night, procedural director yields', async () => {
  test.setTimeout(240_000);
  const { browser, page, cdp } = await launch(VP);
  await page.evaluate(() => document.getElementById('tutSkip')?.click());
  await tap(cdp, { x: 480, y: 220 });
  await tap(cdp, { x: 480, y: 230 });
  const probe = () => page.evaluate(() => (window as unknown as { __tfWire: { probe: () => Probe; errors: string[] } }).__tfWire.probe().music);
  await page.evaluate(() => {
    const s = (window as unknown as { __tf: { state: { timeOfDay: number } } }).__tf.state;
    s.timeOfDay = 0.45;
  });
  await expect.poll(async () => (await probe()).on, { timeout: 90_000, intervals: [1000] }).toBe(true);
  const day = await probe();
  expect(day.theme).toBe('home');
  expect(day.part).toBe('day');
  expect(day.voices).toBe(3);

  const proc = await page.evaluate(() => (window as unknown as { __tf: { audio: () => { music: { phase: string } } } }).__tf.audio().music.phase);
  expect(proc, 'procedural director silent while G6 plays').not.toBe('phrase');

  await page.evaluate(() => {
    (window as unknown as { __tf: { state: { timeOfDay: number } } }).__tf.state.timeOfDay = 0.03;
  });
  await expect.poll(async () => (await probe()).part, { timeout: 30_000, intervals: [1000] }).toBe('night');
  const errs = await page.evaluate(() => (window as unknown as { __tfWire: { errors: string[] } }).__tfWire.errors);
  expect(errs).toEqual([]);
  await page.screenshot({ path: 'docs/shots/t5-music-night-956x440.png' });
  await browser.close();
});
