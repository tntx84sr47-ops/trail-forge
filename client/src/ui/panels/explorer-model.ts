/** T-5 stage 5: when does a G6 explorer session count as one finished mini-game for the O1 museum slot. Pure. */
export type ExplorerId = 'fireflies' | 'garden' | 'pet';
export interface ExplorerResultLike {
  gameId: ExplorerId;
  kind: 'firefly' | 'flower' | 'pet_joy';
  variant: number;
}

export const EXPLORER_IDS: readonly ExplorerId[] = ['fireflies', 'garden', 'pet'];

export function explorerDone(id: ExplorerId, results: readonly ExplorerResultLike[]): boolean {
  const mine = results.filter((r) => r.gameId === id);
  if (id === 'fireflies') return new Set(mine.filter((r) => r.kind === 'firefly').map((r) => r.variant)).size >= 3;
  if (id === 'garden') return mine.some((r) => r.kind === 'flower');
  return mine.filter((r) => r.kind === 'pet_joy').length >= 3;
}
