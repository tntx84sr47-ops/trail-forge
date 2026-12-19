/**
 * GFX-15 (ITEMS/GFX): the tool in your hand shows its quality and wear. The game already keeps a grade (0 standard … 4
 * legendary, shared/quality.ts) and durability per tool instance (repair.ts toolInstance / itemMax), and wears the very
 * instance you hold; only the UI showed it. Pure model, without three: the held instance's grade and condition, and the
 * material changes they mean (applied by held-look.ts to the held tool's own materials).
 */
import type { GameState } from '@shared/types.ts';
import type { Grade } from '@shared/quality.ts';
import { itemMax, toolInstance } from '@shared/repair.ts';

/** Grade 0–4 and condition 0..1 of the held tool: the instance the game wears, else the legacy per-id durability (max 100). */
export function heldCondition(state: GameState, tool: string | null | undefined): { grade: Grade; cond: number } | null {
  if (!tool) return null;
  const inst = toolInstance(state, tool);
  if (inst) {
    const g = ((inst.g ?? 0) as Grade);
    const max = itemMax(tool, g, (inst as { sg?: unknown }).sg);
    return { grade: g, cond: Math.max(0, Math.min(1, (inst.dur ?? max) / max)) };
  }
  const legacy = (state.toolDurability as Record<string, number> | undefined)?.[tool];
  if (typeof legacy === 'number') return { grade: 0, cond: Math.max(0, Math.min(1, legacy / 100)) };
  return null;
}

export type ToolLook = {
  /** Metal colour multiplier per channel (grade steel). */
  metal: [number, number, number];
  /** 0..1: how far the metal turns to rust. */
  rust: number;
  /** Added roughness on metal (dull, pitted). */
  rough: number;
  /** Wood / leather / cloth darkening 0..1 (grime). */
  grime: number;
  /** Cloth / leather fading toward dust 0..1 (sun and wear; 0 for held tools). */
  fade: number;
  /** GFX-48: 0..1 soaked (cloth / leather darker and glossier, metal shinier). Optional: tools leave it out. */
  wet?: number;
  /** GFX-48: 0..1 mud on it (boots, trousers). */
  mud?: number;
  /** GFX-51: snow lying on it, 0..1 (worn gear only): toward matte cool white. */
  snow?: number;
  /** GFX-53 hoar frost on bare metal, 0..1: toward a pale, matte grey-white. */
  rime?: number;
  /** GFX-64 dirt from the work (resin, stone dust, grass juice): mostly on the metal head, a little on the handle. */
  work?: { k: number; color: number };
  /** Faint glint of a legendary tool (emissive colour and intensity). */
  glow: number;
  glowI: number;
};

/** Rust brown the metal turns to. */
export const RUST = 0x7a3f1c;
/** GFX-48: wet brown mud on boots and trouser hems. */
export const MUD = 0x4a3622;
/** GFX-51: snow on cloth (a cool, slightly blue white, not paper white). */
export const SNOW = 0xe9eff5;
/** GFX-53: hoar frost on metal (pale, faintly blue). */
export const RIME = 0xd9e3ec;
/** Dusty grey-beige worn cloth and leather fade toward. */
export const DUST = 0x9a8f7c;

/** Grade steel: standard plain, fine a little brighter, superior cool steel, masterwork blued, legendary warm gold. */
const GRADE_METAL: readonly [number, number, number][] = [
  [1, 1, 1],
  [1.1, 1.1, 1.1],
  [0.95, 1.02, 1.14],
  [0.72, 0.82, 1.05],
  [1.25, 1.0, 0.55],
];

/**
 * The look for grade `g` at condition `cond`. Wear shows from half condition down (a fresh tool and a half-used one look
 * the same); a broken tool (0) is rust brown and rough.
 */
export function toolLook(g: Grade, cond: number): ToolLook {
  const c = Math.max(0, Math.min(1, cond));
  const wear = Math.max(0, Math.min(1, (0.5 - c) / 0.5));
  const rust = c <= 0 ? 1 : wear * 0.75;
  return {
    metal: GRADE_METAL[g] ?? GRADE_METAL[0]!,
    rust,
    rough: rust * 0.4,
    grime: wear * 0.35,
    fade: 0,
    glow: g === 4 ? 0xffc860 : 0x000000,
    glowI: g === 4 ? 0.16 * (1 - rust) : 0,
  };
}

/** Wear in 6 bands (so the materials are re-made only when the look really changes). */
export function lookKey(tool: string, g: Grade, cond: number): string {
  return `${tool}|${g}|${Math.round(Math.max(0, Math.min(1, cond)) * 5)}`;
}

/** Linear-ish colour math on 0xRRGGBB: base × mul, then toward `to` by t. */
export function tintHex(base: number, mul: readonly [number, number, number], to: number, t: number): number {
  const ch = (v: number, s: number) => (v >> s) & 255;
  const out = [16, 8, 0].map((s, i) => {
    const b = Math.min(255, ch(base, s) * mul[i]!);
    return Math.round(b + (ch(to, s) - b) * t);
  });
  return (out[0]! << 16) | (out[1]! << 8) | out[2]!;
}

/** Max durability of a tool at grade g (the same itemMax the game wears against; e2e sets conditions with it). */
export const heldMax = (tool: string, g: Grade): number => itemMax(tool, g);
