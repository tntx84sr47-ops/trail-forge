import { describe,it,expect } from 'vitest';
import { existsSync } from 'node:fs';
import type { NpcState } from '../shared/types';
const haveThree=existsSync('client/node_modules/three/package.json');
describe('agent07 actual full-rig domestic contact',()=>{
  it.skipIf(!haveThree)('keeps the bowl on the support hand through real joint matrices and hides it in dialogue',async()=>{
    const THREE=await import('three');
    const {createVillager,syncVillagerProps}=await import('../client/src/actors/npc-look');
    const {npcLife}=await import('../client/src/actors/npc-life');
    const {setVillagerScene,villagerClipIn}=await import('../client/src/actors/npc-style');
    const {mealBowlOffset}=await import('../client/src/actors/npc-domestic');
    const parent=new THREE.Group();
    try {
      for(const [role,profession,baseScale] of [['migrant','farmer',1],['elder','elder',.92],['child','child',.62]] as const){
        const n={id:'meal-'+role,role,profession,gender:'f',palette:1,mood:'idle',anim:'idle',taskKind:'idle',taskTargetId:'day:meal:hearth',cargo:null,x:4,y:0,z:3,yaw:.7} as NpcState;
        const rig=createVillager(n);
        parent.add(rig);rig.position.set(n.x,n.y,n.z);rig.rotation.y=n.yaw;
        const props=rig.userData.domesticProps;
        const scale=props.scale as number;
        expect(scale/baseScale).toBeGreaterThanOrEqual(.915);
        expect(scale/baseScale).toBeLessThanOrEqual(1.085);
        const poser=rig.userData.poser;
        setVillagerScene(null,.4);
        for(let i=0;i<60;i++){
          const clip=villagerClipIn(n);expect(clip).toBe('sit');
          poser.setAnim(clip);poser.update(1/60);
          npcLife(rig,n,clip,1/60,null);
          syncVillagerProps(rig,n);
          expect(props.bowl.visible).toBe(true);
          expect(props.pail.visible).toBe(false);
          const h=rig.worldToLocal(props.mealHand.getWorldPosition(new THREE.Vector3()));
          const e=new THREE.Matrix4().copy(props.mealHand.matrixWorld).invert().multiply(rig.matrixWorld).elements;
          expect(props.bowl.position.x).toBeCloseTo(h.x,9);
          expect(props.bowl.position.z).toBeCloseTo(h.z,9);
          expect(props.bowl.position.y-h.y).toBeCloseTo(mealBowlOffset(scale,e[4]!,e[5]!,e[6]!),9);
          expect(props.bowl.quaternion.angleTo(new THREE.Quaternion())).toBeCloseTo(0,9);
          rig.updateMatrixWorld(true);
          const point=props.mealHand.worldToLocal(rig.localToWorld(new THREE.Vector3(props.bowl.position.x,props.bowl.position.y+.014*scale,props.bowl.position.z)));
          expect(Math.hypot(point.x/.0416,point.y/.0572,point.z/.0494)).toBeCloseTo(1,8);
        }
        setVillagerScene(n.id,.4);
        const clip=villagerClipIn(n);expect(clip).toBe('talk');
        poser.setAnim(clip);poser.update(1/60);npcLife(rig,n,clip,1/60,null);
        expect(props.bowl.visible).toBe(false);
        parent.remove(rig);
      }
    } finally {setVillagerScene(null,.4);}
  });
});
