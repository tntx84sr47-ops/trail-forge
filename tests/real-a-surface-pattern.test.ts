import {describe,it,expect} from 'vitest';
import {SURFACE_KINDS, SURFACE_PATTERN_SIZE, surfaceRoughnessPixels} from '../client/src/render/gfx/surface-pattern.ts';

describe('REAL-A deterministic surface detail',()=>{
  it('all five surface kinds produce complete opaque, finite 32² roughness maps',()=>{
    for(const kind of SURFACE_KINDS){
      const bytes=surfaceRoughnessPixels(kind);
      expect(bytes.length).toBe(SURFACE_PATTERN_SIZE*SURFACE_PATTERN_SIZE*4);
      let min=255,max=0;
      for(let i=0;i<bytes.length;i+=4){
        expect(bytes[i]).toBe(bytes[i+1]);
        expect(bytes[i]).toBe(bytes[i+2]);
        expect(bytes[i+3]).toBe(255);
        min=Math.min(min,bytes[i]!);max=Math.max(max,bytes[i]!);
      }
      expect(max-min,kind).toBeGreaterThan(20);
      expect(min).toBeGreaterThan(60);
      expect(max).toBeLessThanOrEqual(255);
    }
  });
  it('is deterministic and differentiates timber, stone, iron, leather and woven cloth',()=>{
    const hashes=new Set<string>();
    for(const kind of SURFACE_KINDS){
      const a=surfaceRoughnessPixels(kind);
      expect(a).toEqual(surfaceRoughnessPixels(kind));
      let hash=2166136261;
      for(const byte of a){hash=Math.imul(hash^byte,16777619)>>>0;}
      hashes.add(hash.toString(16));
    }
    expect(hashes.size).toBe(SURFACE_KINDS.length);
  });
});
