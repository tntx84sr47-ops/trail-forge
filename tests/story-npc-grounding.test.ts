/** REAL-1: verify story NPC ground registration and range hysteresis. */
import * as THREE from 'three';
import {describe,it,expect} from 'vitest';
import {createStoryNpc} from '../client/src/mobs/npc-view.ts';

describe('story NPC ground-contact contract',()=>{
  for(const id of ['elder_lakeside','resident_trader','resident_lumberjack','resident_child_girl','resident_child_boy']){
    it(`${id}: standing geometry is grounded after individual actor scaling`,()=>{
      const npc=createStoryNpc(id);
      expect(npc).not.toBeNull();
      try{
        const sole=new THREE.Box3().setFromObject(npc!.group);
        expect(sole.isEmpty()).toBe(false);
        expect(sole.min.y).toBeCloseTo(0,3);
        expect(sole.max.y).toBeGreaterThan(0.5);
        expect(npc!.group.position.y).toBe(0); // world placement authority untouched
      }finally{npc?.dispose();}
    });
  }
  it('does not reposition the spirit presentation',()=>{
    const npc=createStoryNpc('keeper_iva');
    expect(npc).not.toBeNull();
    try{expect(npc!.rig.root.getObjectByName('hero-body')?.position.y).toBe(0);}
    finally{npc?.dispose();}
  });
  it('uses enter/exit hysteresis at 78/82 m, avoiding edge flicker',()=>{
    const npc=createStoryNpc('resident_trader')!;
    const cam=new THREE.PerspectiveCamera();
    try{
      const at=(d:number)=>{cam.position.set(d,0,0);cam.updateMatrixWorld();npc.update(1/60,cam);return npc.group.visible;};
      expect(at(10)).toBe(true);
      expect(at(81)).toBe(true);
      expect(at(83)).toBe(false);
      expect(at(81)).toBe(false);
      expect(at(77)).toBe(true);
    }finally{npc.dispose();}
  });
});
