import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';

describe('stick wiring', () => {
  it('HUD keeps +stickX = screen right; main passes stick through (no camera remap)', () => {
    const main = fs.readFileSync(path.resolve('client/src/main.ts'), 'utf8');
    const hud = fs.readFileSync(path.resolve('client/src/ui/hud.ts'), 'utf8');
    const game = fs.readFileSync(path.resolve('shared/create-game.ts'), 'utf8');
    expect(hud).toMatch(/controls\.stickX = nx \* scale/);
    expect(hud).toMatch(/controls\.stickZ = ny \* scale/);
    expect(main).toMatch(/moveX = hud\.controls\.stickX/);
    expect(main).not.toMatch(/getWorldDirection\(forward\)/);
    expect(game).toMatch(/wishFromInput\(p\.yaw, ix, iz\)/);
  });
});
