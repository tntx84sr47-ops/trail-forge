import { describe,it,expect } from 'vitest';
import { existsSync } from 'node:fs';
import { limbProfile,limbRadiusAt,type LimbPart } from '../client/src/actors/npc-limb-art';
import type { NpcState } from '../shared/types';
const kinds:LimbPart[]=['sleeve','forearm','thigh','shin','boot-shaft','boot-foot'];
describe('agent07 live limb shells',()=>{
  it('has closed monotone profiles and overlaps the original hinge heights',()=>{
    for(const k of kinds){
      const p=limbProfile(k);
      expect(p[0]![0]).toBe(0);expect(p.at(-1)![0]).toBe(0);
      for(let i=0;i<p.length;i++){
        expect(p[i]!.every(Number.isFinite)).toBe(true);
        expect(p[i]![0]).toBeGreaterThanOrEqual(0);
        if(i)expect(p[i]![1]).toBeGreaterThanOrEqual(p[i-1]![1]);
      }
    }
    expect(limbRadiusAt(limbProfile('sleeve'),1.39)).toBeGreaterThanOrEqual(.09);
    expect(limbRadiusAt(limbProfile('sleeve'),1.12)).toBeGreaterThan(.05);
    expect(limbRadiusAt(limbProfile('forearm'),1.12)).toBeGreaterThan(.04);
    expect(limbRadiusAt(limbProfile('forearm'),.89)).toBeLessThan(.04);
    expect(limbRadiusAt(limbProfile('thigh'),.46)).toBeGreaterThan(.065);
    expect(limbRadiusAt(limbProfile('shin'),.46)).toBeGreaterThan(.065);
    expect(limbProfile('boot-foot')[0]![1]).toBe(.012);
  });
  it.skipIf(!existsSync('client/node_modules/three/package.json'))('builds actual posed limb shells with coverage along hinge rays',async()=>{
    const THREE=await import('three');
    const {createVillager}=await import('../client/src/actors/npc-look');
    const n={id:'limb-check',role:'migrant',profession:'farmer',gender:'f',palette:1,taskKind:'idle',anim:'idle'} as NpcState;
    const root=createVillager(n,true);
    const j=root.userData.midJoints;
    const sample=(joint: any, parent:any, expectedProfile:LimbPart)=>{
      const shells=parent.children.filter((o:any)=>o.isMesh&&o.geometry.type==='LatheGeometry');
      expect(shells.length).toBeGreaterThan(0);
      const expected=limbProfile(expectedProfile).length;
      const shell=shells.find((o:any)=>o.geometry.parameters?.points?.length===expected);
      expect(shell).toBeTruthy();return shell;
    };
    const upper=sample(j.armL.elbow,j.armL.shoulder,'sleeve');
    const lower=sample(j.armL.elbow,j.armL.elbow,'forearm');
    const thigh=sample(j.legL.knee,j.legL.hip,'thigh');
    const shin=sample(j.legL.knee,j.legL.knee,'shin');
    const testMat=new THREE.MeshBasicMaterial({side:THREE.DoubleSide});
    const ray=new THREE.Raycaster();
    const dirs=Array.from({length:16},(_,i)=>new THREE.Vector3(Math.cos(i*Math.PI/8),0,Math.sin(i*Math.PI/8)));
    let seamMisses=0;
    let min=Infinity,checks=0;
    for(const a of [0,.4,.8,1.2,1.6]){
      j.armL.elbow.rotation.x=-a;j.legL.knee.rotation.x=a;
      root.updateMatrixWorld(true);
      for(const [hinge,meshes] of [[j.armL.elbow,[upper,lower]],[j.legL.knee,[thigh,shin]]] as const){
        const origin=hinge.getWorldPosition(new THREE.Vector3());
        for(const mesh of meshes){
          const mat=mesh.material;mesh.material=testMat;
          try{for(const dir of dirs){
            ray.set(origin,dir);const hits=ray.intersectObject(mesh,false);
            if(hits.length){min=Math.min(min,hits[0]!.distance);checks++;continue;}
            // Exact ray/triangle-edge ties can be unstable after matrix scaling.
            // Require hits on BOTH sides of the same ray, not a skipped direction.
            seamMisses++;
            for(const delta of [-.0001,.0001]){
              const shifted=dir.clone().applyAxisAngle(new THREE.Vector3(0,1,0),delta);
              shifted.y=delta;shifted.normalize();
              ray.set(origin,shifted);
              const nearby=ray.intersectObject(mesh,false);
              expect(nearby.length,JSON.stringify({angle:a,dir:dir.toArray(),delta,profile:mesh.geometry.parameters?.points?.length})).toBeGreaterThan(0);
              min=Math.min(min,nearby[0]!.distance);checks++;
            }
          }}
          finally{mesh.material=mat;}
        }
      }
    }
    console.log('AGENT07_LIMB_HINGES',JSON.stringify({checks,seamMisses,minRayDistance:min}));
    expect(min).toBeGreaterThan(.015);
    testMat.dispose();root.traverse((o:any)=>o.geometry?.dispose());
  });
});
