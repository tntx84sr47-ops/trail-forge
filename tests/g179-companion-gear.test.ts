import { describe, it, expect } from 'vitest';

/** G212: skip mesh attach tests when root CI has no client three. */
async function hasThree(): Promise<boolean> {
  try {
    await import('three');
    return true;
  } catch {
    return false;
  }
}

describe('G179 Jac/Adam gear sockets', async () => {
  const three = await hasThree();

  it.skipIf(!three)('stylized Jac and Adam expose wearGear', async () => {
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

  it.skipIf(!three)('attachCompanionGear scales Adam sockets', async () => {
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

  it('records that mesh gear tests need client three (G212)', async () => {
    // Always runs in root CI — documents the skip contract above
    expect(typeof three).toBe('boolean');
  });
});
