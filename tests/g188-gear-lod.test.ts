import { describe, it, expect } from 'vitest';
import { HERO_GEAR_FULL_DIST } from '../client/src/world/build-lod.ts';
import { applyGearLodRoot, gearLodLevel, HERO_GEAR_MID_DIST } from '../client/src/actors/gear-lod.ts';
import { makeGearSockets, attachCompanionGear } from '../client/src/actors/companion-gear.ts';
import { createHeroStylized } from '../client/src/actors/character.ts';

describe('G188 worn gear LOD', () => {
  it('bands: full ≤25, mid ≤60, far beyond', () => {
    expect(HERO_GEAR_FULL_DIST).toBe(25);
    expect(HERO_GEAR_MID_DIST).toBeCloseTo(60);
    expect(gearLodLevel(0)).toBe(0);
    expect(gearLodLevel(25)).toBe(0);
    expect(gearLodLevel(26)).toBe(1);
    expect(gearLodLevel(60)).toBe(1);
    expect(gearLodLevel(61)).toBe(2);
  });

  it('hides fine then mid sockets by level', () => {
    const socks = makeGearSockets();
    const host = createHeroStylized().root.clone(false);
    host.clear();
    attachCompanionGear(socks, {
      head: host,
      torso: host,
      elbowL: host,
      elbowR: host,
      footL: host,
      footR: host,
    });

    applyGearLodRoot(host, 0);
    expect(socks.gloveL.visible).toBe(true);
    expect(socks.hat.visible).toBe(true);

    applyGearLodRoot(host, 1);
    expect(socks.gloveL.visible).toBe(false);
    expect(socks.bag.visible).toBe(false);
    expect(socks.hat.visible).toBe(true);
    expect(socks.vest.visible).toBe(true);

    applyGearLodRoot(host, 2);
    expect(socks.hat.visible).toBe(false);
    expect(socks.bootL.visible).toBe(false);
    expect(socks.vest.visible).toBe(true);
    expect(socks.pants.visible).toBe(true);
  });
});
