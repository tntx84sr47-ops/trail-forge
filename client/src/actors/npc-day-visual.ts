/**
 * What a villager's face and clip do, on top of the simulation.
 * Work, market, home and sleep already live in the day errands (taskTargetId).
 * This only chooses the visible clip, the blink, and who they look at.
 * Pure: no three.js.
 */
export type FaceMood = 'calm' | 'talk' | 'sleep' | 'shelter';

export function faceMood(clip: string, weather: string, target = ''): FaceMood {
  if (clip === 'sleep') return 'sleep';
  if (clip === 'talk') return 'talk';
  if (target.startsWith('day:eaves') || ((weather === 'rain' || weather === 'storm') && (clip === 'idle' || clip === 'sit'))) return 'shelter';
  return 'calm';
}

/** 0 open, 1 shut. Sleep stays shut. Talk blinks a little faster. Rain squints. */
export function blinkShut(nowMs: number, mood: FaceMood): number {
  if (mood === 'sleep') return 1;
  const period = mood === 'talk' ? 2800 : 4200;
  const u = (nowMs % period) / 1000;
  const start = mood === 'talk' ? 2.2 : 3.6;
  const shut = u > start && u < start + 0.25 ? Math.sin(((u - start) / 0.25) * Math.PI) : 0;
  return mood === 'shelter' ? Math.max(shut, 0.42) : shut;
}

/** A small nod while speaking. Sleep lets the head drop. Radians. */
export function talkNod(t: number, mood: FaceMood): number {
  return mood === 'talk' ? Math.sin(t * 3.1) * 0.12 : mood === 'sleep' ? 0.45 : 0;
}

/**
 * Which mocap clip to show. Walking is never interrupted.
 * `peer` is another idle villager standing close (they talk to each other).
 * Sleep has no clip of its own: the caller plays idle and shuts the eyes.
 */
export function visibleClip(anim: string, dayClip: string, peer: boolean, weather: string): 'idle' | 'walk' | 'run' | 'talk' | 'sleep' {
  if (anim === 'run' || anim === 'sprint') return 'run';
  if (anim === 'walk' || anim === 'carry') return 'walk';
  if (anim === 'talk' || dayClip === 'talk') return 'talk';
  if (dayClip === 'sleep') return 'sleep';
  if (weather === 'rain' || weather === 'storm') return 'idle';
  if (peer && (anim === 'idle' || anim === '') && (dayClip === 'idle' || dayClip === 'sit')) return 'talk';
  return 'idle';
}

export interface Person {
  id: string;
  x: number;
  z: number;
  yaw: number;
  clip: string;
}

/** Two idle people within `metres` face each other. The lower id speaks. Deterministic. */
export function conversation(
  self: Person,
  others: readonly Person[],
  metres = 2.8,
): { peer: string; yaw: number; speaks: boolean } | null {
  if (self.clip !== 'idle') return null;
  let best: Person | null = null;
  let bestD = metres;
  for (const o of others) {
    if (o.id === self.id || o.clip !== 'idle') continue;
    const d = Math.hypot(o.x - self.x, o.z - self.z);
    if (d < bestD || (d === bestD && best && o.id < best.id)) {
      best = o;
      bestD = d;
    }
  }
  if (!best || bestD < 0.4) return null;
  return {
    peer: best.id,
    yaw: Math.atan2(best.x - self.x, best.z - self.z) - self.yaw,
    speaks: self.id < best.id,
  };
}
