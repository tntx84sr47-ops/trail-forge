/**
 * LEAD S-7480564 — the family goal bar in the family sheet and on the Family chip (family-ui.ts hosts it via LEAD hook lines).
 * Grown-up: pick a goal (🐴 🛶 🛒 🏠 🍯), then −10 / +10 / ✕. Child: sees the bar and fills it with the «Put» buttons.
 */
import type { Game, GameState } from '@shared/types.ts';
import { GOALS, canSetGoal, familyGoal, goalProgress, type GoalKind } from '@shared/family-goal.ts';
import { L, localToast } from './text.ts';

const NAME: Record<GoalKind, [string, string]> = {
  horse: ['на лошадь', 'for a horse'],
  boat: ['на лодку', 'for a boat'],
  cart: ['на тележку', 'for a cart'],
  house: ['на дом', 'for a house'],
  treat: ['на угощение', 'for a treat'],
};

let css = false;
function ensureCss(): void {
  if (css) return;
  css = true;
  const st = document.createElement('style');
  st.textContent = `
.tf-goal{margin:2px 0 6px;padding:6px 8px;border-radius:10px;background:rgba(255,255,255,.06)}
.tf-goal-top{display:flex;align-items:center;gap:6px;flex-wrap:wrap}
.tf-goal-top b{flex:1;min-width:120px}
.tf-goal-bar{height:12px;border-radius:6px;background:rgba(0,0,0,.35);overflow:hidden;margin-top:5px}
.tf-goal-bar i{display:block;height:100%;background:linear-gradient(90deg,#d8a640,#f3cf6b);border-radius:6px;transition:width .4s}
.tf-goal.done .tf-goal-bar i{background:linear-gradient(90deg,#6dbb5a,#a6e07f)}
.tf-goal button{min-width:44px;min-height:40px;padding:4px 10px;border-radius:8px;border:1px solid rgba(255,255,255,.2);background:var(--btn,#2b3a2e);color:var(--ink,#eef3ea);font-size:13px}`;
  document.head.append(st);
}

export function goalSig(s: GameState): string {
  const p = goalProgress(s);
  const g = familyGoal(s);
  return p && g ? `${g.kind}:${p.have}/${p.target}` : canSetGoal(s, s.activeId) ? 'none:adult' : 'none';
}

/** « 🐴 75/150» after the chip's «Family», or '' without a goal. */
export function goalChipSuffix(s: GameState): string {
  const g = familyGoal(s);
  const p = goalProgress(s);
  return g && p ? ` ${GOALS[g.kind].icon} ${Math.min(p.have, p.target)}/${p.target}` : '';
}

export function goalHtml(s: GameState): string {
  ensureCss();
  const g = familyGoal(s);
  const p = goalProgress(s);
  const adult = canSetGoal(s, s.activeId);
  if (!g || !p) {
    if (!adult) return '';
    const picks = (Object.keys(GOALS) as GoalKind[])
      .map((k) => `<button type="button" data-fm="goal" data-op="set" data-kind="${k}" aria-label="${L(NAME[k][0], NAME[k][1])}">${GOALS[k].icon}</button>`)
      .join('');
    return `<div class="tf-goal" id="tf-goal"><div class="tf-goal-top"><b>🎯 ${L('На что копим?', 'What do we save for?')}</b>${picks}</div></div>`;
  }
  const icon = GOALS[g.kind].icon;
  const ctl = adult
    ? `<button type="button" data-fm="goal" data-op="adjust" data-delta="-10">−10</button><button type="button" data-fm="goal" data-op="adjust" data-delta="10">+10</button><button type="button" data-fm="goal" data-op="clear" aria-label="${L('убрать цель', 'clear goal')}">✕</button>`
    : '';
  const label = p.done ? L(`Накопили ${NAME[g.kind][0]}! 🎉`, `Saved up ${NAME[g.kind][1]}! 🎉`) : L(`Копим ${NAME[g.kind][0]}`, `Saving ${NAME[g.kind][1]}`);
  return `<div class="tf-goal${p.done ? ' done' : ''}" id="tf-goal" data-share="${p.share.toFixed(3)}">
    <div class="tf-goal-top"><b>${icon} ${label} · ${Math.min(p.have, p.target)}/${p.target} 🪙</b>${ctl}</div>
    <div class="tf-goal-bar"><i style="width:${Math.round(p.share * 100)}%"></i></div></div>`;
}

export function goalClick(el: HTMLElement, g: Game): void {
  const op = el.dataset.op;
  const cmd =
    op === 'set'
      ? { type: 'familyGoal' as const, op: 'set' as const, kind: el.dataset.kind as GoalKind }
      : op === 'adjust'
        ? { type: 'familyGoal' as const, op: 'adjust' as const, delta: Number(el.dataset.delta) || 0 }
        : { type: 'familyGoal' as const, op: 'clear' as const };
  g.command(cmd);
}

let prev: string | null = null; // null until the first look, so a goal already full at load does not cheer
/** One cheer on this phone when the bar fills (called from the chip update; it only compares). */
export function goalCheer(s: GameState): void {
  const g = familyGoal(s);
  const p = goalProgress(s);
  const key = g && p?.done ? `${g.kind}:${g.target}` : '';
  if (prev !== null && key && key !== prev) localToast(L(`Накопили! ${GOALS[g!.kind].icon} 🎉`, `Saved up! ${GOALS[g!.kind].icon} 🎉`), 3500);
  prev = key;
}
