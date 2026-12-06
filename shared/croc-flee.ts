/**
 * Crocodiles and alligators never run away across dry land like a rabbit: after a bite (or a scare from a stone, a
 * predator, a capture) they dash the few metres to the water, slip in (low, only the back showing) and swim away from the shore. When the person is far
 * again they come back to their sunning spot on the shore fringe. Pure step function, used by createGame.
 * Owner request 2026-12-06.
 */
export interface CrocLike {
  x: number;
  y: number;
  z: number;
  yaw: number;
  anim: string;
  fear: number;
  /** Reused as the hide timer while it is in the water. */
  retreatT?: number;
}

export const CROC_RETURN_R = 26; // and it comes back once the person is this far
const DASH_SPEED = 3.2; // short burst over the bank
const SWIM_SPEED = 1.7;
const SHORE_R = 94; // sunning ring radius (matches the spawn / idle ring in create-game)

export interface CrocEnv {
  lake: { x: number; z: number };
  lakeRadius: number;
  waterLevel: number;
  heightAt: (x: number, z: number) => number;
  /** WORLD: the real shoreline radius in direction `ang` (atan2(dz, dx)); absent = the old fixed ring. */
  shoreAt?: (env: CrocEnv, ang: number) => number;
}

/** fear >= 1: fleeing / hiding in the water. fear = HOME: wading and walking back to the sunning ring. 0: calm. */
const FLEE = 1;
const HOME = 0.5;
const WALK_HOME = 0.8;
const HIDE_SEC = 14; // it stays under at least this long even if the person backs off

/** Is this spot real water (the surface is clearly above the ground)? */
export function crocInWater(a: CrocLike, env: CrocEnv): boolean {
  return Math.hypot(a.x - env.lake.x, a.z - env.lake.z) < env.lakeRadius && env.waterLevel - env.heightAt(a.x, a.z) > 0.4;
}

function face(a: CrocLike, dx: number, dz: number): void {
  a.yaw = Math.atan2(dx, dz); // the game moves an animal by (sin yaw, cos yaw)
}

/**
 * Returns true when this step handled the animal (fleeing, hiding or going home); false = let the normal
 * lounging-on-the-shore / biting code run.
 */
export function stepCroc(a: CrocLike, px: number, pz: number, dt: number, env: CrocEnv): boolean {
  if (a.fear <= 0) return false;
  const d = Math.hypot(a.x - px, a.z - pz);
  const toLakeX = env.lake.x - a.x;
  const toLakeZ = env.lake.z - a.z;
  const rl = Math.hypot(toLakeX, toLakeZ) || 1;
  const wet = crocInWater(a, env);

  if (a.fear === HOME) {
    // going home: walk (never run) back out to the sunning ring
    if (rl >= (env.shoreAt ? env.shoreAt(env, Math.atan2(-toLakeZ, -toLakeX)) + 1 : SHORE_R - 2)) {
      a.fear = 0;
      return false;
    }
    if (d < CROC_RETURN_R) a.fear = FLEE; // the person came back: into the water again
    else {
      face(a, -toLakeX, -toLakeZ);
      a.x -= (toLakeX / rl) * WALK_HOME * dt;
      a.z -= (toLakeZ / rl) * WALK_HOME * dt;
      a.y = wet ? env.waterLevel - 0.35 : env.heightAt(a.x, a.z);
      a.anim = wet ? 'swim' : 'walk';
      return true;
    }
  }

  a.fear = FLEE;
  if (!wet) {
    // dash straight over the bank toward the middle of the lake, whatever the person does (it is committed)
    face(a, toLakeX, toLakeZ);
    a.x += (toLakeX / rl) * DASH_SPEED * dt;
    a.z += (toLakeZ / rl) * DASH_SPEED * dt;
    a.y = env.heightAt(a.x, a.z);
    a.anim = 'run';
    a.retreatT = HIDE_SEC;
    return true;
  }
  // in the water: low, only the back shows
  a.y = env.waterLevel - 0.35;
  a.anim = 'swim';
  a.retreatT = Math.max(0, (a.retreatT ?? 0) - dt);
  if (d > CROC_RETURN_R && a.retreatT <= 0) {
    a.fear = HOME;
    return true;
  }
  if (rl > 14) {
    // swim on toward the deep middle and wait there
    face(a, toLakeX, toLakeZ);
    a.x += (toLakeX / rl) * SWIM_SPEED * dt;
    a.z += (toLakeZ / rl) * SWIM_SPEED * dt;
  }
  return true;
}
