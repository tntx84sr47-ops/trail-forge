import * as THREE from 'three';

/** Near-only experiment, default off. A single continuous surface across each
 * hinge; hand, cuff, boot and all original joint/prop attachments remain rigid. */
export function npcDeformEnabled():boolean {
  return typeof location!=='undefined' && new URLSearchParams(location.search).get('npcdeform')==='1';
}
type Ring=[y:number,r:number,x:number,z:number,lowerWeight:number,skinWeight:number];
export type LimbSurface='arm'|'leg';
export function deformationRings(kind:LimbSurface):Ring[] {
  return kind==='arm' ? [
    [.865,.034,.29,.010,1,1],[.90,.037,.29,.010,1,1],[.96,.045,.29,.010,1,1],
    [1.03,.053,.29,.010,1,1],[1.065,.055,.29,.006,.95,1],[1.09,.057,.29,.003,.80,.85],
    [1.12,.061,.29,0,.50,.30],[1.15,.064,.286,0,.20,0],[1.18,.064,.284,0,.05,0],
    [1.23,.068,.282,0,0,0],[1.30,.078,.28,0,0,0],[1.39,.094,.28,0,0,0],
    [1.435,.083,.28,0,0,0],[1.465,.048,.28,0,0,0],[1.478,0,.28,0,0,0],
  ]:[
    [.165,.055,.10,0,1,0],[.21,.060,.10,0,1,0],[.28,.070,.10,0,1,0],
    [.35,.071,.10,0,1,0],[.40,.068,.10,0,.90,0],[.43,.069,.10,0,.73,0],
    [.46,.072,.10,0,.50,0],[.49,.076,.10,0,.27,0],[.52,.079,.10,0,.10,0],
    [.56,.082,.10,0,0,0],[.64,.088,.10,0,0,0],[.74,.094,.10,0,0,0],
    [.83,.088,.10,0,0,0],[.89,.058,.10,0,0,0],[.905,0,.10,0,0,0],
  ];
}
export type LimbBinding={upper:THREE.Object3D;lower:THREE.Object3D;kind:LimbSurface;side:-1|1};
type Bound={binding:LimbBinding;start:number;count:number;upperAbs:THREE.Vector3;lowerAbs:THREE.Vector3;upperMatrix:THREE.Matrix4;lowerMatrix:THREE.Matrix4};
export type LimbDeformer={mesh:THREE.Mesh;update:()=>void;rest:Float32Array;weights:Float32Array};
const SEG=12;
export function createLimbDeformer(root:THREE.Object3D,bindings:readonly LimbBinding[],cloth:string,skin:string,trousers:string):LimbDeformer {
  const pos:number[]=[],colors:number[]=[],weights:number[]=[],indices:number[]=[],bounds:Bound[]=[];
  const cCloth=new THREE.Color(cloth),cSkin=new THREE.Color(skin),cPants=new THREE.Color(trousers),color=new THREE.Color();
  for(const binding of bindings){
    const start=pos.length/3,rings=deformationRings(binding.kind);
    for(const [y,r,x,z,w,skinW] of rings)for(let s=0;s<SEG;s++){
      const a=s/SEG*Math.PI*2;
      pos.push(binding.side*x+Math.cos(a)*r,y,z+Math.sin(a)*r);
      weights.push(w);
      if(binding.kind==='arm')color.copy(cCloth).lerp(cSkin,skinW);else color.copy(cPants);
      colors.push(color.r,color.g,color.b);
    }
    for(let k=0;k<rings.length-1;k++)for(let s=0;s<SEG;s++){
      const a=start+k*SEG+s,b=start+(k+1)*SEG+s,c=start+k*SEG+(s+1)%SEG,d=start+(k+1)*SEG+(s+1)%SEG;
      indices.push(a,b,c,c,b,d);
    }
    bounds.push({binding,start,count:rings.length*SEG,upperAbs:new THREE.Vector3(...binding.upper.userData.abs),lowerAbs:new THREE.Vector3(...binding.lower.userData.abs),upperMatrix:new THREE.Matrix4(),lowerMatrix:new THREE.Matrix4()});
  }
  const rest=new Float32Array(pos),wts=new Float32Array(weights);
  const geometry=new THREE.BufferGeometry();
  geometry.setAttribute('position',new THREE.BufferAttribute(rest.slice(),3).setUsage(THREE.DynamicDrawUsage));
  geometry.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));
  geometry.setIndex(indices);
  const material=new THREE.MeshStandardMaterial({vertexColors:true,roughness:.85,metalness:.03});
  const mesh=new THREE.Mesh(geometry,material);mesh.name='npc-deformed-limbs';mesh.userData.noRigBatch=true;
  // Explicit fixed culling policy: this small experimental near mesh must not
  // disappear when a limb extends outside its rest bounding volume.
  mesh.frustumCulled=false;
  root.add(mesh);
  const inv=new THREE.Matrix4(),a=new THREE.Vector3(),b=new THREE.Vector3(),v=new THREE.Vector3();
  const attr=geometry.getAttribute('position');
  function update(){
    root.updateWorldMatrix(true,true);inv.copy(root.matrixWorld).invert();
    for(const q of bounds){
      q.upperMatrix.multiplyMatrices(inv,q.binding.upper.matrixWorld);
      q.lowerMatrix.multiplyMatrices(inv,q.binding.lower.matrixWorld);
      for(let i=q.start;i<q.start+q.count;i++){
        v.fromArray(rest,i*3);
        a.copy(v).sub(q.upperAbs).applyMatrix4(q.upperMatrix);
        b.copy(v).sub(q.lowerAbs).applyMatrix4(q.lowerMatrix);
        a.lerp(b,wts[i]!);attr.setXYZ(i,a.x,a.y,a.z);
      }
    }
    attr.needsUpdate=true;geometry.computeVertexNormals();
  }
  update();
  return {mesh,update,rest,weights:wts};
}
