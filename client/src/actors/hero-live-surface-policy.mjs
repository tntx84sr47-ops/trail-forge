/** Partition existing indexed triangles without changing geometry, skinning or winding. */
export function splitHeroSurfaceIndices(index, vertexY, cut) {
  if (!Number.isFinite(cut) || index.length % 3 !== 0) throw new Error('invalid surface input');
  const cloth = [], skin = [];
  for (let i = 0; i < index.length; i += 3) {
    const a = index[i], b = index[i + 1], c = index[i + 2];
    for (const j of [a,b,c]) if (!Number.isInteger(j) || j < 0 || j >= vertexY.length || !Number.isFinite(vertexY[j])) throw new Error('invalid surface index');
    const dst = (vertexY[a] + vertexY[b] + vertexY[c]) / 3 < cut ? skin : cloth;
    dst.push(a,b,c);
  }
  return { indices: cloth.concat(skin), clothCount: cloth.length, skinCount: skin.length };
}
export function exposedHeroCut(kind, top, bottom) {
  if (kind === 'arm') return top === 'tee' ? -.215 : top === 'vest' ? -.05 : null;
  if (kind === 'leg') return bottom === 'shorts' ? -.285 : null;
  return null;
}
export function wantsHeroSurface(search, lite) {
  return !lite && new URLSearchParams(search).get('herosurface') === '1';
}
