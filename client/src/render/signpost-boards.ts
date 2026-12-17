/**
 * WORLD W145 SIGNPOST-NAMES — what the fast-travel signposts' arrow boards say (pure, no three). Each post (camp and
 * every village, shared/travel.ts signposts) points up to three boards at the nearest other posts (the W19 wood in
 * signposts.ts); this names each board's destination and its distance in a straight line, rounded the way a carved sign
 * would be: «Lakeside 140 m» / «Озёрная 140 м», and past a kilometre «Ridge 1.2 km» / «Хребет 1,2 км».
 */
import { signposts, type GameState } from '@shared/index.ts';

export interface SignpostBoard {
  /** the destination post, its name and distance (m), and the board's yaw (atan2(dx, dz), +z toward the destination) */
  to: string;
  name: { ru: string; en: string };
  m: number;
  yaw: number;
}
export interface SignpostArms { id: string; x: number; z: number; boards: SignpostBoard[] }

/** At most this many boards per post (the W19 post's three heights). */
export const SIGNPOST_BOARDS = 3;

/** Every post and its boards, nearest destination at the top (the same order as the wood). */
export function signpostBoards(state: GameState): SignpostArms[] {
  const posts = signposts(state);
  return posts.map((s) => ({
    id: s.id, x: s.x, z: s.z,
    boards: posts.filter((o) => o.id !== s.id)
      .map((o) => ({ to: o.id, name: o.name, m: Math.hypot(o.x - s.x, o.z - s.z), yaw: Math.atan2(o.x - s.x, o.z - s.z) }))
      .sort((a, b) => a.m - b.m)
      .slice(0, SIGNPOST_BOARDS),
  }));
}

/** A board's words in the player's language: tens of metres, or kilometres to one decimal past 1000 m. */
export function boardText(b: Pick<SignpostBoard, 'name' | 'm'>, ru: boolean): string {
  const name = ru ? b.name.ru : b.name.en;
  if (b.m >= 995) {
    const km = (Math.round(b.m / 100) / 10).toFixed(1);
    return ru ? `${name} ${km.replace('.', ',')} км` : `${name} ${km} km`;
  }
  const m = Math.max(10, Math.round(b.m / 10) * 10);
  return `${name} ${m} ${ru ? 'м' : 'm'}`;
}
