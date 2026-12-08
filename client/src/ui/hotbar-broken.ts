/**
 * LIVEOPS S-700cfb2: which play-mode hotbar slots hold a broken tool. Pure (state in, slot indexes out) so root tests
 * can load it. The rule is shared/loadout.ts candOf's: a bag row with wear → `dur <= 0`; a starting tool without a row →
 * `toolDurability[id] <= 0`. The hud shows the first bag row of an id in the slot, so that row decides here too.
 */
import { isDurable } from '@shared/repair.ts';

type Row = { id: string; dur?: number };
type St = { hotbar: (string | null)[]; inventory: Row[]; toolDurability?: Record<string, number> };

export function brokenHotbarSlots(st: St): number[] {
  const out: number[] = [];
  st.hotbar.forEach((id, i) => {
    if (!id || !isDurable(id)) return;
    const r = st.inventory.find((s) => s.id === id);
    const broken = r && typeof r.dur === 'number' ? r.dur <= 0 : !r && (st.toolDurability?.[id] ?? 100) <= 0;
    if (broken) out.push(i);
  });
  return out;
}

/** CSS for a marked hotbar button: the same red frame and word as the Worn slots, sized for a 42–48 px button. */
export function hotbarBrokenCss(varName: string): string {
  return `
.hb[data-broken], .orb[data-broken] { border-color: #e0453a !important; box-shadow: 0 0 0 1px #e0453a, 0 0 8px rgba(224,69,58,.5) !important; }
.hb[data-broken] > :first-child { filter: grayscale(.7) brightness(.85); }
.hb[data-broken]::after, .orb[data-broken]::after { content: var(${varName}, "!"); position: absolute; top: -8px; left: 50%; transform: translateX(-50%); z-index: 2;
  pointer-events: none; padding: 0 4px; border-radius: 5px; background: #e0453a; color: #fff; font: 700 8px/1.35 Outfit, sans-serif;
  white-space: nowrap; max-width: calc(100% + 10px); overflow: hidden; text-overflow: ellipsis; }
`;
}

/**
 * LIVEOPS S-d911d1c: what a tap on hotbar slot `slot` should open. `null` = not broken (the tap only selects, as before).
 * A broken slot that was ALREADY the active one opens the repair overlay: `'u:<uid>'` preselects that bag row
 * (repair-panel's key), `'t:<tool>'` a starting tool without a bag row (repair-panel.ts lists those, LEAD S-aedfecc).
 * The first tap on a broken slot still only selects it, so a quick slot switch never pops a window mid-play.
 */
export function repairKeyOnTap(st: St & { hotbarIndex?: number }, slot: number, wasActive: boolean): string | null {
  if (!wasActive || !brokenHotbarSlots(st).includes(slot)) return null;
  const id = st.hotbar[slot];
  const r = st.inventory.find((s) => s.id === id) as (Row & { uid?: string }) | undefined;
  return r?.uid ? 'u:' + r.uid : 't:' + id;
}

/** LIVEOPS S-a9b3ec7: the in-hand tool (the active hotbar slot) is broken — the Aim / Fire buttons of a bow, sling or
 *  crossbow get the same mark, since that is where the thumb is while shooting. */
export function activeToolBroken(st: St & { hotbarIndex?: number }): boolean {
  return typeof st.hotbarIndex === 'number' && brokenHotbarSlots(st).includes(st.hotbarIndex);
}

/** The play buttons that act with the tool in hand (fire2 = the second, left-thumb Fire). */
export const IN_HAND_BUTTONS = '[data-btn="aim"], [data-btn="fire"], [data-btn="fire2"]';
