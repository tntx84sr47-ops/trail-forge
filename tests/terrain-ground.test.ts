import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { createHeightContext } from '../shared/terrain.ts';
import {
  GROUND_FRAG,
  GROUND_NORM,
  GROUND_VERT,
  REED_M,
  campKeepsShadow,
  inWheelTrack,
  planShelves,
  roadRuts,
  bankSeeds,
  groundCaps,
  isSoftwareRenderer,
  pickGroundViews,
  planGroundProps,
  slopeAt,
  terrainGroundOn,
  type GroundQuery,
} from '../client/src/render/terrain-ground-model.ts';

const caps = { boulders: 30, pebbles: 30, reeds: 20, radius: 24, step: 4 };

function base(over: Partial<GroundQuery> = {}): GroundQuery {
  return {
    heightAt: () => 8,
    waterY: 2,
    roadAt: () => null,
    riverAt: () => null,
    ...over,
  };
}

describe('terrain ground policy', () => {
  it('is on for medium and up, and off for low, battery, software and the switch', () => {
    expect(terrainGroundOn({ quality: 'medium', battery: false, software: false, off: false })).toBe(true);
    expect(terrainGroundOn({ quality: 'high', battery: false, software: false, off: false })).toBe(true);
    expect(terrainGroundOn({ quality: 'ultra', battery: false, software: false, off: false })).toBe(true);
    expect(terrainGroundOn({ quality: 'low', battery: false, software: false, off: false })).toBe(false);
    expect(terrainGroundOn({ quality: 'high', battery: true, software: false, off: false })).toBe(false);
    expect(terrainGroundOn({ quality: 'high', battery: false, software: true, off: false })).toBe(false);
    expect(terrainGroundOn({ quality: 'high', battery: false, software: false, off: true })).toBe(false);
  });

  it('treats swiftshader and headless chrome as software unless ?gpu=1', () => {
    expect(isSoftwareRenderer('ANGLE (Google, Vulkan 1.3.0 (SwiftShader Device))', 'HeadlessChrome', false)).toBe(true);
    expect(isSoftwareRenderer('llvmpipe', 'Mozilla', false)).toBe(true);
    expect(isSoftwareRenderer('Apple GPU', 'HeadlessChrome', false)).toBe(true);
    expect(isSoftwareRenderer('ANGLE (Google, Vulkan 1.3.0 (SwiftShader Device))', 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X)', true)).toBe(false);
    expect(isSoftwareRenderer('Apple GPU', 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X)', false)).toBe(false);
  });

  it('gives higher tiers more props, still a short ring', () => {
    const m = groundCaps('medium');
    const h = groundCaps('high');
    const u = groundCaps('ultra');
    expect(m.boulders).toBeLessThan(h.boulders);
    expect(h.boulders).toBeLessThan(u.boulders);
    expect(u.radius).toBeLessThan(90);
  });
});

describe('terrain ground shader', () => {
  it('keeps the detail behind the uniform and avoids GLSL reserved words', () => {
    const banned = /\b(patch|sample|input|output|filter)\b/;
    for (const src of [GROUND_FRAG, GROUND_NORM, GROUND_VERT]) expect(src).not.toMatch(banned);
    expect(GROUND_FRAG.trimStart().startsWith('if (uTfGround > 0.5)')).toBe(true);
    expect(GROUND_FRAG).not.toContain('wp / 27.0');
    expect(GROUND_VERT).toContain('tgSteep');
    expect(GROUND_VERT).toContain('smoothstep(0.16, 0.28');
    expect(GROUND_VERT).not.toContain('texture2D');
    expect(GROUND_FRAG).not.toContain('tfNoise');
    expect(GROUND_NORM).not.toContain('tfNoise');
    expect(GROUND_FRAG).toContain('tgParallax');
    expect(GROUND_FRAG).toContain('tgWheel');
    expect(GROUND_FRAG).toContain('tgFarCliff');
    expect(GROUND_FRAG).toContain('tgCut');
    expect(GROUND_NORM).toContain('28.0');
    expect(REED_M).toBe(40);
  });

  it('keeps camp sun casters and drops the small ones', () => {
    expect(campKeepsShadow('char-hero hero-body')).toBe(true);
    expect(campKeepsShadow('tent-wall-l')).toBe(true);
    expect(campKeepsShadow('trees tree-oak')).toBe(true);
    expect(campKeepsShadow('resource-nodes tree-node')).toBe(false);
    expect(campKeepsShadow('undergrowth grass')).toBe(false);
    expect(campKeepsShadow('signpost')).toBe(false);
    expect(campKeepsShadow('glb-rocks')).toBe(false);
  });

  it('lays wheel samples along a dirt road and skips a bridge', () => {
    const dirt = roadRuts([{ surface: 'packed_earth', pts: [{ x: 0, z: -20 }, { x: 0, z: 20 }] }], 0, 0, 16, 2);
    expect(dirt.length).toBeGreaterThan(4);
    expect(dirt.every((r) => Math.abs(r.x) < 0.01 && Math.abs(r.z) <= 16)).toBe(true);
    expect(Math.abs(Math.hypot(dirt[0]!.px, dirt[0]!.pz) - 1)).toBeLessThan(1e-6);
    const bridge = roadRuts([{ surface: 'bridge', pts: [{ x: 0, z: -8 }, { x: 0, z: 8 }] }], 0, 0, 20, 2);
    expect(bridge.length).toBe(0);
  });
});

describe('terrain ground scatter', () => {
  it('puts boulders on a steep face and not on flat ground, a road or under water', () => {
    const steep = base({
      heightAt: (x) => 8 + Math.max(0, 14 - Math.abs(x - 6) * 1.6),
    });
    const props = planGroundProps(steep, 6, 0, caps, 3);
    expect(props.filter((p) => p.kind === 'boulder').length).toBeGreaterThan(0);
    expect(props.every((p) => p.kind === 'boulder')).toBe(true);

    expect(planGroundProps(base(), 0, 0, caps, 3).length).toBe(0);

    const road = base({
      heightAt: (x) => 8 + Math.abs(x) * 0.9,
      roadAt: () => ({ d: 0.2, half: 2, surface: 'packed_earth' }),
    });
    expect(planGroundProps(road, 0, 0, caps, 3).filter((p) => p.kind === 'boulder').length).toBe(0);

    const wet = base({
      // Steep, but the whole ring stays under the water line, so nothing is placed.
      heightAt: (x) => 2 + Math.min(2.2, Math.abs(x) * 0.9),
      waterY: 5,
    });
    expect(planGroundProps(wet, 0, 0, caps, 3).length).toBe(0);
  });

  it('keeps boulders out of a village', () => {
    const q = base({
      heightAt: (x) => 8 + Math.abs(x) * 0.9,
      villages: [{ x: 0, z: 0, r: 40 }],
    });
    expect(planGroundProps(q, 0, 0, caps, 3).filter((p) => p.kind === 'boulder').length).toBe(0);
  });

  it('puts pebbles and reeds on a river bank, not in the channel', () => {
    const q = base({
      heightAt: () => 5.4,
      waterY: 5,
      riverAt: (x) => {
        const d = Math.abs(x);
        return { d, half: 2, depth: d < 1.5 ? 0.4 : 0 };
      },
      rivers: [{ width: 4, pts: [{ x: 0, z: -30 }, { x: 0, z: 30 }] }],
    });
    const props = planGroundProps(q, 0, 0, caps, 5);
    expect(props.filter((p) => p.kind === 'reed').length).toBeGreaterThan(0);
    expect(props.filter((p) => p.kind === 'pebble').length).toBeGreaterThan(0);
    expect(props.every((p) => Math.abs(p.x) > 1.5)).toBe(true);
    expect(JSON.stringify(planGroundProps(q, 0, 0, caps, 5))).toBe(JSON.stringify(props));
  });

  it('does not stand a reed in deep water or with its feet under the surface', () => {
    const deep = base({
      heightAt: () => 6.4,
      waterY: 5,
      riverAt: () => ({ d: 2.1, half: 2, depth: 0.4, surface: 5.2 }),
      rivers: [{ width: 4, pts: [{ x: 0, z: -12 }, { x: 0, z: 12 }] }],
    });
    expect(planGroundProps(deep, 0, 0, caps, 3).filter((p) => p.kind === 'reed').length).toBe(0);
    const under = base({
      heightAt: () => 5.9,
      waterY: 5,
      riverAt: () => ({ d: 2.1, half: 2, depth: 0, surface: 6.2 }),
      rivers: [{ width: 4, pts: [{ x: 0, z: -12 }, { x: 0, z: 12 }] }],
    });
    expect(planGroundProps(under, 0, 0, caps, 3).filter((p) => p.kind === 'reed').length).toBe(0);
    const bank = base({
      heightAt: () => 6.5,
      waterY: 5,
      riverAt: () => ({ d: 2.1, half: 2, depth: 0, surface: 6.2 }),
      rivers: [{ width: 4, pts: [{ x: 0, z: -12 }, { x: 0, z: 12 }] }],
    });
    expect(planGroundProps(bank, 0, 0, caps, 3).filter((p) => p.kind === 'reed').length).toBeGreaterThan(0);
  });

  it('marks the wheel grooves and not the crown, and shelves only the steep ground', () => {
    const samples = roadRuts([{ surface: 'packed_earth', pts: [{ x: 0, z: -8 }, { x: 0, z: 8 }] }], 0, 0, 6, 2);
    expect(inWheelTrack(samples, 0.52, 0)).toBe(true);
    expect(inWheelTrack(samples, -0.52, 0)).toBe(true);
    expect(inWheelTrack(samples, 0, 0)).toBe(false);
    expect(inWheelTrack(samples, 3, 0)).toBe(false);
    const steep = planShelves({ heightAt: (x) => 8 + x * 0.9, waterY: 0 }, 0, 0, 8);
    expect(steep.length).toBeGreaterThan(0);
    expect(planShelves({ heightAt: () => 4, waterY: 0 }, 0, 0, 8).length).toBe(0);
    expect(planShelves({ heightAt: (x) => 8 + x * 0.9, waterY: 40 }, 0, 0, 8).length).toBe(0);
  });

  it('samples both banks', () => {
    const seeds = bankSeeds([{ width: 4, pts: [{ x: 0, z: 0 }, { x: 0, z: 20 }] }], 0, 10, 30);
    expect(seeds.some((s) => s.x > 1)).toBe(true);
    expect(seeds.some((s) => s.x < -1)).toBe(true);
  });
});

describe('terrain ground cameras', () => {
  it('frames a meadow, a dirt road, a river bank and a steep face on world v2', () => {
    const hc = createHeightContext(42, 'moontrail', 2);
    const w = hc.world2!;
    const q: GroundQuery = {
      heightAt: hc.heightAt,
      waterY: hc.waterLevel,
      camp: hc.camp,
      lake: { x: hc.lake.x, z: hc.lake.z, radius: hc.lakeRadius },
      roads: w.roads.map((r) => ({ half: r.halfWidth, surface: r.surface, pts: r.pts })),
      rivers: w.rivers.map((r) => ({ width: r.width, pts: r.pts })),
      roadAt: (x, z) => {
        const h = w.roadAt(x, z);
        return h ? { d: h.d, half: h.road.halfWidth, surface: h.road.surface } : null;
      },
      riverAt: (x, z) => {
        const h = w.riverAt(x, z);
        return h ? { d: h.d, half: h.river.width / 2, depth: h.depth, surface: h.surface } : null;
      },
    };
    const views = pickGroundViews(q);
    expect(views.map((v) => v.name)).toEqual(['meadow', 'road', 'shore', 'cliff']);
    for (const v of views) {
      expect(v.eye.every(Number.isFinite)).toBe(true);
      expect(v.eye[1]).toBeGreaterThan(q.heightAt(v.eye[0], v.eye[2]) + 0.3);
    }
    const road = views[1]!;
    const nearRoad = w.roadAt(road.at[0], road.at[2]);
    expect(nearRoad).toBeTruthy();
    expect(nearRoad!.d).toBeLessThan(nearRoad!.road.halfWidth + 8);
    const cliff = views[3]!;
    expect(slopeAt(q, cliff.at[0], cliff.at[2], 1.5)).toBeGreaterThan(0.28);
    expect(road.eye[1] - q.heightAt(road.eye[0], road.eye[2])).toBeCloseTo(1.6, 1);
    const shore = views[2]!;
    const nearReeds = planGroundProps(q, shore.eye[0], shore.eye[2], groundCaps('high'), 42).filter(
      (p) => p.kind === 'reed' && Math.hypot(p.x - shore.eye[0], p.z - shore.eye[2]) <= REED_M,
    );
    expect(nearReeds.length).toBeGreaterThan(3);
    const bank = w.riverAt(shore.at[0], shore.at[2]);
    expect(bank && bank.d < bank.river.width).toBe(true);
  });
});

describe('scanned rocks', () => {
  it('ships six CC0 photoscans, a near mesh and a far mesh each', () => {
    const src = JSON.parse(readFileSync('client/public/assets/ground/rocks/sources.json', 'utf8')) as {
      rocks: { id: string; licence: string; tris: number; nearTris: number; source: string }[];
    };
    expect(src.rocks.length).toBeGreaterThanOrEqual(6);
    for (const r of src.rocks) {
      expect(r.licence).toBe('CC0-1.0');
      expect(r.source).toContain('polyhaven.com');
      expect(r.tris).toBeGreaterThan(180);
      expect(r.tris).toBeLessThanOrEqual(500);
      expect(r.nearTris).toBeGreaterThan(1400);
      expect(r.nearTris).toBeLessThanOrEqual(2400);
    }
  });
});
