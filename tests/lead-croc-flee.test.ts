import { describe, expect, it } from 'vitest';

describe('crocodiles flee into the water, not over land', () => {
  it('a bitten croc dashes into the water, hides low, and walks (never runs) back when the person leaves', async () => {
    const { createGame } = await import('../shared/create-game.ts');
    const { createHeightContext } = await import('../shared/terrain.ts');
    const g = createGame({ seed: 7, worldV: 1 });
    const ctx = createHeightContext(7, 'moontrail', 1);
    const st = g.state;
    const croc = st.animals.find((a: { kind: string }) => a.kind === 'crocodile' || a.kind === 'alligator')!;
    expect(croc).toBeTruthy();
    const lake = st.lake;
    const rOf = () => Math.hypot(croc.x - lake.x, croc.z - lake.z);
    const r0 = rOf();
    const p = st.player;
    const outward = Math.atan2(croc.z - lake.z, croc.x - lake.x);
    p.position.x = croc.x + Math.cos(outward) * 1.2; // beside the croc: it bites, then flees
    p.position.z = croc.z + Math.sin(outward) * 1.2;
    let sawRun = false;
    let swimTicks = 0;
    let rMin = r0;
    for (let i = 0; i < 500; i++) {
      g.tick(0.1);
      if (croc.anim === 'run') sawRun = true;
      if (croc.anim === 'swim') {
        swimTicks++;
        expect(croc.y, 'low in the water: below the surface').toBeLessThan(ctx.waterLevel);
      }
      rMin = Math.min(rMin, rOf());
    }
    expect(sawRun, 'it dashed over the bank').toBe(true);
    expect(rMin, 'it went toward the water').toBeLessThan(r0 - 30);
    expect(swimTicks, 'and stayed in it for a while (>= 10 s)').toBeGreaterThan(100);
    // the person leaves: it comes home on foot, slowly
    p.position.x = lake.x + 500;
    p.position.z = lake.z + 500;
    let ranAfter = false;
    for (let i = 0; i < 4000; i++) {
      g.tick(0.1);
      if (croc.anim === 'run') ranAfter = true;
    }
    expect(ranAfter, 'no sprinting over land on the way home').toBe(false);
    expect(croc.fear).toBe(0);
    expect(rOf()).toBeGreaterThan(85);
  });
});
