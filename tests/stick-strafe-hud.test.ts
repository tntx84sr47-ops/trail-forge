import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

describe('left stick strafe mapping', () => {
  it('HUD keeps +stickX = screen right; main remaps via camera basis', () => {
    const hud = readFileSync(resolve('client/src/ui/hud.ts'), 'utf8');
    expect(hud).toMatch(/controls\.stickX = x \/ max/);
    const main = readFileSync(resolve('client/src/main.ts'), 'utf8');
    expect(main).toMatch(/getWorldDirection\(forward\)/);
    expect(main).toMatch(/crossVectors\(new THREE\.Vector3\(0, 1, 0\), forward\)/);
    const game = readFileSync(resolve('shared/create-game.ts'), 'utf8');
    expect(game).toMatch(/wishX = ix \* cos \+ iz \* sin/);
  });
});
