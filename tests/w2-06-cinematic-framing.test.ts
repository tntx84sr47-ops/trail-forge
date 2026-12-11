import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolveSceneAnchor } from '../client/src/g6/cutscene-anchor.ts';
import { interpolate, validate, type SceneData } from '../client/src/g6/cutscene.ts';
import { createGame } from '../shared/create-game.ts';
import { questSites, questSitesV2 } from '../shared/quest-sites.ts';
import { world2Spaces } from '../shared/world/spaces.ts';

const pairs = [
  ['pro_arrive', 'pro_arrive'],
  ['pro_mist', 'pro_mist'],
  ['lake_lantern_framed', 'ch3_lantern_lit'],
  ['crossroads_lantern_framed', 'pro_lantern_lit'],
  ['ch1_marta_meet', 'ch1_marta_meet'],
  ['ch1_night', 'ch1_night'],
  ['ch2_lantern_bottom', 'ch2_lantern_bottom'],
] as const;
const story = JSON.parse(readFileSync('data/story/act1-dialog.json', 'utf8')) as {
  speakers: Record<string, { ru: string; en: string }>;
  scenes: { id: string; lines: { who: string; ru: string; en: string }[] }[];
};
const scenes = pairs.map(([id, sid]) => ({
  scene: JSON.parse(readFileSync('client/public/assets/g6/cutscenes/' + id + '.json', 'utf8')) as SceneData,
  source: story.scenes.find(s => s.id === sid)!,
}));

describe('L2 review: authored camera paths, canonical dialogue and local anchoring', () => {
  it('keeps the exact bilingual story lines, timings, keys and reduced-motion poses', () => {
    for (const { scene, source } of scenes) {
      expect(validate(scene)).toBe(true);
      expect(scene.camera.at(-1)!.t).toBe(scene.duration);
      expect(scene.lines.map(l => [l.speaker, l.ru, l.en])).toEqual(
        source.lines.map(l => [story.speakers[l.who]!.ru, l.ru, l.en]),
      );
      scene.lines.forEach((l, i) => {
        if (i) expect(l.at).toBeGreaterThanOrEqual(scene.lines[i - 1]!.end);
      });
      for (const k of scene.camera) {
        expect(interpolate(scene.camera, k.t, true)).toEqual({ position: k.position, target: k.target });
      }
    }
  });
  for (const seed of [42, 43, 44, 2026]) for (const worldV of [1, 2] as const) {
    it('stays above real ground and keeps the subject in sight: ' + seed + '/v' + worldV, () => {
      const game = createGame({ seed, worldV, mapId: 'moontrail' });
      const site = (worldV === 2 ? questSitesV2(seed, 'moontrail') : questSites(1)).find(s => s.signal === 'lantern:lake')!;
      const shrine = worldV === 2 ? world2Spaces(seed, 'moontrail').dungeons.find(d => d.id === 'flooded_shrine') : undefined;
      if (worldV === 2) expect(shrine).toBeDefined();
      const forward = shrine ? { x: shrine.fx, z: shrine.fz } : undefined;
      for (const { scene } of scenes) {
        const lake = scene.id === 'lake_lantern_framed';
        const ss = game.state.story.sites;
        const player = lake ? site : scene.id === 'crossroads_lantern_framed' ? ss.lantern
          : scene.id.startsWith('ch1_') ? ss.marta : scene.id === 'ch2_lantern_bottom' ? ss.shore
          : game.state.player.position;
        const input = {
          camp: game.state.camp, player, storySites: ss,
          mapId: 'moontrail', worldV, lakeSite: site,
          lakeForward: forward, heightAt: game.heightAt,
        };
        const frame = resolveSceneAnchor(scene.id, input);
        expect(frame).not.toBeNull();
        expect(resolveSceneAnchor(scene.id, { ...input, player: { x: 10000, z: 10000 } })).toBeNull();
        for (let i = 0; i <= scene.duration * 10; i++) {
          const k = interpolate(scene.camera, i / 10);
          const p = frame!.toWorld(k.position), t = frame!.toWorld(k.target);
          expect(p.every(Number.isFinite) && t.every(Number.isFinite)).toBe(true);
          expect(p[1] - game.heightAt(p[0], p[2])).toBeGreaterThanOrEqual(0.79);
          expect(Math.hypot(p[0] - t[0], p[1] - t[1], p[2] - t[2])).toBeGreaterThan(2.4);
          // Terrain only, not vegetation, characters, ceilings, or camera occlusion.
          for (let j = 1; j < 8; j++) {
            const f = j / 8;
            const x = p[0] + (t[0] - p[0]) * f, z = p[2] + (t[2] - p[2]) * f;
            const y = p[1] + (t[1] - p[1]) * f;
            expect(y - game.heightAt(x, z)).toBeGreaterThanOrEqual(0.049);
          }
          if (lake && shrine) {
            expect(Math.abs((p[0] - site.x) * shrine.fz - (p[2] - site.z) * shrine.fx)).toBeLessThan(3);
          }
        }
      }
    }, 60000);
  }
  it('refuses unsupported, distant, invalid and un-oriented V2 lake anchors', () => {
    const input = {
      camp: { x: 0, z: 0 }, player: { x: 0, z: 0 }, lakeSite: { x: 0, z: 0 },
      mapId: 'moontrail', worldV: 2 as const, heightAt: () => 1,
    };
    expect(resolveSceneAnchor('lake_lantern_framed', input)).toBeNull();
    expect(resolveSceneAnchor('lake_lantern_framed', { ...input, lakeForward: { x: 0, z: 0 } })).toBeNull();
    expect(resolveSceneAnchor('lake_lantern_framed', { ...input, mapId: 'florida', lakeForward: { x: 1, z: 0 } })).toBeNull();
    expect(resolveSceneAnchor('pro_arrive', { ...input, heightAt: () => NaN })).toBeNull();
    expect(resolveSceneAnchor('not-a-scene', input)).toBeNull();
    expect(resolveSceneAnchor('ch1_marta_meet', input)).toBeNull();
    expect(resolveSceneAnchor('ch2_lantern_bottom', { ...input, storySites: { shore: input.camp } })).toBeNull();
    const a = resolveSceneAnchor('lake_lantern_framed', { ...input, lakeForward: { x: 1, z: 0 } });
    expect(a?.toWorld([2, 3, 4])).toEqual([4, 4, -2]);
  });
});
