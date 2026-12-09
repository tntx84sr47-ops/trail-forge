/**
 * LEAD WD-6 — GPU cost attribution on a real phone. The owner's first iPhone numbers (45-49 FPS, GPU-bound, -25..30 % over two
 * minutes, dynamic resolution down to 1.4 of 3) say the frame is limited by the GPU, but not by WHICH feature. This switches one
 * feature of the quality profile off per bench run (`?bench=1&abl=shadows`), so the FPS gain of each run against the plain run
 * is that feature's cost on this device. Pure (no three), only ever read from the URL: normal play is never affected.
 *
 *   shadows  no sun shadow pass          grass   no grass            water  flat water
 *   ground   plain terrain shader        air     no height fog / atmosphere
 *   trees    impostors only (treeNear 0)  rain   no rain streaks     bloom  no bloom / sun glow
 *   pr1      pixel ratio 1 (fill-rate share of the frame)
 * Several at once: `abl=shadows,grass`. `abl=all` switches all of them off (the floor of the scene's own cost).
 */
import type { Profile } from './quality';

export const ABLATIONS = ['shadows', 'grass', 'water', 'ground', 'air', 'trees', 'rain', 'bloom', 'pr1'] as const;
export type Ablation = (typeof ABLATIONS)[number];

/** `shadows,grass` -> ['shadows','grass']; `all` -> every switch; unknown words are ignored. */
export function parseAblations(search: string): Ablation[] {
  const raw = new URLSearchParams(search).get('abl');
  if (!raw) return [];
  if (raw === 'all') return [...ABLATIONS];
  const want = new Set(raw.split(',').map((x) => x.trim()));
  return ABLATIONS.filter((a) => want.has(a));
}

export function ablate(p: Profile, list: readonly Ablation[]): Profile {
  if (!list.length) return p;
  const o: Profile = { ...p };
  for (const a of list) {
    if (a === 'shadows') o.shadows = false;
    else if (a === 'grass') o.grassDensity = 0;
    else if (a === 'water') o.water = 0;
    else if (a === 'ground') o.groundDetail = 0;
    else if (a === 'air') o.atmosphere = false;
    else if (a === 'trees') o.treeNear = o.impostors ? 0 : o.treeNear;
    else if (a === 'rain') o.rainStreaks = 0;
    else if (a === 'bloom') o.bloom = false;
    else if (a === 'pr1') o.pixelRatio = 1;
  }
  return o;
}
