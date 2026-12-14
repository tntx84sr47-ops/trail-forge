/**
 * GFX-LIGHTHOUSE — pure rules (no three.js): where the Warm Coast lighthouse stands, when its lamp burns, where its beams
 * point and when a viewer sees the flash. render/lighthouse.ts builds and draws it.
 *
 * The region card promises «the lighthouse beam» and world-map.json has the POI `surf_lighthouse` where chapter 14's surf
 * lantern stands, but no tower existed. The tower stands a few metres from that story lantern, on the side where the ground
 * falls away (toward the shore), with its door facing back toward the lantern.
 */

/** The story lantern next to which the tower stands (world-map.json lanterns[].id) and the map it belongs to. */
export const LANTERN_ID = 'surf';
export const LANTERN_SIGNAL = 'lantern:surf';
export const MAP_ID = 'florida';
/** Tower centre this far from the lantern (m): clear of the lantern art (~2 m) and its quest radius (7 m). */
export const OFFSET_M = 13;
/** Tower height to the top of the dome (m) and lamp height (m). */
export const TOWER_H = 23.3;
export const LAMP_Y = 19.1;
/** One full turn of the beams (s): real coastal lights rotate every 5–30 s. */
export const PERIOD_S = 10;
/** Beam length (m) and the downward tilt toward the sea (rad). */
export const BEAM_LEN = 170;
export const BEAM_TILT = 0.035;
/** Built within this distance of the player (m), dropped beyond DROP_M. The coast is flat: it should be seen from far. */
export const BUILD_M = 1400;
export const DROP_M = 1600;

export const lighthouseOn = (search: string): boolean => new URLSearchParams(search).get('lighthouse') !== '0';

export interface Site { x: number; y: number; z: number; /** door direction (rad, atan2(dx, dz) toward the lantern) */ face: number }

/** Tower site: OFFSET_M from the lantern toward the lowest ground of 8 directions sampled 30 m out (the shore side). */
export function towerSite(lantern: { x: number; z: number }, heightAt: (x: number, z: number) => number): Site {
  let best = 0;
  let bestH = Infinity;
  for (let k = 0; k < 8; k++) {
    const a = (k * Math.PI) / 4;
    const h = heightAt(lantern.x + Math.sin(a) * 30, lantern.z + Math.cos(a) * 30);
    if (h < bestH - 1e-9) { bestH = h; best = a; }
  }
  const x = lantern.x + Math.sin(best) * OFFSET_M;
  const z = lantern.z + Math.cos(best) * OFFSET_M;
  // stand on the highest corner of the footprint (r 3.4 m) so the plinth never floats on a slope
  let y = heightAt(x, z);
  for (let k = 0; k < 6; k++) { const a = (k * Math.PI) / 3; y = Math.min(y, heightAt(x + Math.sin(a) * 3.4, z + Math.cos(a) * 3.4)); }
  return { x, y, z, face: Math.atan2(lantern.x - x, lantern.z - z) };
}

/** Sun height factor exactly as sky.ts computes it (0 at night, 1 at noon). */
export const dayFactor = (timeOfDay: number): number => Math.max(0, Math.sin((timeOfDay - 0.25) * Math.PI * 2));

/** Lamp strength 0..1: lit from dusk to dawn, and by day in fog, rain or a storm (lights are switched on in poor visibility). */
export function lampTarget(timeOfDay: number, weather: string): number {
  const dark = Math.max(0, Math.min(1, (0.22 - dayFactor(timeOfDay)) / 0.16));
  const murk = weather === 'fog' ? 1 : weather === 'storm' ? 0.9 : weather === 'rain' ? 0.6 : 0;
  return Math.max(dark, murk);
}
export const easeLamp = (cur: number, target: number, dt: number): number => cur + (target - cur) * (1 - Math.exp(-Math.max(0, dt) / 3));

/** Beam yaw (rad) at time t (s): one turn every PERIOD_S, two beams opposite each other. */
export const beamYaw = (t: number): number => (((t / PERIOD_S) % 1) + 1) % 1 * Math.PI * 2;

/** Flash 0..1 seen by a viewer at azimuth `viewYaw` (atan2(dx, dz) from the tower to the viewer): sharp when a beam sweeps past. */
export function flashAt(beam: number, viewYaw: number): number {
  const c = Math.abs(Math.cos(beam - viewYaw)); // either beam
  return Math.pow(c, 60);
}

/** Stripe colour band (0 = white, 1 = red) for a height on the shaft: five 3.2 m bands from the plinth, white-red-white-red-white. */
export const SHAFT_FROM = 1.2;
export const BAND_H = 3.2;
export const BANDS = 5;
export const bandAt = (y: number): 0 | 1 => ((Math.floor((y - SHAFT_FROM) / BAND_H) % 2) === 0 ? 0 : 1);
