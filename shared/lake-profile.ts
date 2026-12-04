import { noise2, type HeightContext } from './terrain.ts';

/** REVIEW ONLY: new-world lake bed profile, not an automatic migration.
 *  The existing water surface, camp, anchors and all land outside the lake disc are unchanged.
 *  This is not river/sea hydrology. Caller must version persisted worlds before using it.
 */
export function repairV2Lake(base: HeightContext, seed: number): HeightContext {
  if (base.lakeRadius !== 92) throw new Error('Lake profile requires a 92m authored disc');
  const heightAt = (x: number, z: number): number => {
    const r = Math.hypot(x-base.lake.x,z-base.lake.z);
    if (r >= base.lakeRadius) return base.heightAt(x,z);
    const depth = r <= 64 ? 4.8-3.4*(r/64)**2 : 1.4-(r-64)*.11666666666666667;
    const ripple = (noise2(x*.032,z*.032,seed+115)-.5)*.28;
    const target = base.waterLevel-depth+ripple;
    const blend = Math.max(0,Math.min(1,(r-74)/(base.lakeRadius-74)));
    const t = blend*blend*(3-2*blend);
    return target*(1-t)+base.heightAt(x,z)*t;
  };
  return {...base,heightAt,lake:{...base.lake,y:heightAt(base.lake.x,base.lake.z)+.2}};
}
