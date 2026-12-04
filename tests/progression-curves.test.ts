import {describe,it,expect} from 'vitest';
import {advanceExperience,requiredXp,xpAtLevel,normalizeExperience,levelPower} from '../shared/progression.ts';
describe('PROGRESSION-2 convex XP, diminishing power',()=>{
 it('keeps early costs and crosses old level ceilings with exact remainder',()=>{
  expect(requiredXp(1)).toBe(40);expect(requiredXp(2)).toBe(72);
  for(const n of [3,30,50,150,1000,100000]){
   expect(xpAtLevel(n+1)-xpAtLevel(n)).toBe(requiredXp(n));
   expect(advanceExperience(n,requiredXp(n)-1,1)).toEqual({level:n+1,xp:0,xpToNext:requiredXp(n+1)});
  }
 });
 it('preserves legacy fractional progress and is idempotent',()=>{
  const v={level:30,xp:288,xpToNext:576};
  normalizeExperience(v);expect(v).toEqual({level:30,xp:491,xpToNext:982});
  normalizeExperience(v);expect(v).toEqual({level:30,xp:491,xpToNext:982});
 });
 it('is convex in XP after level 2 and concave in HP',()=>{
  for(let l=2;l<1000;l++){
   expect(requiredXp(l+2)-requiredXp(l+1)).toBeGreaterThan(requiredXp(l+1)-requiredXp(l));
   expect(levelPower(l+2).maxHp-levelPower(l+1).maxHp).toBeLessThan(levelPower(l+1).maxHp-levelPower(l).maxHp);
  }
 });
 it('veterans are strong but level-derived power has a finite ceiling',()=>{
  expect(levelPower(30).maxHp).toBe(390);
  expect(levelPower(150).maxHp).toBeGreaterThan(500);
  expect(levelPower(150).maxHp/levelPower(15).maxHp).toBeGreaterThan(1.9);
  const p=levelPower(1000000);
  expect(p.maxHp).toBeLessThan(650);expect(p.animalDamage).toBeLessThan(2);
  expect(p.gatherSpeed).toBeLessThan(3);expect(p.gatherYield).toBeLessThan(2);
  expect(p.pvpHp*p.pvpDamage).toBeLessThan(2.7);
 });
 it('handles numeric guard safely and repairs corrupt inputs',()=>{
  const v=advanceExperience(1,0,Number.MAX_SAFE_INTEGER);
  expect(v.level).toBeGreaterThan(100000);expect(v.xp).toBeLessThan(v.xpToNext);
  expect(advanceExperience(NaN,NaN,NaN)).toEqual({level:1,xp:0,xpToNext:40});
 });
});
