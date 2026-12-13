import { describe, expect, it } from 'vitest';
import {
  BUDGET_LAYERS,
  BUDGET_MAX_LEVEL,
  PHONE_DRAW_CAP,
  PHONE_DRAW_RESTORE,
  PHONE_DRAW_SOFT,
  budgetEnabled,
  layersOffAt,
  protectSunShadows,
  shouldRestore,
  shouldShed,
} from '../client/src/render/phone-budget-model.ts';

describe('phone-budget-model', () => {
  it('gates on quality / soft / ?budget=0', () => {
    expect(budgetEnabled('high', false, '')).toBe(true);
    expect(budgetEnabled('low', false, '')).toBe(false);
    expect(budgetEnabled('high', true, '')).toBe(false);
    expect(budgetEnabled('high', false, '?budget=0')).toBe(false);
    expect(budgetEnabled('high', false, '?gpu=1&budget=0')).toBe(false);
  });

  it('sheds life first and wet last', () => {
    expect(BUDGET_LAYERS[0]!.id).toBe('life');
    expect(BUDGET_LAYERS[BUDGET_LAYERS.length - 1]!.id).toBe('quality-medium');
    expect(layersOffAt(0).size).toBe(0);
    expect([...layersOffAt(1)]).toEqual(['life']);
    expect(layersOffAt(BUDGET_MAX_LEVEL).size).toBe(BUDGET_MAX_LEVEL);
  });

  it('sheds on soft/hard draws and low fps', () => {
    expect(shouldShed(PHONE_DRAW_CAP + 1, 60, 0)).toBe(true);
    expect(shouldShed(PHONE_DRAW_SOFT + 1, 60, 0)).toBe(true);
    expect(shouldShed(100, 30, 0)).toBe(true);
    expect(shouldShed(100, 55, 0)).toBe(false);
    expect(shouldShed(200, 60, BUDGET_MAX_LEVEL)).toBe(false);
  });

  it('restores only under restore band with healthy fps', () => {
    expect(shouldRestore(PHONE_DRAW_RESTORE - 1, 55, 2)).toBe(true);
    expect(shouldRestore(PHONE_DRAW_RESTORE + 1, 55, 2)).toBe(false);
    expect(shouldRestore(100, 40, 2)).toBe(false);
    expect(shouldRestore(100, 55, 0)).toBe(false);
  });

  it('protects sun shadows whenever budget is on', () => {
    expect(protectSunShadows(true)).toBe(true);
    expect(protectSunShadows(false)).toBe(false);
    expect(PHONE_DRAW_CAP).toBe(146);
  });
});
