/**
 * GX1: ChatGPT qa-tester panel lands with Lead ?qa=1 hook.
 */
import { describe, it, expect } from 'vitest';
import { readFileSync, existsSync } from 'node:fs';

describe('GX1 QA tester panel integration', () => {
  it('ships labs/qa-tester.ts with opt-in mount', () => {
    expect(existsSync('client/src/labs/qa-tester.ts')).toBe(true);
    const src = readFileSync('client/src/labs/qa-tester.ts', 'utf8');
    expect(src).toMatch(/export function mountQaTester/);
    expect(src).toMatch(/get\('qa'\)\s*!==\s*'1'/);
    expect(src).toMatch(/stopPropagation/);
  });

  it('wires Lead hook in main.ts for ?qa=1', () => {
    const main = readFileSync('client/src/main.ts', 'utf8');
    expect(main).toMatch(/get\('qa'\)\s*===\s*'1'/);
    expect(main).toMatch(/import\('\.\/labs\/qa-tester'\)/);
    expect(main).toMatch(/mountQaTester/);
  });

  it('documents Lead handoff for release acceptance', () => {
    expect(existsSync('docs/art/QA-TESTER-HANDOFF.md')).toBe(true);
    const doc = readFileSync('docs/art/QA-TESTER-HANDOFF.md', 'utf8');
    expect(doc).toMatch(/get\('qa'\)\s*===\s*'1'/);
    expect(doc).toMatch(/mountQaTester/);
  });
});
