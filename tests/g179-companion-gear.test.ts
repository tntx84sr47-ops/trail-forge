import { describe, it, expect } from 'vitest';
import { createAdamCompanion, createHeroStylized } from '../client/src/actors/character.ts';
import { makeGearSockets, attachCompanionGear } from '../client/src/actors/companion-gear.ts';

describe('G179 Jac/Adam gear sockets', () => {
  it('stylized Jac and Adam expose wearGear', () => {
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

  it('attachCompanionGear scales Adam sockets', () => {
    const socks = makeGearSockets();
    const head = createHeroStylized().root.clone(false);
    head.clear();
    const torso = createAdamCompanion().root.clone(false);
    torso.clear();
    attachCompanionGear(socks, { head, torso }, 0.82);
    expect(socks.hat.scale.x).toBeCloseTo(0.82);
    expect(socks.bag.parent).toBe(torso);
  });
});
