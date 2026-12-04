import {describe,it,expect} from 'vitest';
import {DRY_FOLEY_NAMES,foleyMetrics,dryFoley} from '../client/src/audio/bank/foley';
import {SOUNDS,synthesize,type SoundName} from '../client/src/audio/bank';
import mobs from '../data/art-manifest/mobs.json';
import bosses from '../data/art-manifest/bosses.json';
import sounds from '../data/art-manifest/sounds.json';
describe('T-32 dry Foley',()=>{
 it('all dry variants are deterministic, finite, bounded, and not silent',()=>{
  for(const n of DRY_FOLEY_NAMES){const name=n as SoundName;const a=synthesize(name,0),b=synthesize(name,0),c=synthesize(name,1);
   expect(a).toEqual(b);expect(a.some((v,i)=>v!==c[i])).toBe(true);
   for(let i=0;i<3;i++){const pcm=synthesize(name,i),m=foleyMetrics(pcm,24000);
    expect(pcm.every(Number.isFinite),name).toBe(true);expect(m.peak,name).toBeLessThanOrEqual(.230001);expect(m.rms,name).toBeGreaterThan(.008);expect(Math.abs(m.dc),name).toBeLessThan(.002);expect(pcm.length).toBe(Math.ceil(SOUNDS[name][0]*24000));}}
 });
 it('single hits and pickup have no persistent late ringing',()=>{
  for(const name of ['hit-metal','hit-grass','pickup','door-lock'] as const){for(let i=0;i<3;i++){const m=foleyMetrics(synthesize(name,i),24000);expect(m.tailDb,name).toBeLessThan(-30);expect(m.flatness,name).toBeGreaterThan(.015);}}
  for(const n of ['unknown','toString','constructor','__proto__','hasOwnProperty'])expect(dryFoley(n,.2,0,24000)).toBeNull();
 });
 it('every one of 22 mobs and 15 boss art manifests has valid A3 sound IDs',()=>{
   expect(mobs.mobs).toHaveLength(22);expect(bosses.bosses).toHaveLength(15);const ids=new Set(sounds.sounds.map(s=>s.id));
   for(const creature of [...mobs.mobs,...bosses.bosses]){expect(creature.soundIds.length,creature.id).toBeGreaterThan(0);for(const id of creature.soundIds)expect(ids.has(id),creature.id+': '+id).toBe(true);}
 });
});
