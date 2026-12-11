import { describe,it,expect,vi } from 'vitest';
import { existsSync } from 'node:fs';
import type { NpcState } from '../shared/types';
const haveThree=existsSync('client/node_modules/three/package.json');
describe('agent07 continuous limb experiment',()=>{
  it.skipIf(!haveThree)('blends a connected surface over all four actual joint pairs, near only',async()=>{
    const THREE=await import('three');
    const {createVillager}=await import('../client/src/actors/npc-look');
    const {npcLife}=await import('../client/src/actors/npc-life');
    const {deformationRings}=await import('../client/src/actors/npc-limb-deform');
    const n={id:'deform-check',role:'migrant',profession:'farmer',gender:'f',palette:1,taskKind:'idle',anim:'idle',cargo:null,x:0,z:0,yaw:0} as NpcState;
    vi.stubGlobal('location',{search:'?npcdeform=1'});
    try {
      const root=createVillager(n),d=root.userData.limbDeform;
      expect(d).toBeTruthy();
      expect(root.getObjectByName('npc-deformed-limbs')).toBe(d.mesh);
      const p=d.mesh.geometry.getAttribute('position'),index=d.mesh.geometry.index;
      expect(p.count).toBe(720);
      expect(index.count/3).toBe(1344);
      expect(d.weights.length).toBe(p.count);
      expect(d.mesh.userData.noRigBatch).toBe(true);
      const far=createVillager(n,true);expect(far.userData.limbDeform).toBeUndefined();
      const j=root.userData.joints;
      const bindings=[[j.armL.shoulder,j.armL.elbow,'arm'],[j.armR.shoulder,j.armR.elbow,'arm'],[j.legL.hip,j.legL.knee,'leg'],[j.legR.hip,j.legR.knee,'leg']] as const;
      root.position.set(3,.2,5);root.rotation.y=.8;
      for(const angle of [0,.4,.8,1.2,1.6]){
        j.armL.elbow.rotation.x=j.armR.elbow.rotation.x=-angle;
        j.legL.knee.rotation.x=j.legR.knee.rotation.x=angle;
        d.update();
        const inv=new THREE.Matrix4().copy(root.matrixWorld).invert();
        for(let k=0;k<bindings.length;k++){
          const [up,lo,kind]=bindings[k]!;
          const rings=deformationRings(kind);
          for(let r=0;r<rings.length;r++)for(let s=0;s<12;s++){
            const i=k*180+r*12+s,w=d.weights[i];
            const v=new THREE.Vector3().fromArray(d.rest,i*3);
            const a=v.clone().sub(new THREE.Vector3(...up.userData.abs)).applyMatrix4(up.matrixWorld).applyMatrix4(inv);
            const b=v.clone().sub(new THREE.Vector3(...lo.userData.abs)).applyMatrix4(lo.matrixWorld).applyMatrix4(inv);
            a.lerp(b,w);
            expect(a.distanceTo(new THREE.Vector3().fromBufferAttribute(p,i))).toBeLessThan(1e-6);
          }
        }
        expect(Array.from(d.mesh.geometry.getAttribute('normal').array as Float32Array).every(Number.isFinite)).toBe(true);
      }
      const update=vi.spyOn(d,'update');
      root.userData.poser.setAnim('idle');root.userData.poser.update(1/60);npcLife(root,n,'idle',1/60,null);
      expect(update).toHaveBeenCalledOnce();
      vi.stubGlobal('location',{search:''});
      const ordinary=createVillager(n);expect(ordinary.userData.limbDeform).toBeUndefined();
      for(const r of [root,far,ordinary]){
        r.userData.rigBatch?.dispose();r.traverse((o:any)=>o.geometry?.dispose());
        for(const m of r.userData.npcOwnedMaterials??[])m.dispose();
      }
    }finally{vi.unstubAllGlobals();}
  });
});
