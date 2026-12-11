// Node >=22.16, exact baseline source and installed Three r187. Synthetic real Three rig, not actual game or Poser.
import fs from 'node:fs';
import path from 'node:path';
import {pathToFileURL} from 'node:url';
import {createHash} from 'node:crypto';
import {stripTypeScriptTypes} from 'node:module';
function applyPatch(source,patch,name,reverse=false){
 const lines=source.split('\n'),q=patch.split('\n');let delta=0,chosen=false,count=0;
 for(let i=0;i<q.length;i++){
  if(q[i].startsWith('diff --git ')){chosen=q[i]==='diff --git a/'+name+' b/'+name;delta=0;}
  if(!chosen)continue;
  const m=/^@@ -(\d+),(\d+) \+(\d+),(\d+) @@/.exec(q[i]);if(!m)continue;
  let k=i+1,x=[],y=[];
  while(k<q.length&&/^[ +\-]/.test(q[k])){const t=q[k][0],v=q[k++].slice(1);if(t!=='+')x.push(v);if(t!=='-')y.push(v);}
  if(x.length!==+m[2]||y.length!==+m[4])throw Error('hunk count');
  const [a,b]=reverse?[y,x]:[x,y],pos=+(reverse?m[3]:m[1])-1+delta;
  if(lines.slice(pos,pos+a.length).join('\n')!==a.join('\n'))throw Error('context '+name);
  lines.splice(pos,a.length,...b);delta+=b.length-a.length;count++;i=k-1;
 }
 if(!count)throw Error('missing path '+name);return lines.join('\n');
}
const root=path.resolve(process.argv[2]||'.');
const read=(name,sha)=>{const b=fs.readFileSync(path.join(root,name));const actual=createHash('sha1').update('blob '+b.length+'\0').update(b).digest('hex');if(actual!==sha)throw Error('wrong blob '+name+' '+actual);return b.toString();};
const gp='client/src/actors/grounding.ts',pp='client/src/actors/pose.ts';
const old=read(gp,'da4f7d6c72524259917da9e6ca723b6b35ea62cc'),pose=read(pp,'27ec97592951d284f80b3da1a0e2b39d169bd6c8'),loc=read('client/src/actors/locomotion.ts','95a8fff50ad46d5d372f805d24d0f30ac4e8dc28');
const patch=fs.readFileSync(new URL('./animation-review-exclusive.patch',import.meta.url),'utf8');
const next=applyPatch(old,patch,gp),pn=applyPatch(pose,patch,pp);
if(applyPatch(next,patch,gp,true)!==old||applyPatch(pn,patch,pp,true)!==pose)throw Error('patch reversal');
const selector=new Function('search',next.split('export function animationReviewMode(search:string):string{')[1].split('\n}')[0]);
const modes=['off','sole1','sole2','travel','pivot1','pivot2','support'];
let selectionChecks=0;for(const mode of modes)for(const suffix of ['','&solepitch=2&travellean=1&pivotstep=2&supportshift=1','&foo=bar']){if(selector('?animreview='+mode+suffix)!==mode)throw Error('selector');selectionChecks++;}
for(const value of ['','?solepitch=2','?travellean=1','?pivotstep=2','?supportshift=1','?animreview=unknown','?animreview=sole1,pivot2']){if(selector(value)!=='off')throw Error('default selector');selectionChecks++;}
const THREE=await import(pathToFileURL(path.join(root,'client/node_modules/three/build/three.module.js')).href);
if(THREE.REVISION!=='187')throw Error('Expected Three r187, got '+THREE.REVISION);
const strip=s=>stripTypeScriptTypes(s.replace(/^import .*$/gm,''),{mode:'strip'}).replace(/^export\s+/gm,'');
const locomotion=new Function(strip(loc)+';return {advancePhase,angleDelta,buildGroundHeight,clamp,footAt,smooth,solveLegInto,stepLength};')();
const make=(source,mode,scale,width)=>{
 const api=new Function('THREE','location','groundFix',...Object.keys(locomotion),strip(source)+';return {Grounding,setAnimationGround};')(THREE,{search:mode==='off'?'':'?animreview='+mode},()=>{throw Error('unexpected mesh ground')},...Object.values(locomotion));
 const root=new THREE.Group(),body=new THREE.Group();root.add(body);body.scale.set(scale,scale,scale);
 const leg=side=>{const hip=new THREE.Group(),knee=new THREE.Group(),foot=new THREE.Group();body.add(hip);hip.add(knee);knee.add(foot);hip.position.set(side*width,.90,0);knee.position.y=foot.position.y=-.40;return{hip,knee,foot};};
 const j={body,legL:leg(-1),legR:leg(1)},driver=new api.Grounding(j,root),focus={x:0,z:0};
 api.setAnimationGround({focus,heightAt:(x,z)=>.10*x+.12*z});
 return {root,body,j,driver,focus,phase:0};
};
const snapshot=s=>{const v=new THREE.Vector3();return [...s.body.position.toArray(),...['legL','legR'].flatMap(k=>{const l=s.j[k];return [...l.hip.quaternion.toArray(),...l.knee.quaternion.toArray(),...l.foot.quaternion.toArray(),...l.foot.getWorldPosition(v).toArray()];})]};
const tick=(s,i,hz,route)=>{
 const dt=1/hz,t=i*dt,walk=route==='walk',angle=walk?.35*Math.sin(t):Math.min(Math.PI,t*1.6),speed=walk?1.6:0,anim=walk?'walk':'idle';
 const x=walk?Math.sin(t*.35)*4:0,z=walk?t*1.5:0;
 s.root.position.set(x,.10*x+.12*z,z);s.root.rotation.y=angle;s.focus.x=x;s.focus.z=z;
 const input=s.root.position.toArray();s.phase=s.driver.advance(s.phase,dt,speed,anim)+(walk?0:dt*1.6);
 const T={bodyY:0,torsoRX:0,torsoRY:0,torsoRZ:0,hLx:0,hRx:0,kLx:0,kRx:0,sLx:0,sRx:0,eLx:0,eRx:0};
 s.driver.targets(T,s.phase,speed,anim);s.driver.releaseReview?.(false);s.body.position.y=T.bodyY;
 for(const [k,side] of [['legL','L'],['legR','R']]){const l=s.j[k];l.hip.rotation.set(T['h'+side+'x'],0,0);l.knee.rotation.x=T['k'+side+'x'];l.foot.rotation.x=0;}
 s.driver.apply(s.phase,speed,anim,dt,false,true);
 if(s.root.position.toArray().some((v,j)=>v!==input[j]))throw Error('root changed');
 const snap=[...snapshot(s),T.torsoRX,T.torsoRY,T.torsoRZ];if(!snap.every(Number.isFinite))throw Error('nonfinite');return snap;
};
let defaultFrames=0,modeFrames=0,maxDefaultDelta=0;const modeResults={};
for(const scale of [.8835,1,1.07])for(const width of [.10,.115])for(const hz of [15,30,60,120])for(const route of ['walk','pivot']){
 const before=make(old,'off',scale,width),after=make(next,'off',scale,width),others=modes.slice(1).map(m=>[m,make(next,m,scale,width)]);
 for(let i=0;i<3*hz;i++){
  const a=tick(before,i,hz,route),b=tick(after,i,hz,route),d=Math.max(...a.map((x,j)=>Math.abs(x-b[j])));
  maxDefaultDelta=Math.max(maxDefaultDelta,d);if(d>1e-9)throw Error('default parity '+d);defaultFrames++;
  for(const [m,s] of others){const v=tick(s,i,hz,route);modeFrames++;const d=Math.max(...v.map((x,j)=>Math.abs(x-b[j])));modeResults[m]=Math.max(modeResults[m]||0,d);}
 }
 for(const [m,s] of others){s.driver.releaseReview(true);s.driver.releaseReview(true);if(Math.abs(s.body.position.x)>1e-9||Math.abs(s.body.position.z)>1e-9)throw Error('owned translation leaked '+m);}
}
console.log(JSON.stringify({revision:THREE.REVISION,selectionChecks,defaultFrames,modeFrames,maxDefaultDelta,modeResults,scope:'synthetic Three rig, no full Poser/render'},null,2));
