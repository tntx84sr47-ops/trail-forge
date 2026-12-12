import { test, expect } from '@playwright/test';
import { mkdirSync, writeFileSync } from 'node:fs';
import { bootSettled, launch } from './helpers/touch';

/* eslint-disable @typescript-eslint/no-explicit-any */
const ASSETS = [
  { name: 'hero-contract-dummy', head: 'H_head', replacement: 'X_head' },
  { name: 'hero-g1-adult-male', head: 'head', replacement: 'xead' },
] as const;
const DIR = 'test-results/hero-v2-h16-rollback';

// Real exported GLB, with only the mandatory head node name changed.
// Preserve the binary chunk, offsets, file length, skin and vertex data.
function withoutHeadName(source: Buffer, head: string, replacement: string): Buffer {
  if (Buffer.byteLength(head) !== Buffer.byteLength(replacement)) throw Error('mutation must preserve length');
  const b = Buffer.from(source);
  if (b.length < 20 || b.readUInt32LE(0) !== 0x46546c67 || b.readUInt32LE(4) !== 2 ||
      b.readUInt32LE(8) !== b.length || b.readUInt32LE(16) !== 0x4e4f534a) throw Error('invalid GLB header');
  const n = b.readUInt32LE(12);
  if (20 + n > b.length) throw Error('invalid JSON chunk');
  const json = b.subarray(20, 20 + n).toString('utf8');
  const before = JSON.parse(json);
  if (before.nodes.filter((x: any) => x.name === head).length !== 1) throw Error('expected one mandatory head node');
  const token = Buffer.from(JSON.stringify(head));
  const i = b.indexOf(token, 20);
  if (i < 20 || i + token.length > 20 + n || json.split(JSON.stringify(head)).length !== 2) throw Error('ambiguous head token');
  Buffer.from(JSON.stringify(replacement)).copy(b, i);
  const after = JSON.parse(b.subarray(20, 20 + n).toString('utf8'));
  if (after.nodes.some((x: any) => x.name === head) ||
      after.nodes.filter((x: any) => x.name === replacement).length !== 1) throw Error('invalid mutation');
  return b;
}

for (const asset of ASSETS) for (const bad of [false, true]) {
  test('hero v2 ' + asset.name + ': ' + (bad ? 'invalid contract never leaves a second visible model' : 'flag removal restores legacy appearance'), async () => {
    test.setTimeout(300_000);
    const dir = DIR + '/' + asset.name;
    mkdirSync(dir, { recursive: true });
    const label = bad ? 'missing-bone' : 'valid-release';
    // heroart=0 deliberately holds the procedural art pilot off across the
    // transition; this isolates the legacy body and the new v2 adapter.
    const { browser, page } = await launch({ width: 956, height: 440 }, '?jac=0&heroart=0');
    const errors: string[] = [];
    const snapshots: Record<string, unknown> = {};
    let mutations = 0;
    page.on('pageerror', e => errors.push(e.message));
    const read = () => page.evaluate(() => {
      const tf = (window as any).__tf, s = (window as any).__tfHeroV2;
      const root = tf.scene.getObjectByName('char-hero-adult');
      const visible = (o: any) => {
        for (let n = o; n; n = n.parent) if (!n.visible) return false;
        return true;
      };
      const models: { uuid: string; visibleMeshes: number }[] = [];
      const legacy: { uuid: string; name: string; visible: boolean }[] = [];
      const offsets: { uuid: string; xyz: number[] }[] = [];
      if (root) {
        root.traverse((o: any) => {
          if (o.name === 'hero-v2') {
            let visibleMeshes = 0;
            o.traverse((m: any) => { if (m.isMesh && visible(m)) visibleMeshes++; });
            models.push({ uuid: o.uuid, visibleMeshes });
          }
        });
        const parents = new Set<any>();
        for (const name of ['gear-vest', 'gear-hat', 'gear-glove-l', 'gear-glove-r', 'gear-boot-l', 'gear-boot-r']) {
          let p = root.getObjectByName(name)?.parent;
          const depth = name.startsWith('gear-boot') ? 3 : name.startsWith('gear-glove') ? 2 : 1;
          for (let i = 0; p && i < depth; i++, p = p.parent) parents.add(p);
        }
        // Torso Y is animated (breathing etc.); compare only its X/Z, and
        // static limb offsets. Do not require identical live pose or world position.
        const torso = root.getObjectByName('gear-vest')?.parent;
        for (const p of parents) if (p.name !== 'hero-body') {
          offsets.push({ uuid: p.uuid, xyz: p === torso ? [p.position.x, p.position.z] : p.position.toArray() });
        }
        for (const name of ['offhand', 'gear-glove-l', 'hero-held-tool', 'gear-glove-r']) {
          const o = root.getObjectByName(name);
          if (o) offsets.push({ uuid: o.uuid, xyz: o.position.toArray() });
        }
        for (const p of parents) for (const o of p.children) {
          if (o.isMesh && !o.name.startsWith('art-')) legacy.push({ uuid: o.uuid, name: o.name, visible: visible(o) });
        }
      }
      legacy.sort((a, b) => a.uuid.localeCompare(b.uuid));
      offsets.sort((a, b) => a.uuid.localeCompare(b.uuid));
      return { root: root?.uuid ?? null, models, legacy, offsets, active: s.active, mounted: s.mounted,
        requested: s.requested, error: s.error, look: { ...tf.state.heroLook }, rigId: tf.rigInfo().heroId };
    });
    const flag = (on: boolean) => page.evaluate(({ on, name }) => {
      const u = new URL(location.href);
      if (on) u.searchParams.set('herov2', name); else u.searchParams.delete('herov2');
      history.replaceState(history.state, '', u);
    }, { on, name: asset.name });
    const capture = async (name: string) => {
      const s = await read();
      snapshots[name] = s;
      await page.screenshot({ path: dir + '/' + label + '-' + name + '.png', scale: 'css', timeout: 60_000 });
      return s;
    };
    try {
      await page.evaluate(() => {
        const tf = (window as any).__tf;
        document.getElementById('tutSkip')?.click();
        tf.command({ type: 'openPanel', panel: null });
        tf.state.hotbar[tf.state.hotbarIndex] = null;
        const p = tf.state.player.position;
        p.x = 40; p.z = 40; p.y = tf.heightAt(40, 40) + 1;
        document.body.classList.add('tf-cutscene');
        setInterval(() => {
          const p = tf.state.player.position;
          tf.state.quests.scenes.length = 0; tf.state.timeOfDay = .5; tf.state.weather = 'clear';
          const root = tf.scene.getObjectByName('char-hero-adult');
          if (root) {
            const at = root.localToWorld(root.position.clone().set(0, 1, 0));
            tf.camAt([at.x + 2.5, at.y + .15, at.z + 4.3], at.toArray());
          }
        }, 50);
      });
      await bootSettled(page);
      await expect.poll(async () => (await read()).legacy.filter(x => x.visible).length, { timeout: 45_000 }).toBeGreaterThan(5);
      const baseline = await capture('baseline');
      expect(baseline.root).not.toBeNull();
      expect(baseline.active).toBe(0);
      expect(baseline.models).toEqual([]);
      if (bad) {
        await page.route('**/assets/hero-v2/' + asset.name + '.glb', async route => {
          const res = await route.fetch();
          if (!res.ok()) throw Error('could not fetch real GLB');
          const body = withoutHeadName(await res.body(), asset.head, asset.replacement);
          mutations++;
          await route.fulfill({ response: res, body });
        });
      }
      await flag(true);
      if (bad) {
        await expect.poll(async () => (await read()).error, { timeout: 60_000 }).toContain('bone ' + asset.head);
        const rejected = await capture('rejected');
        expect(mutations).toBe(1);
        expect(rejected.active).toBe(0);
        expect(rejected.mounted).toBe(0);
        // Check scene objects, not just active=0. Capture before assertions
        // so a failed gate preserves the original evidence.
        expect.soft(rejected.models, 'rejected GLB must not remain attached').toEqual([]);
        expect.soft(rejected.legacy, 'legacy visibility must be unchanged').toEqual(baseline.legacy);
        expect.soft(rejected.offsets, 'rejected model must not alter static legacy offsets').toEqual(baseline.offsets);
      } else {
        await expect.poll(async () => (await read()).active, { timeout: 60_000 }).toBe(1);
        const mounted = await capture('mounted');
        expect(mounted.models).toHaveLength(1);
        expect(mounted.models[0].visibleMeshes).toBeGreaterThan(0);
        expect(mounted.legacy.filter(x => x.visible).length).toBeLessThan(baseline.legacy.filter(x => x.visible).length);
      }
      await flag(false);
      await expect.poll(async () => (await read()).active, { timeout: 30_000 }).toBe(0);
      // Wait for actual frame cleanup, including the rejected object if any.
      await page.waitForTimeout(500);
      const restored = await capture('restored');
      expect.soft(restored.models, 'release must remove all v2 scene nodes').toEqual([]);
      expect.soft(restored.root).toBe(baseline.root);
      expect.soft(restored.legacy).toEqual(baseline.legacy);
      expect.soft(restored.offsets, 'release restores static legacy joint/socket offsets').toEqual(baseline.offsets);
      expect.soft(restored.look).toEqual(baseline.look);
      expect(errors).toEqual([]);
    } finally {
      writeFileSync(dir + '/' + label + '-receipt.json', JSON.stringify({ asset: asset.name, label, snapshots, mutations, errors,
        limitations: 'Software GL, test-only URL transitions and intercepted valid GLB name mutation; no pixel equality, GPU lifetime or device claim.' }, null, 2));
      await browser.close();
    }
  });
}
