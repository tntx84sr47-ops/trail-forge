/** Presentation signals only; never changes gameplay action, joints or props. */
const effort = new Set(['run','sprint','swim','work','build','swing_axe','chop','swing_pick','mine','hammer','harvest','use_tool','fight','help','carry']);
const focused = new Set(['craft','interact','aim_dart','throw_lasso','throw_net','crouch','ride_horse','talk']);
const limit = (v, max) => Number.isFinite(v) ? Math.max(0,Math.min(max,v)) : 0;
export function heroLiveAction(anim, speed, rightProp, leftProp) {
  const motion = limit(speed, 9);
  const mode = effort.has(anim) ? 'effort' : focused.has(anim) ? 'focused' : 'quiet';
  // Modest curl only for an actually mounted prop, not guessed second-hand
  // contact. Exact finger-to-handle alignment remains the contact owner's job.
  const grip = mode === 'effort' ? .54 : mode === 'focused' ? .43 : .34;
  return {mode, speed: motion, grip: {left: leftProp ? grip : 0, right: rightProp ? grip : 0}};
}
export function wantsLiveAction(search) {
  return new URLSearchParams(search).get('heromotion') === '1';
}

/** Is there a visible renderable mesh below the held-item socket?
 * A visible empty Group or a hidden nested mesh is not a held prop.
 * Deliberately socket-local: first-person body hiding or camera culling must
 * not release a logically held item before the next third-person frame. */
export function hasVisibleHeldMesh(node) {
  if (!node || !node.visible) return false;
  if (node.isMesh) {
    const materials = node.material;
    if (Array.isArray(materials) ? materials.some(m => m && m.visible !== false) : materials && materials.visible !== false) return true;
  }
  for (const child of node.children) if (hasVisibleHeldMesh(child)) return true;
  return false;
}
