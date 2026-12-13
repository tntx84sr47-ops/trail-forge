/* LIVEOPS ROOT-THREE-GUARD: a root test may not statically reach `three` (CI installs root deps only; main red #1472). */
import { describe, it, expect } from 'vitest';
import { mkdtempSync, mkdirSync, writeFileSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { scan } from '../scripts/check-root-three.mjs';

function fixture(files: Record<string, string>): string {
  const root = mkdtempSync(join(tmpdir(), 'root-three-'));
  for (const [p, src] of Object.entries(files)) {
    mkdirSync(join(root, p, '..'), { recursive: true });
    writeFileSync(join(root, p), src);
  }
  return root;
}

describe('LIVEOPS root-three guard', () => {
  it('no root test in the repo reaches three statically', () => {
    expect(scan()).toEqual([]);
  });

  it('finds the chain through a client module (the #1472 case) and through export-from', () => {
    const root = fixture({
      'client/src/fauna.ts': "import * as THREE from 'three';\nexport const RIDER_LIFT = 1.9;\n",
      'client/src/re.ts': "export { RIDER_LIFT } from './fauna.ts';\n",
      'tests/a.test.ts': "import { RIDER_LIFT } from '../client/src/fauna.ts';\n",
      'tests/b.test.ts': "import { RIDER_LIFT } from '../client/src/re';\n",
      'tests/sub/c.test.ts': "import { Vector3 } from 'three/src/math/Vector3.js';\n",
    });
    const bad = scan(root).map((c) => c.join(' > ')).sort();
    expect(bad).toEqual([
      'tests/a.test.ts > client/src/fauna.ts > three',
      'tests/b.test.ts > client/src/re.ts > client/src/fauna.ts > three',
      'tests/sub/c.test.ts > three/src/math/Vector3.js',
    ]);
  });

  it('type-only imports, dynamic imports and source reads are fine', () => {
    const root = fixture({
      'client/src/fauna.ts': "import * as THREE from 'three';\nexport type Rig = { y: number };\n",
      'tests/a.test.ts': "import type { Rig } from '../client/src/fauna.ts';\n",
      'tests/b.test.ts': "import { type Rig } from '../client/src/fauna.ts';\n",
      'tests/c.test.ts': "it('x', async () => { await import('../client/src/fauna.ts'); });\n",
      'tests/d.test.ts': "import { readFileSync } from 'node:fs';\nreadFileSync('client/src/fauna.ts', 'utf8');\n",
    });
    expect(scan(root)).toEqual([]);
  });

  it('runs in check:fast', () => {
    expect(readFileSync('scripts/check-fast.mjs', 'utf8')).toMatch(/check-root-three\.mjs.*==== LIVEOPS ====/);
  });
});
