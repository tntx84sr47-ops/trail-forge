/**
 * LEAD (owner 2026-12-10: "integrate everything ChatGPT made"): ChatGPT's MARINE-16 rowboat / cargo ferry art (render/gfx/marine16-*: lofted hull,
 * thwarts, oar pose by the rower, one InstancedMesh per kind and LOD) wrapped round the real BoatView by its own A/B wrapper. The wrapper keeps the
 * legacy view (piers, anything it cannot cover) and hides only the old hull and oars of boats it draws; any failure restores the legacy boats.
 * Default ON in the guarded mode (`marine18guard`: a boat with a cart, horses, led animals, a passenger or riders keeps its legacy look until the
 * seat/cargo fit of the new art is verified). Off with ?marine16=0.
 */
import { BoatView } from './boats-mesh';
import { createMarine16BoatView } from '../gfx/marine16-ab.mjs';

export function makeBoatView(readCamera: () => { x: number; z: number }): BoatView {
  const q = typeof location === 'undefined' ? '' : location.search;
  const off = /[?&]marine16=0/.test(q);
  const search = off ? q : `${q}${q.includes('?') ? '&' : '?'}marine16=1&marine18guard=1`;
  return createMarine16BoatView(BoatView as never, search, readCamera) as unknown as BoatView;
}
