import { describe, it, expect } from 'vitest';
import { SHAPED_TOOLS, shapedToolMesh } from '../client/src/actors/tool-meshes.ts';
import { OFFHAND_LANTERN, shouldHoldOffhandLantern } from '../client/src/actors/offhand-lantern.ts';

describe('G178 off-hand lantern', () => {
  it('builds a shaped lantern mesh', () => {
    expect(SHAPED_TOOLS).toContain('lantern');
    expect(OFFHAND_LANTERN).toBe('lantern');
    const m = shapedToolMesh('lantern');
    expect(m).toBeTruthy();
    expect(m!.name).toBe('tool:lantern');
  });

  it('shows at night unless a two-handed gun is out', () => {
    expect(shouldHoldOffhandLantern({ timeOfDay: 0.1, rightTool: 'axe' })).toBe(true);
    expect(shouldHoldOffhandLantern({ timeOfDay: 0.9, rightTool: null })).toBe(true);
    expect(shouldHoldOffhandLantern({ timeOfDay: 0.5, rightTool: 'axe' })).toBe(false);
    expect(shouldHoldOffhandLantern({ timeOfDay: 0.1, rightTool: 'dart_rifle' })).toBe(false);
    expect(shouldHoldOffhandLantern({ timeOfDay: 0.1, rightTool: 'net_gun' })).toBe(false);
  });
});
