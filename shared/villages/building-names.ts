/**
 * Russian names of village building types for the village journal lines written by the sim (shared code cannot read
 * the client's i18n). Must equal client ru.json `vbt.*` (tests/village-building-names.test.ts). English lines keep
 * the type id, as before.
 */
import type { VillageBuildingType } from './types.ts';

export const VB_NAME_RU: Readonly<Record<VillageBuildingType, string>> = {
  house: 'дом',
  warehouse: 'склад',
  field: 'поле',
  well: 'колодец',
  workshop: 'мастерская',
  forge: 'кузница',
  palisade: 'частокол',
  gate: 'ворота',
  tower: 'башня',
  market: 'рынок',
  hall: 'общий дом',
  hearth: 'очаг',
  shrine: 'святилище',
  pier: 'причал',
};
export const vbNameRu = (t: string): string => (VB_NAME_RU as Record<string, string>)[t] ?? t;
