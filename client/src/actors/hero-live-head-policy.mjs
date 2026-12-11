/** Review only: authored head currently supports one near-detail male crop, no beard.
 * Do not change defaults, creator choices, or authoritative age. */
export function wantsAuthoredLiveHead(search, look, lite) {
  return !lite && new URLSearchParams(search).get('herohead') === 'authored' &&
    look.gender === 'male' && look.hairStyle === 'short' && look.beard === 'none';
}

/** The connected outfit is authored around the lab's default male proportions
 * and full-length garment. Preserve all other creator choices. */
export function wantsTailoredLiveOutfit(search, look, lite) {
  return !lite && new URLSearchParams(search).get('herooutfit') === 'tailored' &&
    look.gender === 'male' && look.build === .5 && look.height === .5 &&
    look.top === 'long' && look.bottom === 'jeans' && look.shoes === 'boots';
}
