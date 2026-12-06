/** Bounds for the radial fade, metres from camera. */
export function nearCoverFadeBounds(radius:number): [number,number];
/** Adds the near-cover fragment fade only when the wind world's varying is present. */
export function injectNearCoverFade(fragment:string): string;
