import { describe, it, expect } from 'vitest';
import { BUILDABLES, ITEMS, HOTBAR_TOOLS, RECIPES, ANIMALS, PLANTS } from '../shared/data.ts';
import items from '../data/items.json';
import recipes from '../data/recipes.json';
import buildables from '../data/buildables.json';
import animals from '../data/animals.json';
import plants from '../data/plants.json';

describe('data JSON catalogs', () => {
  it('items json keys match ITEMS', () => {
    for (const k of Object.keys(items.items)) {
      expect(ITEMS[k as keyof typeof ITEMS]).toBeTruthy();
    }
  });
  it('hotbar six tools', () => {
    expect(HOTBAR_TOOLS).toHaveLength(6);
  });
  it('recipes count', () => {
    expect(RECIPES.length).toBe(recipes.length);
  });
  it('buildables count', () => {
    expect(BUILDABLES.length).toBe(buildables.length);
  });
  it('moontrail animals', () => {
    expect(ANIMALS.moontrail.land.length).toBeGreaterThan(3);
  });
  it('florida birds', () => {
    expect(animals.florida.bird).toContain('ibis');
  });
  it('plants resources: four world kinds + carcass', () => {
    expect(Object.keys(plants.resources).sort()).toEqual(['carcass', 'fiber', 'scrap', 'stone', 'tree']);
  });
  it('farm cfg grow', () => {
    expect(PLANTS.farm.growSeconds).toBeGreaterThan(10);
  });
  it('every buildable has cost', () => {
    for (const b of BUILDABLES) {
      expect(Object.keys(b.cost).length).toBeGreaterThan(0);
    }
  });
  it('dart in hotbar', () => {
    expect(HOTBAR_TOOLS).toContain('dart_rifle');
  });
  it('lasso in hotbar', () => {
    expect(HOTBAR_TOOLS).toContain('lasso');
  });
  it('net in hotbar', () => {
    expect(HOTBAR_TOOLS).toContain('net_gun');
  });
});