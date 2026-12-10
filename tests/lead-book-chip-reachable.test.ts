/**
 * LEAD e2e-triage: the exchange order book opens only from its chip (no menu tile), and the haul chip is up in every village,
 * so a rule that hides the book chip while the haul chip shows made the book unreachable on a phone. Guard the CSS.
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';

const css = readFileSync('client/src/ui/panels/panels.css', 'utf8');

describe('exchange book chip stays reachable', () => {
  it('no rule hides .tf-book-chip because of the haul/pack chip', () => {
    const rules = css.match(/[^{}]*#tf-pack-chip[^{}]*\.tf-book-chip[^{}]*\{[^}]*\}/g) ?? [];
    for (const r of rules) expect(r, r).not.toMatch(/display:\s*none/);
  });
  it('while the haul chip is up the book chip sits one row below it', () => {
    expect(css).toMatch(/body:has\(#tf-pack-chip:not\(\[hidden\]\)\) \.tf-book-chip \{ top: calc\(max\(6px, env\(safe-area-inset-top\)\) \+ 188px \+ 36px\)/);
  });
  it('the story subtitle strip hides the quest pin instead of lying on top of it', () => {
    expect(css).toMatch(/body:has\(#q1-scene\.q1-sub:not\(\[hidden\]\)\) \.q1-pin \{ visibility: hidden/);
  });
});
