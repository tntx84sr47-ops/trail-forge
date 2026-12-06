/** Buffer allocation shared by all tiers, including Ultra. */
export const GROUND_COVER_MAX_INSTANCES: 12000;
export function groundCoverCap(tier: string): number;
export function groundCoverSamples(tier: string, distance: number, radius: number): number;
export function groundCoverCells(span: number): Generator<[number,number], void, unknown>;
