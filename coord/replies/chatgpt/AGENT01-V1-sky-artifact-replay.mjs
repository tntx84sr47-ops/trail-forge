import * as T from 'three';
import assert from 'node:assert/strict';
import {createSky as baseline} from './client/src/render/sky.ts';
import {createSky as candidate} from './client/src/render/sky-candidate.ts';
let clock=1000;Object.defineProperty(globalThis,'performance',{value:{now:()=>clock},configurable:true});
const cameras=[[0,0,0],[250,0,-430],[250,75,-430],[-600,-30,800],[1200,180,900]].map(p=>new T.Vector3(...p));
const times=Array.from({length:48},(_,i)=>i/48);
const qualities=['low','medium','high','ultra'],weathers=['clear','rain','storm','fog'];
const dirs=[[0,900,0],[600,350,-600],[-600,350,600]].map(p=>new T.Vector3(...p));
const eps=1e-6;
const totals={};
for(const [name,create] of Object.entries({baseline,candidate})){
 const scene=new T.Scene(),rig=create(scene),mesh=rig.group.children[0],disc=rig.group.children[1];
 const shader=mesh.material.vertexShader;const match=shader.match(/modelMatrix\s*\*\s*vec4\(position,\s*([01])\.0\)/);assert.ok(match,'expected actual sky vertex shader homogeneous direction');const w=Number(match[1]);
 const z={cases:0,lightTranslationPass:0,uniformAlignedPass:0,discAlignedPass:0,shaderTranslationPass:0,finitePass:0,shadowSettingsStable:0,maxLightDrift:0,maxUniformError:0,maxShaderDrift:0};
 const shadow=()=>JSON.stringify([rig.sun.castShadow,rig.sun.shadow.mapSize.toArray(),rig.sun.shadow.camera.near,rig.sun.shadow.camera.far,rig.sun.shadow.camera.left,rig.sun.shadow.camera.right,rig.sun.shadow.camera.top,rig.sun.shadow.camera.bottom,rig.sun.shadow.bias,rig.sun.shadow.normalBias,rig.sun.shadow.radius]);const before=shadow();
 for(const time of times)for(const q of qualities)for(const weather of weathers){
  let refLight,refShader;
  for(const cam of cameras){clock+=1000/60;rig.update(time,cam,q,weather);scene.updateMatrixWorld(true);const light=rig.sun.position.clone().sub(rig.sunTarget.position).normalize(),u=rig.uniforms.sunDir.value,visible=disc.position.clone().sub(cam).normalize();
   const sh=dirs.map(d=>{const v=new T.Vector4(d.x,d.y,d.z,w).applyMatrix4(mesh.matrixWorld);return new T.Vector3(v.x,v.y,v.z).normalize()});
   refLight??=light.clone();refShader??=sh.map(v=>v.clone());const ld=light.distanceTo(refLight),ud=u.distanceTo(light),sd=Math.max(...sh.map((v,i)=>v.distanceTo(refShader[i])));
   z.cases++;z.lightTranslationPass+=Number(ld<eps);z.uniformAlignedPass+=Number(ud<eps);z.discAlignedPass+=Number(visible.distanceTo(light)<eps&&rig.celestial.distanceTo(disc.position)<eps);z.shaderTranslationPass+=Number(sd<eps);z.finitePass+=Number([rig.sun.intensity,rig.hemi.intensity,...u.toArray(),...light.toArray(),scene.fog.density,...rig.uniforms.topColor.value.toArray()].every(Number.isFinite));z.shadowSettingsStable+=Number(shadow()===before);z.maxLightDrift=Math.max(z.maxLightDrift,ld);z.maxUniformError=Math.max(z.maxUniformError,ud);z.maxShaderDrift=Math.max(z.maxShaderDrift,sd);
  }
 }
 totals[name]=z;
}
console.log(JSON.stringify({three:T.REVISION,threshold:eps,totals},null,2));const c=totals.candidate;if(Object.entries(c).filter(([k])=>k.endsWith('Pass')||k==='shadowSettingsStable').some(([,v])=>v!==c.cases))process.exitCode=1;
