import { test, expect } from '@playwright/test';
import { mkdirSync, writeFileSync } from 'node:fs';
import { bootSettled, launch } from './helpers/touch';

/* eslint-disable @typescript-eslint/no-explicit-any */
const DIR = 'test-results/hero-v2-h16-rebuild';
const ASSET = 'hero-contract-dummy';

// H16: independently test retirement of the previous hero on appearance rebuild.
// Keeping its root reference only in the test lets us inspect detached objects;
// this is not a measurement of heap retention, GPU memory or garbage collection.
for (const pending of [false, true]) {
  test('hero v2: appearance rebuild retires ' + (pending ? 'in-flight' : 'mounted') + ' model', async () => {
    test.setTimeout(300_000);
    mkdirSync(DIR, { recursive: true });
    const label = pending ? 'pending' : 'mounted';
    const { browser, page } = await launch({ width: 956, height: 440 }, '?jac=0&heroart=0');
    const errors: string[] = [], routeErrors: string[] = [];
    const snapshots: Record<string, unknown> = {};
    let requests = 0, responses = 0, releaseResponse!: () => void;
    const hold = new Promise<void>(resolve => { releaseResponse = resolve; });
    page.on('pageerror', e => errors.push(e.message));
    const read = () => page.evaluate(() => {
      const w = window as any, tf = w.__tf, s = w.__tfHeroV2;
      const root = tf.scene.getObjectByName('char-hero-adult'), old = w.__h16RetiredHero;
      const inspect = (r: any) => {
        const models: string[] = [];
        r?.traverse((o: any) => { if (o.name === 'hero-v2') models.push(o.uuid); });
        return { uuid: r?.uuid ?? null, parent: r?.parent?.uuid ?? null, models,
          state: r?.userData.heroV2?.state ?? null };
      };
      return { current: inspect(root), old: inspect(old), active: s.active,
        requested: s.requested, mounted: s.mounted, frames: s.frames,
        error: s.error, look: { ...tf.state.heroLook } };
    });
    const capture = async (stage: string) => {
      const before = await read();
      snapshots[stage] = before;
      await page.screenshot({ path: DIR + '/' + label + '-' + stage + '.png', scale: 'css', timeout: 60_000 });
      return before;
    };
    try {
      await page.evaluate(() => {
        const tf = (window as any).__tf;
        document.getElementById('tutSkip')?.click();
        tf.command({ type: 'openPanel', panel: null });
        tf.state.hotbar[tf.state.hotbarIndex] = null;
        document.body.classList.add('tf-cutscene');
        setInterval(() => {
          tf.state.quests.scenes.length = 0;
          tf.state.timeOfDay = .5; tf.state.weather = 'clear';
          const r = tf.scene.getObjectByName('char-hero-adult');
          if (r) {
            const at = r.localToWorld(r.position.clone().set(0, 1, 0));
            tf.camAt([at.x + 2.5, at.y + .15, at.z + 4.3], at.toArray());
          }
        }, 50);
      });
      await bootSettled(page);
      await expect.poll(async () => !!(await read()).current.uuid, { timeout: 40_000 }).toBe(true);
      if (pending) await page.route('**/assets/hero-v2/' + ASSET + '.glb', async route => {
        requests++;
        try {
          const response = await route.fetch();
          if (!response.ok()) throw Error('real GLB fetch failed');
          await hold;
          await route.fulfill({ response });
          responses++;
        } catch (e) { routeErrors.push(String(e)); }
      });
      await page.evaluate(name => {
        const w = window as any;
        w.__h16RetiredHero = w.__tf.scene.getObjectByName('char-hero-adult');
        const url = new URL(location.href); url.searchParams.set('herov2', name);
        history.replaceState(history.state, '', url);
      }, ASSET);
      if (pending) {
        await expect.poll(() => requests, { timeout: 40_000 }).toBeGreaterThan(0);
        await expect.poll(async () => (await read()).current.state, { timeout: 40_000 }).toBe('loading');
      } else {
        await expect.poll(async () => (await read()).active, { timeout: 60_000 }).toBe(1);
      }
      const before = await capture('before');
      expect(before.current.uuid).toBe(before.old.uuid);
      if (pending) { expect(before.current.models).toEqual([]); expect(responses).toBe(0); }
      else expect(before.current.models).toHaveLength(1);
      // Actual appearance command, not direct reconstruction or a fake rig.
      const color = before.look.topColor === '#c4553a' ? '#9eb6d4' : '#c4553a';
      await page.evaluate(color => {
        const tf = (window as any).__tf;
        tf.command({ type: 'setHeroLook', look: { ...tf.state.heroLook, topColor: color } });
      }, color);
      await expect.poll(async () => {
        const s = await read(); return !!s.current.uuid && s.current.uuid !== before.current.uuid && s.look.topColor === color;
      }, { timeout: 60_000 }).toBe(true);
      if (pending) {
        await expect.poll(async () => (await read()).current.state, { timeout: 40_000 }).toBe('loading');
        releaseResponse();
      }
      // Current model must mount; then wait for actual additional drive frames,
      // not a fixed timer that could miss the late completion.
      await expect.poll(async () => (await read()).current.state, { timeout: 60_000 }).toBe('active');
      const initial = await read();
      await expect.poll(async () => (await read()).frames, { timeout: 40_000 }).toBeGreaterThan(initial.frames + 10);
      const replaced = await capture('replaced');
      expect.soft(replaced.old.parent).toBeNull();
      expect.soft(replaced.old.models, 'retired rig must not retain or mount v2').toEqual([]);
      expect.soft(replaced.current.models).toHaveLength(1);
      expect.soft(replaced.active, 'exactly one active v2 instance').toBe(1);
      expect.soft(replaced.error).toBe('');
      await page.evaluate(() => {
        const url = new URL(location.href); url.searchParams.delete('herov2');
        history.replaceState(history.state, '', url);
      });
      await expect.poll(async () => (await read()).current.state, { timeout: 30_000 }).toBeNull();
      const restored = await capture('released');
      expect.soft(restored.active).toBe(0);
      expect.soft(restored.current.models).toEqual([]);
      expect.soft(restored.old.models).toEqual([]);
      expect.soft(restored.look.topColor).toBe(color);
      expect(errors).toEqual([]);
      expect(routeErrors).toEqual([]);
    } finally {
      releaseResponse();
      writeFileSync(DIR + '/' + label + '-receipt.json', JSON.stringify({ label, snapshots, requests, responses, errors, routeErrors,
        limitations: 'Software GL. Real GLB response held by test route; Three may coalesce pending requests. Detached old root retained only for scene inspection; no GPU-memory or GC proof.' }, null, 2));
      await browser.close();
    }
  });
}
