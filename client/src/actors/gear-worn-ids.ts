/**
 * G212: worn gear id list without importing three (CI-safe).
 * Keep in sync with BUILD keys in gear-meshes.ts.
 */
export const WORN_GEAR_IDS = [
  'cloth_hat',
  'hide_vest',
  'hide_pants',
  'leather_gloves',
  'trail_boots',
  'ranger_bag',
  'field_hat', 'canvas_coat', 'work_gloves', 'waxed_boots', 'canvas_pack',
] as const;

export type WornGearId = (typeof WORN_GEAR_IDS)[number];
