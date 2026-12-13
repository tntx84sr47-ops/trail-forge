import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

const root = join(process.cwd(), 'scripts/hero');
const helper = join(root, 'h16-evidence-chrome.mjs');

describe('H16 evidence chrome helper', () => {
  it('exports hideEvidenceChrome and force-hides #ui-root', () => {
    const src = readFileSync(helper, 'utf8');
    expect(src).toMatch(/export async function hideEvidenceChrome/);
    expect(src).toMatch(/#ui-root/);
    expect(src).toMatch(/tf-h16-evidence-chrome/);
  });

  it('measure scripts import the shared helper', () => {
    const files = readdirSync(root).filter((f) => f.startsWith('h12-h16-') && f.endsWith('.mjs'));
    expect(files.length).toBeGreaterThanOrEqual(5);
    for (const f of files) {
      const src = readFileSync(join(root, f), 'utf8');
      expect(src, f).toMatch(/from ['"]\.\/h16-evidence-chrome\.mjs['"]/);
      expect(src, f).toMatch(/hideEvidenceChrome\(page\)/);
    }
  });
});
