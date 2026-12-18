/**
 * GFX-LAKECOMP (LIVEOPS) — the rules of the one lake overlay (render/lake-overlay.ts), free of three.js so the root
 * tests can run them. Each layer returns a premultiplied colour (rgb already × a). The old way: one draw per layer, the
 * GPU blending each over the frame with One / OneMinusSrcAlpha. The new way: the shader composes the layers itself with
 * the same «over», then the GPU blends the sum once. «Over» is associative, so both give the same pixel.
 */
export type LayerKey = 'caust' | 'shore' | 'figure' | 'wind';
/** Composition order, bottom to top: the light on the bed seen through the water (GFX-CAUSTICS) under the surface's
 * reflections; then as the three old draws' render orders were (+0.02, +0.03, +0.05). */
export const LAYER_ORDER: readonly LayerKey[] = ['caust', 'shore', 'figure', 'wind'];
/** The uniform switching each layer on. */
export const LAYER_ON: Readonly<Record<LayerKey, string>> = { caust: 'uOnCaust', shore: 'uOnShore', figure: 'uOnFigure', wind: 'uOnWind' };

export type RGBA = readonly [number, number, number, number];

/** Premultiplied «over»: `top` over `under` (the blend One / OneMinusSrcAlpha). */
export function over(top: RGBA, under: RGBA): RGBA {
  const k = 1 - top[3];
  return [top[0] + under[0] * k, top[1] + under[1] * k, top[2] + under[2] * k, top[3] + under[3] * k];
}

/** What the overlay's shader does: acc = layer + acc·(1 − layer.a), bottom layer first. */
export function compose(layers: readonly RGBA[]): RGBA {
  let acc: RGBA = [0, 0, 0, 0];
  for (const l of layers) acc = over(l, acc);
  return acc;
}

/** The main loop of the fragment shader, one line per registered layer in LAYER_ORDER. */
export function composeGlsl(layers: readonly { key: LayerKey; fn: string }[]): string {
  const by = new Map(layers.map((l) => [l.key, l]));
  return LAYER_ORDER.filter((k) => by.has(k))
    .map((k) => `  if (${LAYER_ON[k]} > .5) { o = ${by.get(k)!.fn}(c); acc = o + acc*(1. - o.a); }`)
    .join('\n');
}
