/** Review only: authored head currently supports one near-detail male crop, no beard.
 * Do not change defaults, creator choices, or authoritative age. */
export function wantsAuthoredLiveHead(search, look, lite) {
  return !lite && new URLSearchParams(search).get('herohead') === 'authored' &&
    look.gender === 'male' && look.hairStyle === 'short' && look.beard === 'none';
}
