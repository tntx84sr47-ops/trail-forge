import { describe, expect, it } from 'vitest';
import { WORN_GEAR_IDS } from '../client/src/actors/gear-worn-ids.ts';
import { SHAPED_TOOLS } from '../client/src/actors/tool-shaped-ids.ts';

describe('G161 gear-on-body + held props', () => {
  it('covers every gear.json clothing id', () => {
    for (const id of ['cloth_hat', 'hide_vest', 'hide_pants', 'leather_gloves', 'trail_boots', 'ranger_bag']) {
      expect(WORN_GEAR_IDS).toContain(id);
    }
  });

  it('lists shaped hotbar tools and common held resources (G212: three-free ids)', () => {
    for (const id of ['axe', 'pick', 'sickle', 'hammer', 'lasso', 'dart_rifle', 'wood', 'stone', 'rope', 'water_skin']) {
      expect(SHAPED_TOOLS).toContain(id);
    }
  });
});
