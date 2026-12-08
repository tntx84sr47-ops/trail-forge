/**
 * S-5260b51 — big beasts are heard walking: a touched boar's or gator's footfall plays the existing realistic hoof sound
 * of the ground under it (grass / sand / mud / stone / wood / water — the boss footfall hook, OD-2b) at half volume.
 * Only within HEAVY_R of the player and at most one every HEAVY_GAP s for the whole pack, so a running herd is a soft
 * patter, not a drum roll. No new sound files. Pure: mob-render queues footfalls, boss-render (which knows the water
 * level and the surface) plays them.
 */
export const HEAVY_STEPS: ReadonlySet<string> = new Set(['touched_boar', 'touched_gator']);
export const HEAVY_GAIN = 0.5;
export const HEAVY_R = 18;
export const HEAVY_GAP = 0.15;
export const heavyStepStats = { queued: 0, played: 0 };

export class HeavySteps {
  private cd = 0;
  private q: { x: number; z: number }[] = [];

  /** Once per frame. */
  frame(dt: number): void {
    this.cd = Math.max(0, this.cd - dt);
  }

  /** A foot came down (motion.ts `foot`): queued when it is a big beast, near enough, and not too soon. */
  foot(id: string, x: number, z: number, me: { x: number; z: number }): boolean {
    if (!HEAVY_STEPS.has(id) || this.cd > 0 || Math.hypot(x - me.x, z - me.z) > HEAVY_R) return false;
    this.cd = HEAVY_GAP;
    this.q.push({ x, z });
    heavyStepStats.queued++;
    return true;
  }

  drain(): { x: number; z: number }[] {
    const out = this.q;
    this.q = [];
    return out;
  }
}

/** One per phone. */
export const heavySteps = new HeavySteps();
