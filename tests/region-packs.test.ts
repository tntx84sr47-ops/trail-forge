import {describe,it,expect} from 'vitest';
import world from '../data/world-map.json';
import villages from '../data/villages.json';
import economy from '../data/economy.json';
import items from '../data/items.json';
import fauna from '../data/animals.json';
import plants from '../data/plants.json';
import {TRADE_KEYS} from '../shared/market.ts';
import type {BedName} from '../shared/audio-plan.ts';
import lake from '../data/regions/lake.json';
import forest from '../data/regions/forest.json';
import meadow from '../data/regions/meadow.json';
import ridge from '../data/regions/ridge.json';
import coast from '../data/regions/lighthouse.json';

const packs=[lake,forest,meadow,ridge,coast];
const beds:BedName[]=['wind','rain','water','birds','night','frogs','cicadas'];
describe('T-33 region contract',()=>{
 it('keeps canon coordinates and unique discovery IDs',()=>{
  expect(packs.map(p=>p.id).sort()).toEqual(world.regions.map(r=>r.id).sort());
  const all=packs.flatMap(p=>p.discoveries);
  expect(all).toHaveLength(36);expect(new Set(all.map(d=>d.id)).size).toBe(36);
  for(const p of packs){expect(p.centre).toEqual(world.regions.find(r=>r.id===p.id)?.centre);
   for(const d of p.discoveries){const src=world.poi.find(x=>x.id===d.id)!;expect([d.x,d.z,d.radius]).toEqual([src.x,src.z,src.radius]);
    expect(d.ru.length).toBeLessThan(180);expect(d.en.length).toBeLessThan(180);
    expect(d.claimPolicy).toBe('once_per_world');for(const r of d.reward){expect(r.id in items.items).toBe(true);expect(r.qty).toBe(1);}}}
 });
 it('uses live market keys and original specialty/deficit multipliers',()=>{
  for(const p of packs){const v=villages.villages.find(v=>v.id===p.village)!;
   expect(Object.keys(p.market.stock).sort()).toEqual([...TRADE_KEYS].sort());
   expect(p.market.specialties).toEqual(v.profile);expect(p.market.deficits).toEqual(v.weak);
   for(const k of TRADE_KEYS){const s=p.market.stock[k];expect(s.baseValue).toBe(economy.baseValue[k]);expect(s.stockMultiplier).toBe(v.profile.includes(k)?villages.profileMul:v.weak.includes(k)?villages.weakMul:1);}
  }
 });
 it('normalizes weights, recognizes sound/animal/resource keys, bounds cosmetic assets',()=>{
  const animals=new Set([...Object.values(fauna.moontrail).flat(),...Object.values(fauna.florida).flat()]);
  for(const p of packs){expect(Object.values(p.weather).reduce((s,x)=>s+x,0)).toBe(100);
   expect(p.coverPalette.reduce((s,x)=>s+x.weight,0)).toBe(100);expect(p.resourceWeights.reduce((s,x)=>s+x.weight,0)).toBe(100);
   for(const r of p.resourceWeights)expect(r.id in plants.resources).toBe(true);
   for(const e of [...p.faunaWeights.day,...p.faunaWeights.night]){expect(animals.has(e.id)).toBe(true);expect(e.weight).toBeGreaterThan(0);if(fauna.protected.includes(e.id))expect(e.photoOnly).toBe(true);}
   for(const b of p.bed)expect(beds).toContain(b);
   expect(p.buildingKits.ids).toHaveLength(21);expect(new Set(p.buildingKits.ids).size).toBe(21);expect(p.buildingKits.styleIds).toHaveLength(3);
   for(const id of p.buildingKits.ids)expect(id.startsWith(p.id+':')).toBe(true);
   expect(p.budgets.maxNearKitTriangles).toBeLessThanOrEqual(30000);
  }
 });
});
