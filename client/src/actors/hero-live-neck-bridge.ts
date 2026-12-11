import * as THREE from 'three';
import asset from '../../../data/art-manifest/hero-authored-head.json';
import {neckBoundary,neckBridge,matchNeckNormals} from '../render/gfx/hero-neck-bridge.mjs';
import {bridgeEdgeColors} from '../render/gfx/hero-neck-calibration.mjs';

/** Live-only adapter for ART #935's existing neck bridge. Existing body and
 * animated head own the attachment transforms. No bone or pose edits. */
export function installLiveNeckBridge(root:THREE.Group,neck:THREE.Mesh<THREE.BufferGeometry,THREE.MeshStandardMaterial>,anatomy=false){
 const head=root.getObjectByName('authored-head'),torso=neck.parent;
 const ids=neckBoundary(asset.head.positions,asset.head.indices,asset.head.sourceMap) as number[]|null;
 if(!(head instanceof THREE.Mesh)||!torso||!ids||ids.length!==46)throw Error('neck boundary anchors');
 const pos=head.geometry.getAttribute('position'),norm=head.geometry.getAttribute('normal');
 if(!pos||!norm)throw Error('neck boundary attributes');
 const reference=ids.map(i=>[pos.getX(i),pos.getY(i),pos.getZ(i)]);
 const g=new THREE.BufferGeometry(),mat=neck.material.clone();
 const bridge=new THREE.Mesh(g,mat);
 bridge.name='art-live-neck-bridge';bridge.visible=false;bridge.castShadow=true;bridge.receiveShadow=true;bridge.frustumCulled=false;
 bridge.userData.noRigBatch=true;
 torso.add(bridge);
 const originallyVisible=neck.visible;
 const v=new THREE.Vector3(),delta=new THREE.Vector3(),m=new THREE.Matrix4(),nm=new THREE.Matrix3();
 let previous:number[]|undefined;
 const metrics={active:false,updates:0,fallbacks:0,triangles:0,edgeError:0,ms:0,error:'',calibrated:false,colorEdgeError:0,anatomyStrength:0};
 const originalColor=neck.geometry.getAttribute('color');
 const baseColor=originalColor?[originalColor.getX(0),originalColor.getY(0),originalColor.getZ(0)]:[1,1,1];
 function fallback(){if(metrics.active||metrics.fallbacks===0)metrics.fallbacks++;metrics.active=false;previous=undefined;bridge.visible=false;neck.visible=originallyVisible;}
 function sync(edgeColors:number[][]|null=null){
  const t0=performance.now();
  try{
   torso!.updateWorldMatrix(true,false);head!.updateWorldMatrix(true,false);
   m.copy(torso!.matrixWorld).invert().multiply(head!.matrixWorld);nm.getNormalMatrix(m);
   const mesh=head as THREE.Mesh;
   const top=ids!.map(i=>mesh.getVertexPosition(i,v).applyMatrix4(m).toArray());
   const targets=mesh.geometry.morphAttributes.normal??[],weights=mesh.morphTargetInfluences??[];
   const normals=ids!.map(i=>{
    v.fromBufferAttribute(norm,i);
    for(let j=0;j<targets.length;j++){const w=weights[j]??0;if(!w)continue;delta.fromBufferAttribute(targets[j]!,i);if(!mesh.geometry.morphTargetsRelative)delta.sub(new THREE.Vector3().fromBufferAttribute(norm,i));v.addScaledVector(delta,w);}
    return v.applyNormalMatrix(nm).toArray();
   });
   const key=[...top.flat(),...normals.flat(),...(edgeColors?.flat()??[])];
   if(previous&&key.length===previous.length&&key.every((x,i)=>Math.abs(x-previous![i]!)<1e-7))return;
   // Start with ART's unrefined bridge: dynamic exact edge attachment, no
   // additional anatomical taper calculation until live cost is measured.
   const data=neckBridge(reference,top,8,anatomy);
   if(!data){fallback();return;}
   const old=g.getAttribute('position');
   if(!old){
    g.setAttribute('position',new THREE.Float32BufferAttribute(data.positions,3).setUsage(THREE.DynamicDrawUsage));
    g.setAttribute('uv',new THREE.Float32BufferAttribute(data.uv,2));g.setIndex(data.indices);
    const rgb=new Float32Array(data.positions.length),color=neck.geometry.getAttribute('color');
    for(let i=0;i<rgb.length;i+=3)rgb.set(color?[color.getX(0),color.getY(0),color.getZ(0)]:[1,1,1],i);
    g.setAttribute('color',new THREE.BufferAttribute(rgb,3));
   }else{(old.array as Float32Array).set(data.positions);old.needsUpdate=true;}
   const colors=g.getAttribute('color');
   const pigment=edgeColors&&edgeColors.length===data.count?bridgeEdgeColors(baseColor,edgeColors,data.steps):null;
   const useEdge=!!pigment&&pigment.length===colors.array.length;
   if(useEdge){(colors.array as Float32Array).set(pigment);}
   else{for(let i=0;i<colors.count;i++)colors.setXYZ(i,baseColor[0]!,baseColor[1]!,baseColor[2]!);}
   colors.needsUpdate=true;
   if(useEdge!==metrics.calibrated){
    mat.copy(neck.material);
    if(useEdge){mat.color.set(0xffffff);mat.map=null;mat.roughness=.84;mat.normalScale.set(.14,.14);}
    mat.needsUpdate=true;metrics.calibrated=useEdge;
   }
   let colorError=0;
   if(useEdge&&edgeColors){const offset=data.steps*(data.count+1);for(let i=0;i<data.count;i++){const q=edgeColors[i]!;colorError=Math.max(colorError,Math.hypot(colors.getX(offset+i)-q[0]!,colors.getY(offset+i)-q[1]!,colors.getZ(offset+i)-q[2]!));}}
   metrics.colorEdgeError=colorError;
   g.computeVertexNormals();
   const n=g.getAttribute('normal');
   // Duplicate angular UV edge, average its normals before matching head.
   for(let i=0;i<=data.steps;i++){
    const a=i*(data.count+1),b=a+data.count;
    v.fromBufferAttribute(n,a).add(delta.fromBufferAttribute(n,b)).normalize();
    n.setXYZ(a,v.x,v.y,v.z);n.setXYZ(b,v.x,v.y,v.z);
   }
   const matched=matchNeckNormals(Array.from(n.array),normals,data.count,data.steps);
   if(!matched){fallback();return;}
   (n.array as Float32Array).set(matched);n.needsUpdate=true;g.computeBoundingSphere();
   const p=g.getAttribute('position'),offset=data.steps*(data.count+1);
   let edge=0;for(let i=0;i<data.count;i++){const q=top[i]!;edge=Math.max(edge,Math.hypot(p.getX(offset+i)-q[0]!,p.getY(offset+i)-q[1]!,p.getZ(offset+i)-q[2]!));}
   if(!Number.isFinite(edge)||edge>1e-5){fallback();return;}
   metrics.anatomyStrength=data.anatomyStrength??0;metrics.edgeError=edge;metrics.triangles=data.indices.length/3;metrics.updates++;
   previous=key;metrics.active=true;neck.visible=false;bridge.visible=true;
  }catch(error){metrics.error=String(error);fallback();}
  finally{metrics.ms+=(performance.now()-t0-metrics.ms)*.05;}
 }
 return {sync,metrics,dispose(){bridge.removeFromParent();g.dispose();mat.dispose();neck.visible=originallyVisible;metrics.active=false;}};
}
