/** T-5 stage 5: which G6 museum trophies are earned. Pure (no DOM, no three) so root vitest covers it. */
import type { GameState } from '@shared/types.ts';
import { BOSS_IDS, LANTERN_IDS, type MuseumSlot } from '../../g6/museum.ts';

/** Boss trophy -> the story quest whose finish proves it (quests.json goals `boss:<id>`). */
export const BOSS_QUEST: Record<string, string> = {
  boss_tinnik: 'ch3_shrine',
  boss_breakwood: 'ch5_breakwood',
  boss_thorn_queen: 'ch6_roots',
  boss_artel_golem: 'ch9_mines',
  boss_python_king: 'ch12_invasive',
  boss_hermit_crab: 'ch13_galleon',
  boss_captain_soot: 'ch14_lighthouse',
  boss_soot_murk: 'ch15_sink',
  boss_dark_deer: 'ch16_deer',
};

/** Lantern trophy -> the world flag (or finished quest) that lights it. */
export const LANTERN_FLAG: Record<string, string> = {
  lake: 'unlock:lake_lantern',
  forest: 'unlock:forest_lantern',
  meadow: 'unlock:meadow_lantern',
  ridge: 'unlock:mountain_lantern',
  lighthouse: 'unlock:surf_lantern',
  heart: 'unlock:epilogue',
};

export function trophySlots(state: GameState): MuseumSlot[] {
  const q = state.quests;
  const done = (id: string): boolean => !!q?.done[id];
  const out: MuseumSlot[] = [];
  for (const id of BOSS_IDS) {
    const filled = id === 'boss_il' ? !!state.story?.il?.calmed : done(BOSS_QUEST[id] ?? '~');
    out.push({ id, type: 'boss', filled, label: id.replace(/^boss_/, '').replace(/_/g, ' ') });
  }
  for (const id of LANTERN_IDS) {
    const filled = id === 'crossroads' ? done('prologue') : !!q?.flags[LANTERN_FLAG[id] ?? '~'];
    out.push({ id, type: 'lantern', filled, label: id });
  }
  return out;
}

export const trophyCount = (slots: readonly MuseumSlot[]): { got: number; all: number } => ({ got: slots.filter((s) => s.filled).length, all: slots.length });
