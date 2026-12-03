/**
 * Over-the-shoulder aim (PUBG / Rust style). One geometry for the camera (client) and the shot (shared sim):
 * when aiming, the camera sits behind and to the right of the head and looks EXACTLY along the aim direction
 * (yaw, pitch), so the centre dot is the point the projectile is sent through. Without aim the shot leaves the head.
 */
export const ADS_BACK = 2.3;
export const ADS_SHOULDER = 0.75;
export const ADS_UP = 0.4;
export const ADS_FOV = 45;
export const ADS_SENS = 0.5;
export const ADS_PITCH = 1.0;

export interface AimPose {
  yaw: number;
  pitch: number;
  x: number;
  y: number;
  z: number;
  crouching?: boolean;
}

/** Aim direction (unit) from yaw/pitch; pitch > 0 looks down (game convention). */
export function aimDir(yaw: number, pitch: number) {
  const cp = Math.cos(pitch);
  return { x: Math.sin(yaw) * cp, y: -Math.sin(pitch), z: Math.cos(yaw) * cp };
}

/** World position of the aim camera (ads=true) or of the eye the hip shot leaves from. */
export function aimCamera(p: AimPose, ads: boolean) {
  const d = aimDir(p.yaw, p.pitch);
  const hy = p.y + (p.crouching ? 1.15 : 1.55);
  if (!ads) return { x: p.x, y: hy, z: p.z, dir: d };
  const rx = -Math.cos(p.yaw);
  const rz = Math.sin(p.yaw);
  return {
    x: p.x - d.x * ADS_BACK + rx * ADS_SHOULDER,
    y: hy + ADS_UP - d.y * ADS_BACK,
    z: p.z - d.z * ADS_BACK + rz * ADS_SHOULDER,
    dir: d,
  };
}

/** Ranged tools use the shoulder camera and the centre dot all the time (hold Aim to zoom), like a third-person shooter. */
export const RANGED_TOOLS: ReadonlySet<string> = new Set(['dart_rifle', 'net_gun']);
