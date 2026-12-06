/**
 * Regional tint and silhouette variance for the opt-in T-30 ground-cover InstancedMesh.
 * Deterministic per world seed / 2m cell / plant slot. Zero draw calls and no textures.
 * No foliage shapes are generated in here; retain the wind/aim tunnel material.
 */
export const COVER_PALETTES = Object.freeze({
  lake: Object.freeze([0x7b9d61,0x91aa6b,0x5f8c67,0xaaa777,0x87945b]),
  forest: Object.freeze([0x647a4b,0x748452,0x4e7754,0x899565,0x7d8662]),
  meadow: Object.freeze([0x82aa5a,0x94aa65,0xadc17c,0x9fa05b,0xc0b16d]),
  ridge: Object.freeze([0x868760,0x9c9465,0x767758,0xb1a278,0x6c7962]),
  lighthouse: Object.freeze([0x5b9c80,0x72b79a,0x88a26d,0xb6b486,0x709e78]),
  default: Object.freeze([0x79915c,0x819960,0x95a873,0x6b8559,0x9ca26a]),
});
const BLOOMS = Object.freeze([0xd1b5de,0xeac768,0xe3e8d6]);
function hash(x,z,slot,seed) {
  let h=Math.imul(x,0x1f123bb5)^Math.imul(z,0x5f356495)^Math.imul(slot,0x6c8e9cf5)^seed;
  h=Math.imul(h^(h>>>16),0x45d9f3b);h=Math.imul(h^(h>>>16),0x45d9f3b);
  return ((h^(h>>>16))>>>0)/4294967296;
}
function insidePolygon(poly,x,z) {
  if (!Array.isArray(poly)||poly.length<3) return false;
  let inside=false;
  for (let i=0,j=poly.length-1;i<poly.length;j=i++) {
    const [ax,az]=poly[i], [bx,bz]=poly[j];
    if ((az>z)!==(bz>z) && x<(bx-ax)*(z-az)/(bz-az)+ax) inside=!inside;
  }
  return inside;
}
/** Polygon first, then closest same-map region for off-polygon outskirts. */
export function groundCoverRegion(regions,mapId,x,z) {
  if (!Array.isArray(regions)||!Number.isFinite(x)||!Number.isFinite(z)) return 'default';
  let nearest='default',dist=Infinity;
  for(const r of regions) {
    if(r.mapId!==mapId)continue;
    if(insidePolygon(r.polygon,x,z))return COVER_PALETTES[r.id]?r.id:'default';
    const cx=r.centre?.[0],cz=r.centre?.[1];
    if(Number.isFinite(cx)&&Number.isFinite(cz)) {
      const d=(cx-x)**2+(cz-z)**2;
      if(d<dist){dist=d;nearest=COVER_PALETTES[r.id]?r.id:'default';}
    }
  }
  return nearest;
}
/** One material, three-scale clumps and subtle rare wildflowers; slope hides blooms. */
export function groundCoverStyle(region,cellX,cellZ,slot,seed,slope=0) {
  const pal=COVER_PALETTES[region]??COVER_PALETTES.default;
  const a=hash(cellX,cellZ,slot*9+11,seed);
  const b=hash(cellX,cellZ,slot*9+12,seed);
  const c=hash(cellX,cellZ,slot*9+13,seed);
  const bloom=a>.986&&Number.isFinite(slope)&&slope>=0&&slope<.22;
  const color=bloom?BLOOMS[Math.min(BLOOMS.length-1,Math.floor(b*BLOOMS.length))]:pal[Math.min(pal.length-1,Math.floor(a*pal.length))];
  return {color,width:.7+b*.58,height:.68+c*.90,tiltX:(b-.5)*.15,tiltZ:(c-.5)*.15,bloom};
}
