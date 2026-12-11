// Diagnostic only: actual compiled idle rigs + game spawn, synthetic 60-Hz clock,
// projected head mesh AABBs, no renderer or actual gameplay/actor navigation.
import assert from 'node:assert/strict';
import {readFileSync,writeFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {t as adult} from './hero-adult-BPPk0xlL.js';
import {C as girl,b as child} from './fauna-chCLPi7Y.js';
import {u as look} from './hero-look-9K5axeiv.js';
import {t as game} from './create-game-BSKN8Lva.js';
import {interpolate,validate} from './cutscene-62wlQRf0.js';
const source=JSON.parse(readFileSync(process.argv[2],'utf8'));
const candidate=JSON.parse(readFileSync(process.argv[3],'utf8'));
assert.deepEqual({...candidate,camera:source.camera},source,'only camera may differ');
assert(validate(source)&&validate(candidate));
const roles=['hero','jacqueline','adam'],label={'Папа':'hero','Жаклин':'jacqueline','Адам':'adam'};
const sub=(a,b)=>a.map((v,i)=>v-b[i]),dot=(a,b)=>a.reduce((n,v,i)=>n+v*b[i],0),norm=a=>a.map(v=>v/Math.hypot(...a)),cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const project=(p,c,t,w,h)=>{const f=norm(sub(t,c)),r=norm(cross(f,[0,1,0])),u=cross(r,f),d=sub(p,c),z=dot(d,f),k=Math.tan(Math.PI/6);return [w*(.5+dot(d,r)/(z*k*w/h*2)),h*(.5-dot(d,u)/(z*k*2)),z];};
const transform=(x,y,z,m)=>[m[0]*x+m[4]*y+m[8]*z+m[12],m[1]*x+m[5]*y+m[9]*z+m[13],m[2]*x+m[6]*y+m[10]*z+m[14]];
function meshes(root){const out=[];root.traverse(o=>{if(!o.isMesh||!o.visible)return;o.geometry.computeBoundingBox();const b=o.geometry.boundingBox;if(!b)return;const corners=[];for(const x of [b.min.x,b.max.x])for(const y of [b.min.y,b.max.y])for(const z of [b.min.z,b.max.z])corners.push([x,y,z]);out.push({o,corners});});return out;}
const box=points=>({x0:Math.min(...points.map(p=>p[0])),x1:Math.max(...points.map(p=>p[0])),y0:Math.min(...points.map(p=>p[1])),y1:Math.max(...points.map(p=>p[1])),z0:Math.min(...points.map(p=>p[2]))});
const overlap=(a,b)=>Math.max(0,Math.min(a.x1,b.x1)-Math.max(a.x0,b.x0))*Math.max(0,Math.min(a.y1,b.y1)-Math.max(a.y0,b.y0));
const blank=()=>({n:0,good:0,heightSum:0,angleSum:0,overlap:0});
const variants=[['before',source],['after',candidate]],sizes=[[956,440],[844,390]];
let rows=[],terrain=[],updates=0,projected=0;let rng=123456;Math.random=()=>((rng=(Math.imul(rng,1664525)+1013904223)>>>0)/4294967296);
const identities=Object.fromEntries(['hero-adult-BPPk0xlL.js','fauna-chCLPi7Y.js','create-game-BSKN8Lva.js','cutscene-62wlQRf0.js','hero-look-9K5axeiv.js'].map(name=>[name,createHash('sha256').update(readFileSync(new URL(name,import.meta.url))).digest('hex')]));
for(const seed of [42,43,44,2026])for(const worldV of [1,2]){
 const g=game({seed,worldV,mapId:'moontrail'}),st=g.state;
 const origin=[st.camp.x,g.heightAt(st.camp.x,st.camp.z),st.camp.z];
 const at=(s,t)=>{const k=interpolate(s.camera,t),p=k.position.map((v,j)=>v+origin[j]),q=k.target.map((v,j)=>v+origin[j]),lift=Math.max(0,g.heightAt(p[0],p[2])+.8-p[1]);p[1]+=lift;return{p,q,lift};};
 for(const [variant,s] of variants){let maxSpeed=0,maxAngularSpeed=0,maxFloorLift=0,terrainBlocked=0,prev=null,prevDir=null;for(let i=0;i<=Math.round(s.duration*60);i++){const {p,q,lift}=at(s,i/60);maxFloorLift=Math.max(maxFloorLift,lift);if(prev)maxSpeed=Math.max(maxSpeed,Math.hypot(...sub(p,prev))*60);prev=p;const dir=norm(sub(q,p));if(prevDir)maxAngularSpeed=Math.max(maxAngularSpeed,Math.acos(Math.max(-1,Math.min(1,dot(dir,prevDir))))*180/Math.PI*60);prevDir=dir;for(let j=1;j<16;j++){const f=j/16,v=p.map((v,i)=>v+(q[i]-v)*f);if(v[1]<g.heightAt(v[0],v[2])+.05){terrainBlocked++;break;}}}terrain.push({seed,worldV,variant,samples:Math.round(s.duration*60)+1,maxSpeed,maxAngularSpeed,maxFloorLift,terrainBlocked});}
 for(const appearance of ['default','female','tall']){
  const a=look();if(appearance==='female')a.gender='female';if(appearance==='tall')a.height=.9;
  const rigs={hero:adult(a),jacqueline:girl(),adam:child()};
  const ps={hero:[st.player.position.x,st.player.position.y-1,st.player.position.z,st.player.yaw],jacqueline:[st.companions.jacqueline.x,st.companions.jacqueline.y,st.companions.jacqueline.z,st.companions.jacqueline.yaw],adam:[st.companion.x,st.companion.y,st.companion.z,st.companion.yaw]};
  for(const [key,r] of Object.entries(rigs)){r.root.position.set(...ps[key].slice(0,3));r.root.rotation.y=ps[key][3];r.setAnim('idle');}
  const hm=Object.fromEntries(roles.map(k=>[k,meshes(rigs[k].poser.j.head)]));
  const advance=n=>{for(let i=0;i<n;i++)for(const r of Object.values(rigs)){r.update(1/60);updates++;}for(const r of Object.values(rigs))r.root.updateMatrixWorld(true);};
  advance(120);
  const results=variants.flatMap(([variant])=>sizes.map(([w,h])=>({variant,seed,worldV,appearance,w,h,...blank(),by:Object.fromEntries(roles.map(k=>[k,blank()]))})));
  for(let i=0;i<Math.round(source.duration*10);i++){
   if(i)advance(6);const t=i/10,line=source.lines.find(l=>t>=l.at&&t<l.end);if(!line)continue;
   const role=label[line.speaker];
   const heads=Object.fromEntries(roles.map(key=>{const r=rigs[key],m=r.poser.j.head.matrixWorld.elements;return[key,{center:m.slice(12,15),forward:norm(m.slice(8,11)),corners:hm[key].flatMap(({o,corners})=>corners.map(v=>transform(...v,o.matrixWorld.elements)))}];}));
   for(let j=0;j<variants.length;j++){
    const {p,q}=at(variants[j][1],t);
    for(let k=0;k<sizes.length;k++){const [w,h]=sizes[k],res=results[j*sizes.length+k];const boxes=Object.fromEntries(roles.map(r=>[r,box(heads[r].corners.map(v=>project(v,p,q,w,h)))])),b=boxes[role];projected++;
     const safe=b.z0>0&&b.x0>12&&b.x1<w-12&&b.y0>h*.09+6&&b.y1<h-Math.max(h*.22,96)-6&&!(b.x1>w-160&&b.y0<80);
     const dir=norm(sub(p,heads[role].center));const facing=Math.acos(Math.max(-1,Math.min(1,dot(dir,heads[role].forward))))*180/Math.PI;
     const overlapRatio=Math.max(...roles.filter(r=>r!==role&&boxes[r].z0>0&&boxes[r].z0<b.z0).map(r=>overlap(b,boxes[r])/((b.x1-b.x0)*(b.y1-b.y0))),0);
     for(const stat of [res,res.by[role]]){stat.n++;stat.good+=safe;stat.heightSum+=b.y1-b.y0;stat.angleSum+=facing;stat.overlap+=overlapRatio>.1;}
    }
   }
  }
  rows.push(...results);
 }
}
const summary=Object.fromEntries(variants.map(([key])=>{const r=rows.filter(x=>x.variant===key),ts=terrain.filter(x=>x.variant===key);const sum=(rs)=>({n:rs.reduce((a,x)=>a+x.n,0),safe:rs.reduce((a,x)=>a+x.good,0),meanHeadHeight:rs.reduce((a,x)=>a+x.heightSum,0)/rs.reduce((a,x)=>a+x.n,0),meanFaceAxisAngle:rs.reduce((a,x)=>a+x.angleSum,0)/rs.reduce((a,x)=>a+x.n,0),overlap:rs.reduce((a,x)=>a+x.overlap,0)});return[key,{...sum(r),by:Object.fromEntries(roles.map(k=>[k,sum(r.map(x=>x.by[k]))])),maxSpeed:Math.max(...ts.map(x=>x.maxSpeed)),maxAngularSpeed:Math.max(...ts.map(x=>x.maxAngularSpeed)),maxFloorLift:Math.max(...ts.map(x=>x.maxFloorLift)),terrainBlocked:ts.reduce((a,x)=>a+x.terrainBlocked,0)}];}));
const receipt={identities,updates,projected,summary,terrain,rows};writeFileSync(process.argv[4],JSON.stringify(receipt,null,2)+'\n');console.log(JSON.stringify({updates,projected,summary},null,2));
assert.equal(summary.after.safe,summary.after.n,'candidate safe area');assert.equal(summary.after.overlap,0,'candidate head-box overlaps');assert.equal(summary.after.terrainBlocked,0,'terrain');assert.equal(summary.after.maxFloorLift,0,'terrain lift');assert.ok(summary.after.maxSpeed<2.5&&summary.after.maxAngularSpeed<30,'camera bounds');assert.ok(summary.after.meanHeadHeight>summary.before.meanHeadHeight&&summary.after.meanFaceAxisAngle<summary.before.meanFaceAxisAngle,'composition');
