/**
 * LIVEOPS S-700cfb2: which play-mode hotbar slots hold a broken tool. Pure (state in, slot indexes out) so root tests
 * can load it. The rule is shared/loadout.ts candOf's: a bag row with wear → `dur <= 0`; a starting tool without a row →
 * `toolDurability[id] <= 0`. The hud shows the first bag row of an id in the slot, so that row decides here too.
 */
import { isDurable, toolInstance } from '@shared/repair.ts';
import { THROW_WEAR_TOOLS } from '@shared/combat/use-wear.ts';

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
#hud.family .hb[data-broken]::after, #hud.family .orb[data-broken]::after { content: "${FAMILY_HOTBAR_TAG}"; font-size: 12px; line-height: 1.2; padding: 0 3px; }
`;
}

/** LIVEOPS S-b6ea500: in Family the hotbar tag is a wrench, not a word — the 8 px word was too small for the kids and the
 *  toddler cannot read it; the Worn tab keeps its «Нужен ремонт» (S-01c8feb). */
export const FAMILY_HOTBAR_TAG = '🔧';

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

/**
 * LIVEOPS S-278aeb0: the hotbar slot to flash when Fire is tapped, or null. Exactly shared/combat/use-wear.ts `throwUse`'s
 * refusal (Classic / Hardcore, a crafted sling or lasso in hand at durability 0), which is also when COMBAT's line
 * «…нажми на неё внизу ещё раз, чтобы починить» (broken-throw.ts) appears: the flash shows WHICH slot "below" means.
 */
export function fireRefusedSlot(st: St & { hotbarIndex?: number; familyMode?: boolean }): number | null {
  const i = st.hotbarIndex;
  if (st.familyMode || typeof i !== 'number') return null;
  const tool = st.hotbar[i];
  if (!tool || !THROW_WEAR_TOOLS.has(tool)) return null;
  const inst = toolInstance(st as unknown as Parameters<typeof toolInstance>[0], tool);
  return inst && typeof inst.dur === 'number' && inst.dur <= 0 ? i : null;
}

/** How long the slot flashes (3 red pulses). */
export const FLASH_MS = 1100;
/** The play buttons that throw (a tap there with a broken sling / lasso is refused). */
export const FIRE_BUTTONS = '[data-btn="fire"], [data-btn="fire2"]';

/** CSS of the flash: 3 quick red pulses on the slot (outline + glow: the broken frame holds box-shadow with !important, and the
 *  slot's frame art covers most of its background); a steady red tint when the phone asks for reduced motion. */
export const HOTBAR_FLASH_CSS = `
@keyframes tf-hb-flash { 50% { background-color: rgba(224,69,58,.85); outline: 3px solid #ff5544; outline-offset: 1px; filter: drop-shadow(0 0 10px #ff3b2b) brightness(1.25); } }
.hb[data-flash] { animation: tf-hb-flash ${Math.round(FLASH_MS / 3)}ms ease-in-out 3; }
@media (prefers-reduced-motion: reduce) { .hb[data-flash] { animation: none; background-color: rgba(224,69,58,.6); outline: 3px solid #ff5544; } }
`;

/** LIVEOPS S-d5c927f: the worn slots (paper doll `.gear-slot[data-gear]`, gear strip `.tf-gear-slot[data-slot]`). */
export const WORN_SLOT = '.gear-slot[data-gear], .tf-gear-slot[data-slot]';
/**
 * What a tap on a worn slot should open: in Family (a kid) a slot holding a broken piece opens Repair with it selected
 * (`'s:<slot>'`, repair-panel's key for worn gear) instead of taking it off. `null` = the tap does what it always did
 * (other modes, or the piece is not broken).
 */
export function wornRepairKey(slot: { gear?: string; slot?: string; broken: boolean }, family: boolean): string | null {
  const s = slot.gear || slot.slot;
  return family && slot.broken && s ? 's:' + s : null;
}
