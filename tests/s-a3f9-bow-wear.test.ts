/* S-a3f9d80 — a crafted bow wears by 1 per loosed arrow; broken = no shot in Classic / Hardcore (the «tool broken» toast the
   COMBAT repair line listens to); Family still shoots. A refused draw (too short) spends nothing. */
import { describe, expect, it } from 'vitest';
import { createGame } from '../shared/index.ts';
import type { GameEvent, GameState, InvStack, Projectile } from '../shared/types.ts';
import { brokenThrowLine, brokenThrowTool } from '../client/src/combat/broken-throw.ts';

function game(mode: 'family' | 'classic' | 'hardcore', dur: number) {
  const g = createGame({ seed: 11 });
  if (mode !== 'family') g.command({ type: 'setFamily', on: false });
  else g.state.familyMode = true;
  if (mode === 'hardcore') {
    g.state.parental.hardcoreUnlocked = true;
    (g.state as GameState & { hardcore?: boolean }).hardcore = true;
  }
  g.state.inventory.push({ id: 'bow', qty: 1, eq: 1, uid: 'qa-bow', g: 0, dur } as InvStack);
  g.state.hotbar[g.state.hotbarIndex] = 'bow' as never;
  for (const id of ['arrow', 'blunt_arrow']) g.state.inventory.push({ id, qty: 30 } as never);
  g.drainEvents();
  return g;
}
const bowRow = (g: ReturnType<typeof game>) => g.state.inventory.find((r) => r.uid === 'qa-bow')!;
function shoot(g: ReturnType<typeof game>, t = 1) {
  g.command({ type: 'aim', on: true });
  for (let s = 0; s < t - 1e-9; s += 0.05) g.tick(0.05);
  g.drainEvents();
  const ids = new Set(g.state.projectiles.map((q) => q.id));
  g.command({ type: 'fire' });
  g.command({ type: 'aim', on: false });
  const ev = g.drainEvents() as GameEvent[];
  for (let s = 0; s < 3; s += 0.05) g.tick(0.05); // the reload
  return { shot: g.state.projectiles.some((q: Projectile) => !ids.has(q.id)) || ev.some((e) => e.type === 'fx'), ev };
}

describe('S-a3f9d80 bow wear', () => {
  for (const mode of ['classic', 'hardcore'] as const) {
    it(`${mode}: a loosed arrow wears the bow by 1; a too-short draw spends nothing`, () => {
      const g = game(mode, 50);
      expect(shoot(g).shot).toBe(true);
      expect(bowRow(g).dur).toBe(49);
      shoot(g, 0.1);
      expect(bowRow(g).dur).toBe(49);
    });

    it(`${mode}: a broken bow does not shoot; the toast names the bow; the item stays`, () => {
      const g = game(mode, 0);
      const arrows = g.state.inventory.filter((r) => r.id === 'arrow' || r.id === 'blunt_arrow').reduce((n, r) => n + (r.qty ?? 1), 0);
      const { ev } = shoot(g);
      const toast = ev.find((e) => e.type === 'toast' && e.key === 'toast.tool_broken')!;
      expect(toast).toBeTruthy();
      expect(brokenThrowTool(toast)).toBe('bow');
      expect(g.state.inventory.filter((r) => r.id === 'arrow' || r.id === 'blunt_arrow').reduce((n, r) => n + (r.qty ?? 1), 0)).toBe(arrows);
      expect(bowRow(g)).toBeTruthy();
    });
  }

  it('family: a broken bow still shoots and does not wear below 0', () => {
    const g = game('family', 0);
    const { ev } = shoot(g);
    expect(ev.some((e) => e.type === 'toast' && e.key === 'toast.tool_broken')).toBe(false);
    expect(bowRow(g).dur).toBe(0);
  });

  it('the repair line names the bow and the crossbow (RU / EN)', () => {
    expect(brokenThrowLine('bow', true)).toMatch(/^Лук сломан/);
    expect(brokenThrowLine('bow', false)).toMatch(/^The bow is broken/);
    expect(brokenThrowLine('crossbow', true)).toMatch(/^Арбалет сломан/);
    expect(brokenThrowLine('crossbow', false)).toMatch(/^The crossbow is broken/);
  });
});
