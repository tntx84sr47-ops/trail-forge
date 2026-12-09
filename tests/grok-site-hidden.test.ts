import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

// S-d436a15: a .tf-site sheet has display:flex, which overrides the hidden attribute
// unless one shared rule forces display:none. This test guards that rule.
const css = readFileSync(resolve(__dirname, '../client/src/ui/panels/panels.css'), 'utf8');

describe('panels.css shared hidden rule for .tf-site', () => {
  const rule = css.split('\n').find((l) => l.includes('.tf-site[hidden]')) ?? '';

  it('has one hidden rule line covering all site selectors', () => {
    expect(rule).not.toBe('');
    expect(rule).toContain('.tf-site[hidden]');
    expect(rule).toContain('.tf-site-chip[hidden]');
    expect(rule).toContain('.tf-site [hidden]');
  });

  it('forces display:none !important', () => {
    expect(rule).toMatch(/display:\s*none\s*!important/);
  });
});
