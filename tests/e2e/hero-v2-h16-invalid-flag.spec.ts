import { test, expect } from '@playwright/test';
import { mkdirSync, writeFileSync } from 'node:fs';
import { bootSettled, launch } from './helpers/touch';

/* eslint-disable @typescript-eslint/no-explicit-any */
// H16: malformed opt-in query must not suppress the existing default art.
// This gate covers initial navigation; it deliberately does not mutate the URL
// or set heroart=0, unlike the isolated legacy rollback test.
test('hero v2: invalid opt-in names preserve the current default hero', async () => {
  test.setTimeout(360_000);
  const dir = 'test-results/hero-v2-h16-invalid-flag';
  mkdirSync(dir, { recursive: true });
  const results: Record<string, any> = {};
  const errors: string[] = [];
  const variants = [['default', ''], ['empty', '&herov2='], ['uppercase', '&herov2=BAD'], ['underscore', '&herov2=foo_bar']] as const;
  try {
    for (const [label, query] of variants) {
      const { browser, page } = await launch({ width: 956, height: 440 }, '?jac=0' + query);
      const requests: string[] = [];
      page.on('request', req => { if (req.url().includes('/assets/hero-v2/')) requests.push(req.url()); });
      page.on('pageerror', e => errors.push(label + ': ' + e.message));
      try {
        await page.evaluate(() => {
          const tf = (window as any).__tf;
          document.getElementById('tutSkip')?.click();
          tf.command({ type: 'openPanel', panel: null });
          tf.command({ type: 'setQuality', q: 'low' });
          tf.state.hotbar[tf.state.hotbarIndex] = null;
          document.body.classList.add('tf-cutscene');
          setInterval(() => {
            tf.state.quests.scenes.length = 0;
            tf.state.timeOfDay = .5; tf.state.weather = 'clear';
            const root = tf.scene.getObjectByName('char-hero-adult');
            if (root) {
              const at = root.localToWorld(root.position.clone().set(0, 1, 0));
              tf.camAt([at.x + 2.5, at.y + .15, at.z + 4.3], at.toArray());
            }
          }, 50);
        });
        await bootSettled(page);
        const read = () => page.evaluate(() => {
          const tf = (window as any).__tf;
          const root = tf.scene.getObjectByName('char-hero-adult');
          const v2 = (window as any).__tfHeroV2;
          const pilot = (window as any).__tfHeroArt;
          const visibleMeshes: string[] = [];
          if (root) root.traverse((o: any) => {
            if (!o.isMesh) return;
            for (let n = o; n; n = n.parent) if (!n.visible) return;
            visibleMeshes.push(o.name || '(unnamed)');
          });
          return {
            root: root?.uuid ?? null, attachedPilot: !!root?.userData.heroArt,
            pilotHeads: pilot?.heads ?? null, pilotMounted: pilot?.mounted ?? null,
            skipped: pilot?.skipped ?? null, v2Requested: v2.requested,
            v2Active: v2.active, v2Mounted: v2.mounted, v2Error: v2.error,
            v2Node: !!root?.getObjectByName('hero-v2'),
            visibleMeshes: visibleMeshes.sort(), look: { ...tf.state.heroLook },
            quality: tf.state.quality
          };
        });
        await expect.poll(async () => !!(await read()).root, { timeout: 40_000 }).toBe(true);
        // Wait for stable art inventory instead of assuming a fixed async load time.
        let stable: any = null, previous = '', repeats = 0;
        await expect.poll(async () => {
          stable = await read();
          const key = JSON.stringify(stable);
          repeats = key === previous ? repeats + 1 : 0; previous = key;
          return repeats >= 3 && stable.visibleMeshes.length > 0;
        }, { timeout: 40_000, intervals: [250, 500, 500, 500] }).toBe(true);
        await page.screenshot({ path: dir + '/' + label + '.png', scale: 'css', timeout: 60_000 });
        const after = await read();
        results[label] = { before: stable, after, requests };
        expect.soft(after.root).toBe(stable.root);
        expect.soft(after.visibleMeshes).toEqual(stable.visibleMeshes);
        expect.soft(after.v2Requested).toBe(0);
        expect.soft(after.v2Active).toBe(0);
        expect.soft(after.v2Mounted).toBe(0);
        expect.soft(after.v2Node).toBe(false);
        expect.soft(after.v2Error).toBe('');
        if (label === 'default') {
          // Fail closed if default art is not actually active on this build.
          expect(after.attachedPilot, 'baseline uses the current default pilot').toBe(true);
          expect(after.pilotHeads).toBeGreaterThan(0);
        } else {
          const baseline = results.default.after;
          expect.soft(after.attachedPilot, label + ' must not disable default art').toBe(baseline.attachedPilot);
          expect.soft(after.look).toEqual(baseline.look);
          expect.soft(after.quality).toBe(baseline.quality);
          expect.soft(after.visibleMeshes, label + ' visible inventory').toEqual(baseline.visibleMeshes);
        }
      } finally { await browser.close(); }
    }
    expect(errors).toEqual([]);
  } finally {
    writeFileSync(dir + '/receipt.json', JSON.stringify({ results, errors,
      limitations: 'Software GL; scene inventory and original frames, not pixel equality. Request listener starts after launch; v2Requested covers earlier adapter requests.' }, null, 2));
  }
});
