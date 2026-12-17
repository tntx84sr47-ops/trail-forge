/**
 * GFX-44 (ITEMS/GFX) «painted icons»: the items that had only a flat SVG icon (scripts/gen-icons.py) beside the art
 * lane's painted PNGs. scripts/items-bake-icons.mjs bakes each SVG into a lit, textured 128 px PNG in the painted style
 * (client/public/icons/baked/ID.png). gicon.ts (one ITEMS hook line) uses it only when the item has no painted PNG of
 * its own (and no alias to one), so a real painted icon from the art lane always wins. Re-bake after editing an SVG:
 * `node scripts/items-bake-icons.mjs ID`. `?bakedicons=0` shows the flat SVGs again (before/after). Keep this list equal to BAKE in the script (tests/gfx-icons-baked.test.ts).
 */
export const BAKED: ReadonlySet<string> = new Set(
  (
    'bow arrow blunt_arrow crossbow_bolt crossbow sawdust slag vegetables saddle repair_kit thread strap resin waxed_leather ' +
    'canvas rivet horseshoe waxed_boots canvas_coat field_hat work_gloves canvas_pack iron_rod iron_sheet pack_saddle ' +
    'horse_blanket wood_stirrups iron_stirrups rope_halter leather_bridle iron_shoes studded_shoes quilted_barding plume'
  ).split(' '),
);

/** Picture name (under icons/) of a baked icon, for gicon's PNG/ALIAS tables: `baked/ID`. */
export const bakedName = (id: string): string => `baked/${id}`;

/** Registers the baked icons in gicon's tables, without overriding a painted PNG or an existing alias. */
type Names = Set<string>;
type Alias = Record<string, string>;

export function addBaked(png: Names, alias: Alias): void {
  if (typeof location !== 'undefined' && /[?&]bakedicons=0\b/.test(location.search)) return; // before/after: the flat SVGs
  for (const id of BAKED) {
    if (png.has(alias[id] ?? id)) continue;
    alias[id] = bakedName(id);
    png.add(bakedName(id));
  }
}
