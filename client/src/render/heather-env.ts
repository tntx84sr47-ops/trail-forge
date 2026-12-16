/**
 * GFX-HEATHER: the ground rules of the moor (pure, no three.js; render/heather.ts and the tests use it): GFX-CRAGS' v2
 * ground (height, okGround with the villages, wood density, the camp, every lane's keep circles and the gatherable
 * nodes), and clear of the tarns (water and shore) and of the crags' and erratics' rock.
 */
import type { GameState } from '@shared/types.ts';
import { cragEnv } from './crags-env.ts';
import { cellCrags, cellErratics, CRAGS, type Outcrop } from './crags-model.ts';
import type { MoorEnv } from './heather-model.ts';
import { tarnEnv } from './tarns-env.ts';
import { TARN, tarns } from './tarns-model.ts';

export function moorEnv(st: GameState): MoorEnv | null {
  const ce = cragEnv(st);
  if (!ce) return null;
  const te = tarnEnv(st);
  const pools = te ? tarns(te, st.seed).map((t) => ({ x: t.x, z: t.z, r: Math.max(...t.radii) + TARN.shore + 0.8 })) : [];
  const rock = new Map<string, Outcrop[]>();
  const C = CRAGS.cell;
  const rocksOf = (cx: number, cz: number): Outcrop[] => {
    const k = `${cx},${cz}`;
    let r = rock.get(k);
    if (!r) {
      if (rock.size > 3000) rock.clear();
      r = [...cellCrags(ce, st.seed, cx, cz), ...cellErratics(ce, st.seed, cx, cz)];
      rock.set(k, r);
    }
    return r;
  };
  return {
    height: ce.height,
    ok: ce.ok,
    density: ce.density,
    camp: ce.camp,
    keep: ce.keep,
    clear: (x, z) => {
      if (pools.some((p) => Math.hypot(p.x - x, p.z - z) < p.r)) return false;
      const cx = Math.floor(x / C), cz = Math.floor(z / C);
      for (let i = cx - 1; i <= cx + 1; i++) for (let j = cz - 1; j <= cz + 1; j++) {
        for (const o of rocksOf(i, j)) if (Math.hypot(o.x - x, o.z - z) < o.r + 0.5) return false;
      }
      return true;
    },
  };
}
