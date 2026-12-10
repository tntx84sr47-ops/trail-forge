// ==== LEAD: ChatGPT regional crossings/stables art adapters (gfx/regional-crossings); ?crossart=0 keeps the plain boxes ====
import * as THREE from 'three';
import { pastureArt, hitchingRailArt, type FencePoint } from '../gfx/regional-crossings';
import type { RegionArt } from '../gfx/regional-art-builder';

export const crossArtOn = () => typeof location === 'undefined' || !/[?&]crossart=0/.test(location.search);

/** World2 region id -> art palette. */
export function artRegion(id: string | undefined): RegionArt {
  return id === 'forest' || id === 'lake' || id === 'ridge' || id === 'lighthouse' ? id : 'meadow';
}

/** Common attribute set (position/normal/color, non-indexed) so art merges with the plain box parts. */
function plain(g: THREE.BufferGeometry): THREE.BufferGeometry | null {
  const n = g.index ? g.toNonIndexed() : g;
  if (n !== g) g.dispose();
  for (const k of Object.keys(n.attributes)) if (k !== 'position' && k !== 'normal' && k !== 'color') n.deleteAttribute(k);
  if (!n.attributes.position?.count || !n.attributes.color || !n.attributes.normal) { n.dispose(); return null; }
  return n;
}

/** Paddock fence in world space (posts carry world x,y,z), or null. */
export function pastureArtGeometry(posts: readonly FencePoint[], region: RegionArt): THREE.BufferGeometry | null {
  if (!crossArtOn()) return null;
  try { return plain(pastureArt(posts, region, 'near')); } catch { return null; }
}

/** Hitching rail + trough in world space, centred at (x,z) on the ground, facing along yaw (local +z). */
export function hitchingRailGeometry(x: number, y: number, z: number, yaw: number, region: RegionArt): THREE.BufferGeometry | null {
  if (!crossArtOn()) return null;
  try {
    const g = plain(hitchingRailArt(region, 3.6));
    if (!g) return null;
    g.rotateY(yaw);
    g.translate(x, y, z);
    return g;
  } catch { return null; }
}
