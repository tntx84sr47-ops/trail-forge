import { describe, it, expect } from 'vitest';
import { existsSync } from 'node:fs';
import path from 'node:path';

/** G212/G214: mesh suites need client three (root CI may not install it). */
const threeOk = existsSync(path.resolve('client/node_modules/three/package.json'));

describe('G179 Jac/Adam gear sockets', () => {
  it.skipIf(!threeOk)('stylized Jac and Adam expose wearGear', async () => {
    const { createAdamCompanion, createHeroStylized } = await import('../client/src/actors/character.ts');
    const jac = createHeroStylized();
    const adam = createAdamCompanion();
    expect(typeof jac.wearGear).toBe('function');
    expect(typeof adam.wearGear).toBe('function');
    jac.wearGear!({ head: 'cloth_hat', bag: 'ranger_bag' }, { head: 1 });
    adam.wearGear!({ head: 'cloth_hat' }, {});
    const jacHat = jac.root.getObjectByName('gear-hat');
    const adamHat = adam.root.getObjectByName('gear-hat');
    expect(jacHat).toBeTruthy();
    expect(adamHat).toBeTruthy();
    expect(jacHat!.children.length).toBeGreaterThan(0);
    expect(adamHat!.children.length).toBeGreaterThan(0);
  });

  it.skipIf(!threeOk)('attachCompanionGear scales Adam sockets', async () => {
    const { createAdamCompanion, createHeroStylized } = await import('../client/src/actors/character.ts');
    const { makeGearSockets, attachCompanionGear } = await import('../client/src/actors/companion-gear.ts');
    const socks = makeGearSockets();
    const head = createHeroStylized().root.clone(false);
    head.clear();
    const torso = createAdamCompanion().root.clone(false);
    torso.clear();
    attachCompanionGear(socks, { head, torso }, 0.82);
    expect(socks.hat.scale.x).toBeCloseTo(0.82);
    expect(socks.bag.parent).toBe(torso);
  });

  it('documents client-three gate for mesh attach', () => {
    expect(typeof threeOk).toBe('boolean');
  });
});
