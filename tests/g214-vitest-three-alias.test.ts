/**
 * G214: root vitest resolves `three` via client/node_modules when installed.
 */
import { describe, it, expect } from 'vitest';
import { existsSync } from 'node:fs';
import path from 'node:path';

const clientThree = path.resolve('client/node_modules/three/package.json');

describe('G214 vitest three alias', () => {
  it('resolves three when client/node_modules is present', async () => {
    if (!existsSync(clientThree)) {
      // Root CI without client install — alias points at a missing folder; mesh suites stay skipped
      expect(existsSync(clientThree)).toBe(false);
      return;
    }
    const three = await import('three');
    expect(three.Vector3).toBeTypeOf('function');
    expect(new three.Vector3(1, 2, 3).length()).toBeCloseTo(Math.hypot(1, 2, 3));
  });
});
