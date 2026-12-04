import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import itemsJson from '../data/items.json';

const dir = join(__dirname, '..', 'client', 'public', 'icons');
const PNG_IDS = new Set(
  (
    'axe pick lasso net_gun hide_vest hide_pants bandage bone bread brick cabin campfire charcoal cloth cloth_hat crate dart_rifle door farm_plot feed fiber flour ' +
    'furnace hammer hide ingot jerky leather leather_gloves meat plank ranger_bag rope scrap seed_fiber sickle sling ' +
    'stone tent trade_pack trail_boots water_skin wood workbench workbench_2'
  ).split(' '),
);

describe('G25 item icons exist on disk (live build 404s otherwise)', () => {
  const raw = itemsJson as unknown as { items?: Record<string, unknown> } | Record<string, unknown>;
  const items = (raw as { items?: Record<string, unknown> }).items ?? (raw as Record<string, unknown>);
  for (const id of Object.keys(items)) {
    it(`item ${id}`, () => {
      const file = PNG_IDS.has(id === 'door_lock' ? 'door' : id) ? `${id === 'door_lock' ? 'door' : id}.png` : `${id}.svg`;
      expect(existsSync(join(dir, file)), `client/public/icons/${file}`).toBe(true);
    });
  }
});
