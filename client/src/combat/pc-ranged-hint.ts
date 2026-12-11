/**
 * S-1bf19c5 — on a PC (keyboard + mouse), the first time a bow / sling / crossbow is in hand: one banner line telling how
 * to shoot with the keys of the current bindings («Лук: зажми F — натяг, отпусти — выстрел. Или держи ПКМ и жми ЛКМ»).
 * Once per tool per device (localStorage). Touch and gamepad players never see it (their Fire button already says it).
 * Pure line builder + a tiny once-gate; no three (root tests import it).
 */
import type { GameState } from '../../../shared/types.ts';
import { crossbowLive } from '../../../shared/combat/crossbow.ts';
import { codeLabel, loadBindings, type Bindings } from '../input/bindings.ts';

export const PC_HINT_KEY = 'tf-pc-ranged-hint-';
export const PC_HINT_SEC = 7;
export const pcHintStats = { shown: 0, last: '' };

const RU_KEY: Record<string, string> = { LMB: 'ЛКМ', RMB: 'ПКМ', MMB: 'СКМ' };
const keyName = (code: string | null | undefined, ru: boolean): string | null => {
  if (!code) return null;
  const l = codeLabel(code);
  return ru ? (RU_KEY[l] ?? l) : l;
};

export type RangedTool = 'bow' | 'sling' | 'crossbow';

/** The ranged tool in hand worth a hint, or null. The crossbow only where it is offered (Hardcore). */
export function rangedInHand(state: GameState): RangedTool | null {
  const t = state.hotbar[state.hotbarIndex] as string | null | undefined;
  if (t === 'bow' || t === 'sling') return t;
  if (t === 'crossbow' && crossbowLive(state, t)) return 'crossbow';
  return null;
}

/** The hint line for this tool with these bindings (a key bound to the aim, and if there is one, the aim + fire pair). */
export function pcRangedLine(tool: RangedTool, b: Bindings, ru: boolean): string | null {
  const aim = ((b.keys.aim ?? []) as readonly (string | null)[]).filter((c): c is string => !!c);
  const fire = keyName(((b.keys.primary ?? []) as readonly (string | null)[]).find((c) => !!c), ru);
  if (!aim.length) return null;
  // the hold-and-let-go key: a keyboard key first (F), else whatever is bound
  const holdCode = aim.find((c) => !c.startsWith('Mouse')) ?? aim[0]!;
  const hold = keyName(holdCode, ru)!;
  const other = aim.find((c) => c !== holdCode);
  const pair = other && fire ? keyName(other, ru) : null;
  const L = {
    bow: ru ? ['Лук', 'натяг', 'выстрел'] : ['Bow', 'draw', 'loose'],
    sling: ru ? ['Праща', 'раскрутка', 'бросок'] : ['Sling', 'spin', 'throw'],
    crossbow: ru ? ['Арбалет', 'прицел', 'выстрел'] : ['Crossbow', 'aim', 'shoot'],
  }[tool];
  const head = ru ? `${L[0]}: зажми ${hold} — ${L[1]}, отпусти — ${L[2]}.` : `${L[0]}: hold ${hold} to ${L[1]}, let go to ${L[2]}.`;
  if (!pair) return head;
  return ru ? `${head} Или держи ${pair} и жми ${fire}.` : `${head} Or hold ${pair} and press ${fire}.`;
}

type Store = { getItem(k: string): string | null; setItem(k: string, v: string): void };

export class PcRangedHint {
  private last: RangedTool | null = null;
  private readonly store: Store | null;
  constructor(store?: Store | null) {
    this.store = store !== undefined ? store : typeof localStorage !== 'undefined' ? localStorage : null;
  }

  /** Each frame: the line to show now (once per tool per device), or null. */
  next(state: GameState, kbm: boolean, ru: boolean, b?: Bindings): string | null {
    const tool = rangedInHand(state);
    const changed = tool !== this.last;
    this.last = tool;
    if (!tool || !changed || !kbm || state.panel || state.dialog) {
      if (state.panel || state.dialog) this.last = null; // ask again once the window closes
      return null;
    }
    try {
      if (this.store?.getItem(PC_HINT_KEY + tool) === '1') return null;
    } catch {
      return null;
    }
    const line = pcRangedLine(tool, b ?? loadBindings(), ru);
    if (!line) return null;
    try {
      this.store?.setItem(PC_HINT_KEY + tool, '1');
    } catch {
      /* private mode: shown every session, harmless */
    }
    pcHintStats.shown++;
    pcHintStats.last = line;
    return line;
  }
}
