/**
 * Adam on Dad's shoulders. The old placement put the toddler's feet at a fixed 0.35 m above the ground with whatever
 * scale his rig had, so he ended up standing on Dad's head and almost as tall as him (owner screenshot 2026-12-06).
 * This computes it from the two measured heights: the child is half the carrier's height, his hips sit at the
 * carrier's shoulders, and he is shifted a little behind the neck so he does not clip through the head.
 * Pure, so it is unit tested.
 */
export interface CarryFit {
  /** Uniform scale for the child's root (his own natural scale factor × this is applied by the caller). */
  scale: number;
  /** Metres above the carrier's feet for the child's feet. */
  lift: number;
  /** Metres behind the carrier's facing direction. */
  back: number;
}

export const CHILD_TO_CARRIER = 0.5; // a toddler is about half of an adult
export const SHOULDER_FRAC = 0.66; // nest into support-shelf (0.66 with under2 pose — visual hand-under-seat)
export const LEGS_HANG = 0.37; // bent knees: feet hang this fraction of the child's height below his hips — raised seat closes hand↔legs without adduct
/** Metres behind facing as a fraction of carrier height.
 * Pose owns cradle contact now — mild behind-neck seat (keep 0.006; 0.005 did not help legs). */
/** Mild behind-neck seat — 0.015 best torso/legs in sweep; 0.0145 plateau. */
const BACK_FRAC = 0.015;



/**
 * carrierH: standing height of the carrier (m). childPerScale: the child's height when his root scale is 1.
 * carrierBase: where the carrier's lowest point is relative to his origin (m, normally ~0).
 * childFeetPerScale: how far the lowest point of the child is above his root origin at scale 1 (negative = below).
 */
export function carryFit(carrierH: number, childPerScale: number, childFeetPerScale = 0, carrierBase = 0): CarryFit | null {
  // implausible measurements (a model still loading, an empty box) are refused so the caller measures again later
  if (!Number.isFinite(carrierH) || !Number.isFinite(childPerScale)) return null;
  if (carrierH < 1.0 || carrierH > 2.8 || childPerScale < 0.25 || childPerScale > 2.2) return null;
  const childH = carrierH * CHILD_TO_CARRIER;
  return {
    scale: childH / childPerScale,
    // lift is for the child's ROOT: where his feet should be, minus how far his feet are below his root (rig origin)
    lift: carrierBase + carrierH * SHOULDER_FRAC - childH * LEGS_HANG - childFeetPerScale * (childH / childPerScale),
    back: carrierH * BACK_FRAC,
  };
}
