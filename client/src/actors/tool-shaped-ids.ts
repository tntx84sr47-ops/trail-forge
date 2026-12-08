/**
 * G212: shaped held-tool id list without importing three (CI-safe).
 * Keep in sync with BUILD keys in tool-meshes.ts.
 */
export const SHAPED_TOOLS = [
  'axe',
  'pick',
  'sickle',
  'lasso',
  'dart_rifle',
  'net_gun',
  'sling', 'bow', 'crossbow',
  'hammer',
  'needle',
  'knife',
  'spoon',
  'pestle',
  'scraper',
  'wood',
  'stone',
  'rope',
  'water_skin',
  'bandage',
  'scrap',
  'meat',
  'hide',
  'fiber',
  'lantern',
] as const;

export type ShapedToolId = (typeof SHAPED_TOOLS)[number];
