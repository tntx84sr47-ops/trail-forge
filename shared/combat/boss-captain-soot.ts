/**
 * Captain Soot (lighthouse walls, ch14): "chase on walls; 3 net catches finish it (stagger ×3)".
 * Every net catch counts; the third one finishes the chase whatever the bar says (Family: he gives up, calmed;
 * Hardcore: defeated, then the quest asks spare/fight). From phase 2 he runs to the next wall post between
 * attacks, so the family has to corner him.
 * CQ2-e: a grounded person — sabre sweep, step lunge and a weighted net he throws up to 7 m from phase 1 (light: 14
 * fatigue / 6 health; it tangles more than it hurts). Nets on both sides. Soot in the Murk (boss-soot-murk.ts) keeps the
 * light rescue; they no longer share an attack list.
 * CQ2-e2: the net tangles — where it lands a net patch lies NET_TANGLE_SEC and halves walking speed (the web/slime patch
 * rule in tactics.ts), in every mode; in Family it only slows, never harms.
 */
import { mem, num, ring, type BossMechanic } from './boss-kit.ts';
import type { BossState } from './bosses.ts';
import { addPatch } from './tactics.ts';

export const SOOT_NETS = 3;
export const NET_TANGLE_SEC = 2.5;
export const sootPosts = (home: { x: number; z: number }) => ring(home, 4, 11, Math.PI / 4);
const sootNets = (b: BossState) => b.nets ?? 0;

export const captainSoot: BossMechanic = {
  summary: 'Corner him on the walls: three net catches finish the chase.',
  tick(c, dt) {
    // Phase 2+: after each attack (mode recover) he dashes to the next wall post.
    if (c.b.phase < 2 || c.b.mode !== 'recover') return;
    const posts = sootPosts(c.b.home);
    const m = mem(c.b);
    const k = Math.floor(num(c.b, 'post')) % posts.length;
    const p = posts[k]!;
    const dx = p.x - c.b.x;
    const dz = p.z - c.b.z;
    const d = Math.hypot(dx, dz);
    if (d < 0.6) {
      m.post = (k + 1) % posts.length;
      return;
    }
    const s = Math.min(d, c.def.walk * 1.6 * dt);
    c.b.x += (dx / d) * s;
    c.b.z += (dz / d) * s;
    c.b.yaw = Math.atan2(dx, dz);
    c.b.y = c.env.heightAt(c.b.x, c.b.z);
  },
  strike(c, a) {
    if (a.id === 'net_cast' && c.b.aim) addPatch(c.state, c.b.aim.x, c.b.aim.z, 'net', NET_TANGLE_SEC);
    return 1;
  },
  hurt(c, how, amount) {
    if (how !== 'net') return amount;
    c.b.nets = sootNets(c.b) + 1;
    return c.b.nets >= SOOT_NETS ? Math.max(amount, c.b.bar) : amount;
  },
  stations: (b) => sootPosts(b.home).map((p, i) => ({ kind: 'net_mark', x: p.x, z: p.z, q: Math.min(1, sootNets(b) / SOOT_NETS), on: i < sootNets(b) })),
};
