import * as THREE from 'three';
import { createHeroStylized, createAdamCompanion, type CharacterRig } from '../actors/character';
import { batchFamilyBody, familyRenderReport, releaseFamilyRender, withFamilyRenderSearch } from '../render/gfx/family-render';

export function familyVisibleStats(root:THREE.Object3D){
  let meshes=0,triangles=0;
  root.traverseVisible(o=>{const m=o as THREE.Mesh;if(m.isMesh){meshes++;triangles+=(m.geometry.index?.count??m.geometry.getAttribute('position').count)/3;}});
  return {meshes,triangles};
}
export function destroyFamily(rig:CharacterRig){
  releaseFamilyRender(rig.root);rig.root.removeFromParent();
  const geometry=new Set<THREE.BufferGeometry>(),materials=new Set<THREE.Material>();
  rig.root.traverse(o=>{const m=o as THREE.Mesh;if(!m.isMesh)return;geometry.add(m.geometry);for(const mat of Array.isArray(m.material)?m.material:[m.material])materials.add(mat);});
  for(const g of geometry)g.dispose();for(const m of materials)m.dispose();rig.root.clear();
}
function assert(v:unknown,message:string):asserts v{if(!v)throw Error(message);}
export function verifyFamilySkin(){
  const root=new THREE.Group(),body=new THREE.Group(),scene=new THREE.Scene();
  root.scale.setScalar(.78);root.position.set(4,2,-3);root.rotation.y=.65;scene.add(root);root.add(body);
  const material=new THREE.MeshStandardMaterial({color:0x6688aa}),geo=new THREE.BoxGeometry(.3,.4,.2);
  const joints=[new THREE.Group(),new THREE.Group()];
  joints[0]!.position.set(-.2,1.2,0);joints[1]!.position.set(.2,.7,0);body.add(...joints);
  const flat=geo.toNonIndexed();
  const originals=joints.map((j,i)=>{const m=new THREE.Mesh(i===0?geo:flat,material);m.position.set(.03,-.2,i*.08);m.scale.set(1,.8,1.2);j.add(m);return m;});
  const named=new THREE.Mesh(geo,material);named.name='cast';joints[0]!.add(named);
  scene.updateMatrixWorld(true);
  const handle=batchFamilyBody(body);let samples=0,maxError=0;
  try{
    assert(handle.stats.sourceMeshes===2&&handle.stats.outputMeshes===1,'expected two sources merged');
    assert(handle.stats.sourceTriangles===handle.stats.outputTriangles,'triangles preserved');
    assert(handle.stats.batchBytes>0&&handle.stats.batchBytes<=4*1024*1024,'memory cap');
    assert(named.visible&&originals.every(m=>!m.visible),'named attachment must stay');
    assert(batchFamilyBody(body)===handle,'duplicate install must reuse handle');
    const skin=body.children.find(o=>(o as THREE.SkinnedMesh).isSkinnedMesh) as THREE.SkinnedMesh|undefined;
    assert(skin,'missing skinned mesh');
    const expected=new THREE.Vector3(),actual=new THREE.Vector3();
    for(const angle of [0,.4,-.8,1.3]){
      joints[0]!.rotation.x=angle;joints[1]!.rotation.z=angle*.7;root.position.x+=.25;root.rotation.y+=.2;
      scene.updateMatrixWorld(true);skin.skeleton.update();
      let offset=0;
      for(const source of originals){
        const p=source.geometry.getAttribute('position'),ix=source.geometry.index;
        const n=ix?.count??p.count;
        for(let i=0;i<n;i++){
          expected.fromBufferAttribute(p,ix?ix.getX(i):i);source.localToWorld(expected);
          const mergedIndex=skin.geometry.index;
          assert(mergedIndex,'indexed batch required');
          skin.getVertexPosition(mergedIndex.getX(offset+i),actual);skin.localToWorld(actual);
          maxError=Math.max(maxError,expected.distanceTo(actual));samples++;
        }
        offset+=n;
      }
    }
    assert(maxError<.0001,'skinned pose mismatch '+maxError);
    body.visible=false;assert(familyVisibleStats(root).meshes===0,'hidden body leaked batch');body.visible=true;
  }finally{handle.dispose();handle.dispose();}
  assert(originals.every(m=>m.visible)&&!body.children.some(o=>(o as THREE.SkinnedMesh).isSkinnedMesh),'restore failed');
  geo.dispose();flat.dispose();material.dispose();return{samples,maxError,batchBytes:handle.stats.batchBytes};
}

export function verifyFamilyFactories(){
  const reports=[];
  for(const [id,make] of [['jacqueline',()=>createHeroStylized()],['adam',()=>createAdamCompanion()]] as const){
    const baseline=withFamilyRenderSearch('',make);
    const medium=withFamilyRenderSearch('?familylod=medium',make);
    const batch=withFamilyRenderSearch('?familylod=batch',make);
    try{
      assert(!familyRenderReport(baseline.root),'baseline hook unexpectedly active');
      const before=familyVisibleStats(baseline.root),reduced=familyVisibleStats(medium.root),after=familyVisibleStats(batch.root);
      const rep=familyRenderReport(batch.root);
      assert(rep&&rep.geometry.replaced>0&&rep.batch,'missing factory hook');
      assert(reduced.triangles<before.triangles*.55,'triangle reduction below target');
      assert(after.triangles===reduced.triangles,'batch must preserve triangle count');
      assert(after.meshes<reduced.meshes,'batch must reduce mesh submissions');
      if(id==='jacqueline')assert(batch.root.getObjectByName('cast')&&batch.root.getObjectByName('ponytail'),'lost named details');
      batch.setVisibleBody(false);assert(familyVisibleStats(batch.root).meshes===0,'body visibility');
      batch.setVisibleBody(true);
      batch.holdTool('axe');assert(familyVisibleStats(batch.root).meshes===after.meshes+1,'tool must stay independent');
      batch.holdTool(null);assert(familyVisibleStats(batch.root).meshes===after.meshes,'tool removal');
      batch.setCarried?.(true);batch.setAnim('walk');batch.update(1/60);batch.setCarried?.(false);
      reports.push({id,before,reduced,after,report:rep});
    }finally{destroyFamily(baseline);destroyFamily(medium);destroyFamily(batch);}
  }
  return reports;
}
