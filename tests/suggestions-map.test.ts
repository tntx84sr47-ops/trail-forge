import { describe, it, expect } from 'vitest';
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';

// LEAD (owner 2026-12-07): no Suggestion may ever be lost. archive.tsv is append-only and every archived idea is on the map.
describe('suggestions map', () => {
  it('archive is intact and every archived suggestion is on the map', () => {
    const out = execFileSync('node', ['scripts/suggestions-map.mjs', '--check']).toString();
    expect(out).toMatch(/suggestions OK/);
  });
  it('status lines use known statuses', () => {
    const rows = readFileSync('docs/suggestions/status.tsv', 'utf8').split('\n').slice(1).filter(Boolean);
    const ok = new Set(['next', 'claimed', 'done', 'rejected', 'dup', 'open', 'decided']);
    for (const r of rows) expect(ok.has(r.split('\t')[2]), r).toBe(true);
  });
});
