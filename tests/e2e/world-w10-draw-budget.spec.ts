/**
 * WORLD W10 — draw-call budget by scene (QUEUE-WORLD-3, LEAD 2026-12-07).
 * Measures camp / village / road / lake / evening / night at 956x440 touch (lite tier, data/perf-budget.json) on Low
 * and High, v1 and v2, with a per-category breakdown (which part of the scene costs the calls). Writes
 * docs/world/perf-budget-scenes.json; docs/world/PERF-BUDGET.md is the table made from it.
 * The count is one plain renderer.render(scene) (window.__tf.sceneInfo: main pass + shadow pass), the same number the
 * draw governor and g-graphics read. SwiftShader is not a phone: draw calls and triangles are exact, fps is not judged.
 */
import { test, expect, type Page } from '@playwright/test';
import fs from 'node:fs';
import path from 'node:path';
import { launch } from './helpers/touch';

type Q = 'low' | 'high';
type Row = { world: 1 | 2; q: Q; scene: string; draws: number; tris: number; shadow: number; parts: Record<string, number> };

const BUDGET = JSON.parse(fs.readFileSync(path.resolve('data/perf-budget.json'), 'utf8')).lite as { drawCalls: number; triangles: number };

/** Close the prologue dialog the way a player does (its "Skip all" button), so shots show the world. */
async function skipStory(page: Page) {
  await page.evaluate(() => {
    const b = [...document.querySelectorAll('button')].find((x) => /skip all|пропустить всё/i.test(x.textContent ?? '') && (x as HTMLElement).offsetParent);
    (b as HTMLButtonElement | undefined)?.click();
  });
}
const SCENES = ['camp', 'village', 'road', 'lake', 'evening', 'night'] as const;

async function place(page: Page, scene: (typeof SCENES)[number]) {
  await page.evaluate((scene) => {
    const tf = (window as unknown as { __tf: any }).__tf;
    const s = tf.state;
    s.weather = 'clear';
    s.timeOfDay = scene === 'evening' ? 0.72 : scene === 'night' ? 0.97 : 0.42;
    const stand = (x: number, z: number, yaw: number) => {
      s.player.position.x = x;
      s.player.position.z = z;
      s.player.position.y = tf.heightAt ? tf.heightAt(x, z) + 1 : s.player.position.y;
      s.player.yaw = yaw;
      s.player.pitch = -0.05;
      tf.command({ type: 'look', yaw, pitch: -0.05 }); // the camera follows the look command, not the raw yaw
    };
    if (scene === 'camp') {
      tf.goCamp();
      tf.lookTrees();
      tf.command({ type: 'look', yaw: 0.35, pitch: -0.02 });
    } else if (scene === 'village') {
      tf.goVillage();
      tf.command({ type: 'look', yaw: 0.2, pitch: -0.04 });
    } else if (scene === 'road') {
      // halfway from camp to the nearest village, looking on toward the village
      const c = s.camp;
      const v = [...s.villages].sort((a: any, b: any) => Math.hypot(a.center.x - c.x, a.center.z - c.z) - Math.hypot(b.center.x - c.x, b.center.z - c.z))[0];
      const x = (c.x + v.center.x) / 2;
      const z = (c.z + v.center.z) / 2;
      stand(x, z, Math.atan2(v.center.x - x, v.center.z - z));
    } else if (scene === 'lake') {
      stand(s.lake.x - 22, s.lake.z - 14, Math.atan2(22, 14));
    } else {
      // R5 view: camp, looking back over the fire
      tf.goCamp();
      tf.command({ type: 'look', yaw: 3.1, pitch: -0.04 });
    }
  }, scene);
}

/** One plain render with every renderable counted by category (main pass and shadow pass). */
async function measure(page: Page) {
  return page.evaluate(() => {
    const tf = (window as unknown as { __tf: any }).__tf;
    // the rig a part belongs to: the top-most ancestor below a plain container group
    const root = (o: any): any => {
      for (let c = o; c && c.parent; c = c.parent) if (c.userData?.poser || c.userData?.motionParts) return c;
      return null;
    };
    const cat = (o: any): string => {
      const names: string[] = [];
      for (let c = o; c && c.parent; c = c.parent) if (c.name) names.push(c.name);
      const all = names.join(' ');
      if (/char-|hero-body/.test(all)) return 'heroes';
      if (/^trav:|^rs:/.test(names[names.length - 1] ?? '')) return names[names.length - 1]!.startsWith('trav:') ? 'travellers' : 'roadside';
      if (/npc-far/.test(all)) return 'villagers-far';
      if (/npc-/.test(all)) return 'villager props';
      if (root(o)?.userData?.poser) return 'villagers';
      if (root(o)?.userData?.motionParts) return 'animals';
      if (/build-lod|^build/.test(all)) return 'buildings';
      if (/rail:|\brails\b/.test(all)) return 'rails';
      if (/^rig-batch/.test(all)) return 'rigs (batched)';
      if (/resource-nodes/.test(all) || /^(tree|stone|fiber|scrap)$/.test(o.parent?.userData?.kind ?? '')) return 'resource nodes';
      if (/camp-tent/.test(all)) return 'tent';
      if (/signpost/.test(all)) return 'signposts';
      if (/camp-/.test(all)) return 'camp-props';
      if (/trees|tree-/.test(all)) return 'trees';
      if (/undergrowth|reeds|grass/.test(all)) return 'cover';
      if (/terrain/.test(all)) return 'terrain';
      if (/lake|water|river/.test(all)) return 'water';
      if (/sky/.test(all)) return 'sky';
      if (/b1-|mob|fauna|animal/.test(all)) return 'creatures';
      return names[names.length - 1] ?? o.type;
    };
    const parts: Record<string, number> = {};
    let shadow = 0;
    const saved: [any, any, any][] = [];
    const own = (o: any, k: string) => (Object.prototype.hasOwnProperty.call(o, k) ? o[k] : undefined);
    tf.scene.traverse((o: any) => {
      if (!(o.isMesh || o.isPoints || o.isLine || o.isSprite)) return;
      saved.push([o, own(o, 'onBeforeRender'), own(o, 'onBeforeShadow')]); // restore own hooks only (rig-batch reads them)
      const k = cat(o);
      const br = o.onBeforeRender;
      const bs = o.onBeforeShadow;
      o.onBeforeRender = function (...a: unknown[]) {
        parts[k] = (parts[k] ?? 0) + 1;
        return br.apply(this, a);
      };
      o.onBeforeShadow = function (...a: unknown[]) {
        shadow++;
        return bs?.apply(this, a);
      };
    });
    const info = tf.sceneInfo();
    for (const [o, a, b] of saved) {
      if (a) o.onBeforeRender = a;
      else delete o.onBeforeRender;
      if (b) o.onBeforeShadow = b;
      else delete o.onBeforeShadow;
    }
    return { draws: info.drawCalls as number, tris: info.triangles as number, shadow, parts };
  });
}

const OUT = path.resolve(process.env.W10_OUT ?? 'docs/world/perf-budget-scenes.json');
const ENFORCE = process.env.W10_ENFORCE !== '0';

for (const world of [1, 2] as const) {
  for (const q of ['low', 'high'] as const) {
    test(`W10 draw budget v${world} ${q}: every scene within the lite phone budget`, async () => {
      test.setTimeout(300_000);
      const { browser, page } = await launch({ width: 956, height: 440 }, `?gpu=1&world=${world}`);
      await page.evaluate((q) => (window as unknown as { __tf: any }).__tf.command({ type: 'setQuality', q }), q);
      const rows: Row[] = [];
      for (const scene of SCENES) {
        await place(page, scene);
        await skipStory(page);
        await page.waitForTimeout(3500); // a few frames at SwiftShader speed: culling, LOD, rig picks settle
        let m = await measure(page);
        // the in-game governor gets the same few seconds it gets on a phone
        for (let i = 0; i < 4 && m.draws > BUDGET.drawCalls; i++) {
          await page.waitForTimeout(1500);
          m = await measure(page);
        }
        rows.push({ world, q, scene, ...m });
        console.log('W10', `v${world}`, q, scene, m.draws, m.tris, JSON.stringify(m.parts));
        if (scene === 'village' || scene === 'evening') await page.screenshot({ path: path.resolve(`docs/shots/world-w10-v${world}-${q}-${scene}-956x440.png`) });
      }
      await browser.close();
      const prev: Row[] = fs.existsSync(OUT) ? JSON.parse(fs.readFileSync(OUT, 'utf8')).rows ?? [] : [];
      const merged = [...prev.filter((r) => !(r.world === world && r.q === q)), ...rows].sort((a, b) => a.world - b.world || a.q.localeCompare(b.q) || SCENES.indexOf(a.scene as never) - SCENES.indexOf(b.scene as never));
      fs.mkdirSync(path.dirname(OUT), { recursive: true });
      fs.writeFileSync(OUT, JSON.stringify({ viewport: '956x440 touch (lite)', budget: BUDGET, renderer: 'SwiftShader ?gpu=1', rows: merged }, null, 1) + '\n');
      if (ENFORCE) for (const r of rows) expect(r.draws, `v${world} ${q} ${r.scene} draws`).toBeLessThanOrEqual(BUDGET.drawCalls);
    });
  }
}
