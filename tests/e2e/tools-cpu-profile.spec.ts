/** TOOL (not a gate): 12 s CPU profile of the main thread while the hero walks through a village with a horse called; prints the top self-time
 *  functions as `PROF <ms> ms <function> <file>:<line>`. Edit the scenario (position, `?query`, commands) to profile a case, then:
 *  npx playwright test tests/e2e/tools-cpu-profile.spec.ts --trace off 2>&1 | grep PROF
 *  Note: "(program)" is native time (WebGL submit + software raster in Chromium here); JS self time is what you can change. */
import { test } from '@playwright/test';
import { launch } from './helpers/touch';
/* eslint-disable @typescript-eslint/no-explicit-any */
test('cpu profile (tool)', async () => {
  test.setTimeout(240_000);
  const { browser, page } = await launch({ width: 956, height: 440 }, '?jac=0');
  await page.evaluate(() => { const tf = (window as any).__tf; document.getElementById('tutSkip')?.click(); setInterval(() => { tf.state.quests.scenes.length = 0; }, 100); const v = tf.state.villages[0]; const p = tf.state.player.position; p.x = v.center.x; p.z = v.center.z; p.y = tf.game.heightAt(v.center.x, v.center.z) + 1; setInterval(() => (window as any).__tf.command({ type: 'move', x: 0.3, z: 1 }), 50); tf.command({ type: 'callHorse' }); });
  await page.waitForTimeout(6000);
  const cdp = await page.context().newCDPSession(page);
  await cdp.send('Profiler.enable'); await cdp.send('Profiler.setSamplingInterval', { interval: 500 }); await cdp.send('Profiler.start');
  await page.waitForTimeout(12000);
  const { profile } = await cdp.send('Profiler.stop') as any;
  const self = new Map<string, number>(); const byId = new Map<number, any>();
  for (const n of profile.nodes) byId.set(n.id, n);
  const dt = profile.timeDeltas as number[]; const samples = profile.samples as number[];
  let total = 0;
  for (let i = 0; i < samples.length; i++) { const n = byId.get(samples[i]); const cf = n.callFrame; const key = `${cf.functionName || '(anon)'} ${cf.url.split('/').slice(-2).join('/')}:${cf.lineNumber}`; self.set(key, (self.get(key) ?? 0) + dt[i]!); total += dt[i]!; }
  const top = [...self.entries()].sort((a, b) => b[1] - a[1]).slice(0, 22);
  console.log('PROF total ms', Math.round(total / 1000));
  for (const [k, v] of top) console.log('PROF', String(Math.round(v / 1000)).padStart(6), 'ms', k);
  await browser.close();
});
