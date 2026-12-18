/**
 * GFX-57 (ITEMS) «things that fall in the water float or sink». Pure: which dropped items float on a lake or river and
 * which sink to the bottom, and the few numbers the drop physics (drop-physics.ts) uses for them. Wood, plant fibre,
 * cloth, hide and leather float (so do bows, arrows, saddles and most worn gear); stone, ore, metal, iron tools and
 * weapons sink. An unknown item sinks (the safe default: it stays where it fell and can be fished up by swimming over it).
 */

const FLOATS: ReadonlySet<string> = new Set([
  // raw and processed plant / animal stuff
  'wood', 'plank', 'log', 'planks', 'fiber', 'reed', 'herb', 'sawdust', 'seed_fiber', 'hay', 'feed', 'charcoal',
  'hide', 'leather', 'waxed_leather', 'rope', 'thread', 'strap', 'cloth', 'canvas', 'resin', 'bandage', 'water_skin',
  'bread', 'jerky', 'vegetables', 'trade_pack',
  // wooden ranged kit
  'bow', 'arrow', 'blunt_arrow', 'crossbow_bolt', 'sling', 'lasso',
  // worn gear (cloth / leather)
  'cloth_hat', 'field_hat', 'hide_vest', 'canvas_coat', 'hide_pants', 'leather_gloves', 'work_gloves', 'trail_boots',
  'waxed_boots', 'ranger_bag', 'canvas_pack',
  // horse tack without iron
  'saddle', 'pack_saddle', 'horse_blanket', 'quilted_barding', 'wood_stirrups', 'rope_halter', 'leather_bridle', 'plume',
]);

/** Does this item float? */
export function floats(item: string): boolean {
  return FLOATS.has(item);
}

export const BUOY = {
  /** Water shallower than this (m) is just wet ground: a drop lies on the bottom as on land. */
  minDepth: 0.25,
  /** A floating pile's centre rides this far below the surface (most of a log is under water). */
  sink: 0.06,
  /** Share of the river current a floating pile drifts with (drag of a small thing in the stream). */
  drift: 0.8,
  /** swimDepth for waterAt's classification (BALANCE.swim.swimDepth); only the depth is used here. */
  swimDepth: 1.3,
} as const;
