import { assetUrl } from './art';
import { pictureUrl } from '../assets/manifest';

/** Painted building pictures (set 7) for placeable recipes and the build menu. */
const BY_RECIPE: Record<string, string> = {
  craft_campfire: 'campfire_ring',
  craft_tent: 'tent_small',
  craft_workbench: 'workbench_1',
  craft_workbench_2: 'workbench_2',
  craft_cabin: 'cabin_log',
  craft_door_lock: 'door_lock',
  craft_furnace: 'furnace',
  craft_crate: 'storage_crate',
  craft_farm_plot: 'farm_plot_dry',
};
const BY_BUILDABLE: Record<string, string> = {
  campfire: 'campfire_ring',
  tent: 'tent_small',
  workbench: 'workbench_1',
  workbench_2: 'workbench_2',
  cabin: 'cabin_log',
  door: 'door_wood',
  gate: 'fence_gate',
  furnace: 'furnace',
  crate: 'storage_crate',
  farm_plot: 'farm_plot_dry',
  cart: 'wagon_cart',
};
/** Pictures that also exist as a half-built `_wip` frame. */
const HAS_WIP = new Set(['cabin_log', 'cabin_big', 'furnace', 'workbench_2', 'tent_big', 'well', 'market_stall', 'dock_pier']);

const url = (file: string): string => pictureUrl(assetUrl(`painted/buildings/${file}.png`));
const img = (file: string, cls: string): string =>
  `<img class="bpic ${cls}" src="${url(file)}" alt="" draggable="false" decoding="async" loading="lazy" data-bpic="${file}">`;

export const recipePicId = (recipeId: string): string | null => BY_RECIPE[recipeId] ?? null;
export const buildablePicId = (id: string): string | null => BY_BUILDABLE[id] ?? null;

/** Finished picture for a placeable recipe, or '' for ordinary items. */
export function recipePic(recipeId: string, cls = ''): string {
  const f = BY_RECIPE[recipeId];
  return f ? img(f, cls) : '';
}

/** While the queue works on a placeable recipe: the `_wip` frame when there is one, else the finished picture. */
export function recipeWipPic(recipeId: string, cls = ''): string {
  const f = BY_RECIPE[recipeId];
  if (!f) return '';
  return img(HAS_WIP.has(f) ? `${f}_wip` : f, `${cls}${HAS_WIP.has(f) ? ' wip' : ''}`);
}

export function buildablePic(id: string, cls = ''): string {
  const f = BY_BUILDABLE[id];
  return f ? img(f, cls) : '';
}
