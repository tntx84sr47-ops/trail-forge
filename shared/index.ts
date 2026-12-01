export { createGame } from './create-game.ts';
export { serializeState, deserializeSave, applySaveBlob, encodeSaveCode, decodeSaveCode } from './save.ts';
export { createHeightContext, hash, fbm, noise2 } from './terrain.ts';
export { createRng } from './rng.ts';
export { addItem, takeItem, itemQty } from './inventory.ts';
export * from './types.ts';
export {
  ITEMS,
  HOTBAR_TOOLS,
  RECIPES,
  BUILDABLES,
  ANIMALS,
  PLANTS,
  TOOL_FOR,
  DROP_FOR,
  TOAST_FOR,
  ANIM_FOR,
  FARM_CFG,
} from './data.ts';
export type { ItemId, ItemDef, Recipe, BuildId, BuildMat, Buildable, ResourceKind } from './data.ts';