// Run after extracting the exact source maps and applying animation-review-exclusive.patch.
// Usage: node animation-review-three-executed.mjs /path/to/patched-checkout /path/to/original-grounding.ts
import fs from 'node:fs';
import path from 'node:path';
import {pathToFileURL} from 'node:url';
import {stripTypeScriptTypes} from 'node:module';
import {createHash} from 'node:crypto';
const checkout=path.resolve(process.argv[2]||'.'),root=path.join(checkout,'client/src/actors')+'/';
const THREE=await import(pathToFileURL(path.join(checkout,'client/node_modules/three/build/three.module.js')).href);
const read=p=>fs.readFileSync(p,'utf8');
const old=read(process.argv[3]),next=read(root+'grounding.ts'),loc=read(root+'locomotion.ts');
const sha=s=>createHash('sha1').update('blob '+Buffer.byteLength(s)+'\0').update(s).digest('hex');
if(THREE.REVISION!=='187'||sha(old)!=='da4f7d6c72524259917da9e6ca723b6b35ea62cc'||sha(next)!=='aa919d88bc7393c18da08b12885ba4f745025dfa'||sha(loc)!=='95a8fff50ad46d5d372f805d24d0f30ac4e8dc28')throw Error('pin');
const strip=s=>stripTypeScriptTypes(s.replace(/^import .*$/gm,''),{mode:'strip'}).replace(/^export\s+/gm,'');
const locomotion=new Function(strip(loc)+';return {advancePhase,angleDelta,buildGroundHeight,clamp,footAt,smooth,solveLegInto,stepLength};')();
const modes=['off','sole1','sole2','travel','pivot1','pivot2','support'];
const make=(source,mode,sx,sy,width,shape)=>{
 const api=new Function('THREE','location','groundFix',...Object.keys(locomotion),strip(source)+';return {Grounding,setAnimationGround};')(THREE,{search:mode==='off'?'':'?animreview='+mode},()=>{throw Error('unexpected mesh ground')},...Object.values(locomotion));
 const root=new THREE.Group(),body=new THREE.Group();root.add(body);body.scale.set(sx,sy,sx);
 const leg=side=>{const hip=new THREE.Group(),knee=new THREE.Group(),foot=new THREE.Group();body.add(hip);hip.add(knee);knee.add(foot);hip.position.set(side*width,.90,0);knee.position.y=foot.position.y=-.40;return{hip,knee,foot};};
 const j={body,legL:leg(-1),legR:leg(1)},driver=new api.Grounding(j,root),focus={x:0,z:0};
 const height=shape==='flat'?()=>0:shape==='slope'?(x,z)=>.10*x+.12*z:(x,z)=>.20*Math.floor(z/.55);
 api.setAnimationGround({focus,heightAt:height});
 return {root,body,j,driver,focus,phase:0,height};
};
const snapshot=s=>{const v=new THREE.Vector3();return [...s.body.position.toArray(),...['legL','legR'].flatMap(k=>{const l=s.j[k];return [...l.hip.quaternion.toArray(),...l.knee.quaternion.toArray(),...l.foot.quaternion.toArray(),...l.foot.getWorldPosition(v).toArray()];})]};
const tick=(s,i,hz,route)=>{
 const dt=1/hz,t=i*dt,walk=route==='walk',angle=walk?.35*Math.sin(t):Math.min(Math.PI,t*1.6),speed=walk?1.6:0,anim=walk?'walk':'idle';
 const x=walk?Math.sin(t*.35)*4:0,z=walk?t*1.5:0;
 s.root.position.set(x,s.height(x,z),z);s.root.rotation.y=angle;s.focus.x=x;s.focus.z=z;
 const input=s.root.position.toArray();s.phase=s.driver.advance(s.phase,dt,speed,anim)+(walk?0:dt*1.6);
 const T={bodyY:0,torsoRX:0,torsoRY:0,torsoRZ:0,hLx:0,hRx:0,kLx:0,kRx:0,sLx:0,sRx:0,eLx:0,eRx:0};
 s.driver.targets(T,s.phase,speed,anim);s.driver.releaseReview?.(false);s.body.position.y=T.bodyY;
 for(const [k,side] of [['legL','L'],['legR','R']]){const l=s.j[k];l.hip.rotation.set(T['h'+side+'x'],0,0);l.knee.rotation.x=T['k'+side+'x'];l.foot.rotation.x=0;}
 s.driver.apply(s.phase,speed,anim,dt,false,true);
 if(s.root.position.toArray().some((v,j)=>v!==input[j]))throw Error('root changed');
 const snap=[...snapshot(s),T.torsoRX,T.torsoRY,T.torsoRZ];if(!snap.every(Number.isFinite))throw Error('nonfinite');return snap;
};
let defaultFrames=0,modeFrames=0,maxDefaultDelta=0,releaseChecks=0;const modeResults={};
const report={};
function metrics(s,m,shape,route){const key=[m,shape,route].join('/'),v=report[key]??={frames:0,stance:0,normalSum:0,normalMax:0,ankleErrorSum:0,ankleErrorMax:0,ankleErrorOver1cm:0,bodyShiftMax:0,clamped:0,penetrationProxy:0};v.frames++;v.bodyShiftMax=Math.max(v.bodyShiftMax,Math.hypot(s.body.position.x,s.body.position.z));
 for(const [leg,f] of [[s.j.legL,s.driver.L],[s.j.legR,s.driver.R]]){if(!f.sample.stance)continue;v.stance++;const p=leg.foot.getWorldPosition(new THREE.Vector3()),err=p.distanceTo(f.target);v.ankleErrorSum+=err;v.ankleErrorMax=Math.max(v.ankleErrorMax,err);if(err>.01)v.ankleErrorOver1cm++;if(f.ik.clamped)v.clamped++;
 if(shape!=='stairs'){const n=new THREE.Vector3(0,1,0).applyNormalMatrix(new THREE.Matrix3().getNormalMatrix(leg.foot.matrixWorld));const g=shape==='flat'?new THREE.Vector3(0,1,0):new THREE.Vector3(-.10,1,-.12).normalize();const a=n.angleTo(g)*180/Math.PI;v.normalSum+=a;v.normalMax=Math.max(v.normalMax,a);}
 // Ankle origin is not the outsole. Check only a diagnostic plane 10cm below ankle for this synthetic rig.
 const q=leg.foot.localToWorld(new THREE.Vector3(0,-.1,.075));v.penetrationProxy=Math.max(v.penetrationProxy,s.height(q.x,q.z)-q.y);
 }
}
for(const [sx,sy] of [[.94,.8835],[1,1],[1.1,1.07]])for(const width of [.10,.115])for(const hz of [15,30,60,120])for(const route of ['walk','pivot'])for(const shape of ['flat','slope','stairs']){
 const before=make(old,'off',sx,sy,width,shape),after=make(next,'off',sx,sy,width,shape),others=modes.slice(1).map(m=>[m,make(next,m,sx,sy,width,shape)]);
 for(let i=0;i<3*hz;i++){
  const a=tick(before,i,hz,route),b=tick(after,i,hz,route),d=Math.max(...a.map((x,j)=>Math.abs(x-b[j])));
  maxDefaultDelta=Math.max(maxDefaultDelta,d);if(d>1e-9)throw Error('default parity '+d);defaultFrames++;metrics(after,'off',shape,route);
  for(const [m,s] of others){const v=tick(s,i,hz,route);modeFrames++;const d=Math.max(...v.map((x,j)=>Math.abs(x-b[j])));modeResults[m]=Math.max(modeResults[m]||0,d);metrics(s,m,shape,route);}
 }
 for(const [m,s] of others){s.driver.releaseReview(true);s.driver.releaseReview(true);if(Math.abs(s.body.position.x)>1e-9||Math.abs(s.body.position.z)>1e-9)throw Error('owned translation leaked '+m);releaseChecks++;}
}
for(const v of Object.values(report)){v.normalMean=v.normalSum/v.stance;v.ankleErrorMean=v.ankleErrorSum/v.stance;delete v.normalSum;delete v.ankleErrorSum;}
console.log(JSON.stringify({revision:THREE.REVISION,pins:{old:sha(old),candidate:sha(next),loc:sha(loc)},defaultFrames,modeFrames,maxDefaultDelta,releaseChecks,modeResults,report},null,2));
