/** Yaw basis for Trail Frontier (Y-up).
 * forward = (sin yaw, cos yaw) on XZ
 * right (screen-right) = forward × up = (−cos yaw, sin yaw) on XZ
 */

export function forwardOf(yaw: number): { x: number; z: number } {
  return { x: Math.sin(yaw), z: Math.cos(yaw) };
}

export function rightOf(yaw: number): { x: number; z: number } {
  return { x: -Math.cos(yaw), z: Math.sin(yaw) };
}

/** Camera-relative wish: +ix = screen/stick right, +iz = forward. */
export function wishFromInput(yaw: number, ix: number, iz: number): { x: number; z: number } {
  const { x: fx, z: fz } = forwardOf(yaw);
  const { x: rx, z: rz } = rightOf(yaw);
  return { x: rx * ix + fx * iz, z: rz * ix + fz * iz };
}

export function offsetAlong(yaw: number, forward: number, right: number): { x: number; z: number } {
  const f = forwardOf(yaw);
  const r = rightOf(yaw);
  return { x: f.x * forward + r.x * right, z: f.z * forward + r.z * right };
}
