import { describe, expect, it } from 'vitest';
import { WORN_GEAR_IDS } from '../client/src/actors/gear-meshes.ts';
import { SHAPED_TOOLS, shapedToolMesh } from '../client/src/actors/tool-meshes.ts';

describe('G161 gear-on-body + held props', () => {
  it('covers every gear.json clothing id', () => {
    for (const id of ['cloth_hat', 'hide_vest', 'hide_pants', 'leather_gloves', 'trail_boots', 'ranger_bag']) {
      expect(WORN_GEAR_IDS).toContain(id);
    }
  });

  it('shapes hotbar tools and common held resources (not sticks)', () => {
    for (const id of ['axe', 'pick', 'sickle', 'hammer', 'lasso', 'dart_rifle', 'wood', 'stone', 'rope', 'water_skin']) {
      expect(SHAPED_TOOLS).toContain(id);
      const a = shapedToolMesh(id);
      const b = shapedToolMesh(id);
      expect(a).toBeTruthy();
      expect(b).toBeTruthy();
      // clones — two holders do not share one Object3D
      expect(a).not.toBe(b);
    }
  });
});
