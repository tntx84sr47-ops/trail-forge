/**
 * WORLD WQ3 H8 — cart towing: hitch with the existing 'hitchCart', ride off: the cart trails at shaft distance behind
 * the horse and the placed cart build (what is drawn) moves with it; in a turn the cart lags (no snap, it never jumps
 * more than the horse moved); 'cartUnhitch' away from the cart is refused, next to it frees the horse and the cart
 * then stays put; position survives a save.
 */
import { describe, expect, it } from 'vitest';
import { createGame } from '../shared/index.ts';
import { decodeSaveCode, serializeState } from '../shared/save.ts';
import { CART_TOW } from '../shared/world/cart-tow.ts';

function setup() {
  const g = createGame({ seed: 42, mapId: 'moontrail' } as never);
  const st = g.state;
  const p = st.player.position;
  const cx = p.x + 6, cz = p.z;
  st.builds.push({ uid: 'bcart', id: 'cart', mat: 'wood', x: cx, y: g.heightAt(cx, cz) + 0.6, z: cz, rot: 0 } as never);
  st.cart = { id: 'bcart', x: cx, y: g.heightAt(cx, cz), z: cz, yaw: 0, hitchedHorseId: null };
  const h = st.horses[0]!;
  h.tamed = true;
  h.x = cx + 3;
  h.z = cz;
  h.yaw = Math.PI / 2; // facing +x, away from the cart
  return { g, st, h };
}

/** Ride: the player (mounted) moves; the mounted horse takes the player's place every tick. */
function ride(g: ReturnType<typeof createGame>, path: { x: number; z: number; yaw: number }[], each?: () => void) {
  const st = g.state;
  for (const q of path) {
    st.player.position.x = q.x;
    st.player.position.z = q.z;
    st.player.position.y = g.heightAt(q.x, q.z) + 1;
    st.player.yaw = q.yaw;
    g.tick(1 / 30);
    each?.();
  }
}

describe('WQ3 H8 cart towing', () => {
  it('hitched: trails behind at shaft distance, the drawn build follows, lags in a turn without jumps', () => {
    const { g, st, h } = setup();
    st.player.position.x = h.x;
    st.player.position.z = h.z;
    expect(g.command({ type: 'hitchCart' } as never)).not.toBe(false);
    expect(st.cart!.hitchedHorseId).toBe(h.id);
    h.mounted = true;
    st.player.mounted = true;
    const path: { x: number; z: number; yaw: number }[] = [];
    let x = h.x, z = h.z;
    for (let i = 0; i < 120; i++) path.push({ x: (x += 0.15), z, yaw: Math.PI / 2 }); // 18 m east
    let prev = { x: st.cart!.x, z: st.cart!.z };
    let maxJump = 0;
    ride(g, path, () => {
      maxJump = Math.max(maxJump, Math.hypot(st.cart!.x - prev.x, st.cart!.z - prev.z));
      prev = { x: st.cart!.x, z: st.cart!.z };
    });
    const behind = CART_TOW.hitchBack + CART_TOW.shaft - CART_TOW.centreAhead;
    const hh = st.horses.find((q) => q.id === h.id)!;
    expect(Math.hypot(st.cart!.x - hh.x, st.cart!.z - hh.z)).toBeCloseTo(behind, 1);
    expect(st.cart!.x).toBeLessThan(hh.x);
    const b = st.builds.find((q) => q.uid === 'bcart')!;
    expect([b.x, b.z]).toEqual([st.cart!.x, st.cart!.z]);
    // a quarter turn to the north (-z): the cart's heading lags the horse's, then follows
    const turn: { x: number; z: number; yaw: number }[] = [];
    // a horse turns gradually: a 3 m radius arc, heading east → north (yaw π/2 → π)
    for (let i = 1; i <= 20; i++) {
      const a = (i / 20) * (Math.PI / 2);
      turn.push({ x: x + Math.sin(a) * 3, z: z - (1 - Math.cos(a)) * 3, yaw: Math.PI / 2 + a });
    }
    x += 3;
    z -= 3;
    ride(g, turn.slice(0, 12), () => {
      maxJump = Math.max(maxJump, Math.hypot(st.cart!.x - prev.x, st.cart!.z - prev.z));
      prev = { x: st.cart!.x, z: st.cart!.z };
    });
    expect(Math.abs(st.cart!.yaw - Math.PI)).toBeGreaterThan(0.6); // the horse already faces north, the cart still lags
    ride(g, turn.slice(12), () => {
      maxJump = Math.max(maxJump, Math.hypot(st.cart!.x - prev.x, st.cart!.z - prev.z));
      prev = { x: st.cart!.x, z: st.cart!.z };
    });
    for (let i = 0; i < 100; i++) turn.push({ x, z: (z -= 0.15), yaw: Math.PI });
    ride(g, turn.slice(20));
    expect(Math.abs(Math.atan2(Math.sin(st.cart!.yaw - Math.PI), Math.cos(st.cart!.yaw - Math.PI)))).toBeLessThan(0.1);
    expect(maxJump).toBeLessThan(0.4);
    expect(decodeSaveCode(serializeState(st))).toContain(`"x":${st.cart!.x}`);
  });

  it('unhitch: refused far away, then frees the horse and the cart stays', () => {
    const { g, st, h } = setup();
    st.player.position.x = h.x;
    st.player.position.z = h.z;
    g.command({ type: 'hitchCart' } as never);
    st.player.position.x += 40;
    expect(g.command({ type: 'cartUnhitch' })).toBe(false);
    expect(st.cart!.hitchedHorseId).toBe(h.id);
    st.player.position.x = st.cart!.x + 2;
    st.player.position.z = st.cart!.z;
    expect(g.command({ type: 'cartUnhitch' })).toBe(true);
    expect(st.cart!.hitchedHorseId).toBeNull();
    const at = { x: st.cart!.x, z: st.cart!.z };
    h.x += 30;
    for (let i = 0; i < 30; i++) g.tick(1 / 30);
    expect(Math.hypot(st.cart!.x - at.x, st.cart!.z - at.z)).toBeLessThan(0.01);
  });
});
