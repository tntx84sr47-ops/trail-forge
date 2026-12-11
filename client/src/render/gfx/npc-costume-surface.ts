/** Low-frequency vertex shading and shallow curvature for existing garment panels.
 * This is not a texture, fabric simulation, or a new material/draw call. Coordinates
 * are in the costume's unscaled torso frame, metres. Detail pieces use the same
 * curvature as the fabric beneath them. */
export function costumeDrape(x: number, z: number): number {
  const u = Math.min(1, Math.abs(x) / .2);
  return z - Math.sign(z) * .012 * u * u;
}
export function costumeShade(x: number, y: number, z: number, worn: boolean): number {
  const fold = Math.cos(x * 38 + Math.sin(y * 13) * .45);
  const crease = .5 + .5 * Math.cos(y * 19 + x * 11);
  const hem = Math.max(0, Math.min(1, (.26 - y) / .18));
  const shoulder = Math.max(0, Math.min(1, (y - .36) / .22));
  const front = z >= 0 ? 1 : .55;
  return Math.max(.79, Math.min(1.07, .98 + fold * .035 + crease * .022 + shoulder * .018
    - (worn ? hem * .10 + front * crease * .028 : hem * .025)));
}
