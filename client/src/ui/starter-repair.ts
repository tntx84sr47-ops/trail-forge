/**
 * LIVEOPS S-d911d1c (pure): the starting tools (axe, pick, sickle, hammer without a crafted instance in hand) keep their
 * wear in `state.toolDurability`, and shared/repair.ts already repairs them (`repairItem {tool}`), but the repair panel
 * listed only bag instances, worn gear and stations — a child's broken starting axe was nowhere to be found there.
 * These rows join the panel's list (one LIVEOPS line in repair-panel.ts); only worn ones, so a fresh game shows no clutter.
 */
import { DURABLE_TOOLS, toolInstance } from '@shared/repair.ts';
import type { GameState } from '@shared/types.ts';

export const STARTER_KEY = 't:';

export function starterRepairTargets(st: GameState): { key: string; ref: { tool: string }; id: string; g: number; dur: number; max: number; where: 'bag' }[] {
  const out: ReturnType<typeof starterRepairTargets> = [];
  for (const tool of DURABLE_TOOLS) {
    const d = st.toolDurability?.[tool as keyof GameState['toolDurability']];
    if (typeof d !== 'number' || d >= 100 || toolInstance(st, tool)) continue;
    out.push({ key: STARTER_KEY + tool, ref: { tool }, id: tool, g: 0, dur: Math.max(0, d), max: 100, where: 'bag' });
  }
  return out;
}
