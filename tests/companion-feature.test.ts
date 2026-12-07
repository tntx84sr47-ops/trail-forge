import { describe, it, expect, afterEach } from 'vitest';
import { applyCompanionFeature, setCompanionFeature } from '../shared/companion-feature.ts';

// LEAD (owner 2026-12-07): Jacqueline is off for now; nothing about her is deleted and she comes back exactly as saved.
describe('companion feature switch', () => {
  afterEach(() => setCompanionFeature(true));
  it('off hides a present companion and marks it, on restores it', () => {
    const j: { present?: boolean; hiddenByFeature?: boolean; x: number } = { x: 5 };
    setCompanionFeature(false); applyCompanionFeature(j);
    expect(j).toEqual({ x: 5, present: false, hiddenByFeature: true });
    setCompanionFeature(true); applyCompanionFeature(j);
    expect(j).toEqual({ x: 5, present: true });
  });
  it('a world that chose solo stays solo when the switch comes back on', () => {
    const j: { present?: boolean; hiddenByFeature?: boolean } = { present: false };
    setCompanionFeature(false); applyCompanionFeature(j); setCompanionFeature(true); applyCompanionFeature(j);
    expect(j.present).toBe(false);
  });
});
