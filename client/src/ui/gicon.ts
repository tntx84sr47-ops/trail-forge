import { ITEMS } from '../data/items';
import { pictureUrl } from '../assets/manifest';
import { addBaked } from './panels/items-icons-baked'; // ==== ITEMS ==== GFX-44 painted icons

/**
 * Icons: painted PNGs (client/public/icons/<id>.png, 128 px, drawn by the art AI) win;
 * flat SVG fallbacks live in client/public/icons/<id>.svg (scripts/gen-icons.py); emoji is the last resort.
 */
const PNG = new Set(
  (
    // dart_rifle / net_gun: their painted PNGs show a rifle and a pistol (no firearms, CLAUDE.md) — the SVG blowpipe and
    // throwing net are used until the art lane repaints them
    'axe pick lasso hide_vest hide_pants bandage bone bread brick cabin campfire charcoal cloth cloth_hat crate door farm_plot feed fiber flour ' +
    'furnace hammer hide ingot jerky leather leather_gloves meat plank ranger_bag rope scrap seed_fiber sickle sling ' +
    'stone tent trade_pack trail_boots water_skin wood workbench workbench_2 ' +
    'air food heart labor skill_builder skill_craft skill_farmer skill_hunter skill_survival skill_trader stamina warmth water xp'
  ).split(' '),
);
/** Ids that differ from the picture's file name. */
const ALIAS: Record<string, string> = {
  door_lock: 'door',
  // G183: hay uses feed art until a painted hay PNG lands
  hay: 'feed',
  // G169 leftovers
  spoon: 'wood',
  pestle: 'stone',
  scraper: 'scrap',
  needle: 'bandage',
};
addBaked(PNG, ALIAS); // ==== ITEMS ==== GFX-44: the flat-SVG items get their baked painted-style PNG (a painted PNG still wins)
/** G184: knife + jump have dedicated SVGs (no longer sickle/mount stand-ins). */
const EXTRA = new Set(['fist', 'talk', 'horse', 'recipe', 'spark', 'heart', 'bolt', 'bag', 'star', 'tent', 'campfire', 'mount', 'pin', 'map', 'knife', 'jump']);

const emojiToId = new Map<string, string>();
for (const [id, def] of Object.entries(ITEMS as Record<string, { icon?: string }>)) {
  if (def.icon) emojiToId.set(def.icon, id);
}

export function hasIcon(id: string): boolean {
  return id in ITEMS || EXTRA.has(id) || PNG.has(ALIAS[id] ?? id);
}

/** `<img class="gi">` for an item/tool/HUD id; empty string when there is no icon. */
export function gi(id: string, extraClass = ''): string {
  if (!hasIcon(id)) return '';
  const base = import.meta.env.BASE_URL ?? '/';
  const file = PNG.has(ALIAS[id] ?? id) ? `${ALIAS[id] ?? id}.png` : `${id}.svg`;
  const src = file.endsWith('.png') ? pictureUrl(`${base}icons/${file}`) : `${base}icons/${file}`;
  return `<img class="gi${extraClass ? ' ' + extraClass : ''}" src="${src}" alt="" draggable="false" decoding="async" data-gi="${id}">`;
}

/** Swap a known item emoji for its SVG icon; anything else (e.g. biome/goal symbols) is returned as is. */
export function ico(emoji: string | undefined): string {
  if (!emoji) return '';
  const id = emojiToId.get(emoji);
  return id ? gi(id) : emoji;
}

export function itemIco(id: string): string {
  return gi(id) || ico((ITEMS as Record<string, { icon?: string }>)[id]?.icon);
}

export function esc(s: string): string {
  return s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!);
}

const TEXT_EMOJI: [string, string][] = [
  ['❤️', 'heart'],
  ['⚡', 'bolt'],
  ['🎒', 'bag'],
  ['⭐', 'star'],
];

/** Replace the few HUD emoji that appear inside sentences (toasts, banners) with SVG icons. */
export function iconizeText(html: string): string {
  let out = html;
  for (const [emoji, id] of TEXT_EMOJI) out = out.split(emoji).join(gi(id));
  return out;
}
