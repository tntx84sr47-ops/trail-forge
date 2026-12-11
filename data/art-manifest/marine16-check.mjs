import assert from 'node:assert/strict';
import {buildMarine,buildOar} from './marine16-geometry.mjs';
import {indexMarineMesh,marineLod,marineBoatOccupied,MarineBoatPresentation} from './marine16-presentation.mjs';
let checks=0;const check=(v,m)=>{checks++;assert.ok(v,m)};
const stats=[];
for(const [name,m] of [...['rowboat','ferry'].flatMap(k=>['near','mid'].map(l=>[k+'-'+l,buildMarine(k,l)])),['oar-mid',buildOar('mid')]]){
 const i=indexMarineMesh(m),raw=m.positions.length*12;
 check(i.indices.length===m.positions.length/3&&i.triangles===m.positions.length/9,'same triangle topology');
 for(let j=0;j<i.indices.length;j++)for(const k of ['positions','normals','colors'])for(let q=0;q<3;q++)check(i[k][i.indices[j]*3+q]===Math.fround(m[k][j*3+q]),'indexed exact reconstruction');
 check(i.bytes<raw,'memory reduction');stats.push({name,triangles:i.triangles,rawBytes:raw,indexedBytes:i.bytes,uniqueVertices:i.positions.length/3});
}
for(const quality of ['mobile','high']){const t=quality==='mobile'?12:24;check(marineLod(t-1,'mid',quality)==='near','enter near');check(marineLod(t+1,'near',quality)==='near','hysteresis');check(marineLod(t+5,'near',quality)==='mid','exit near');}
const p=new MarineBoatPresentation(),frame=(time,x=0,z=0)=>({time,camera:{x,z},waterY:2,quality:'mobile'});
const row=(i,x,z,extra={})=>({id:'r'+i,owner:'player',x,z,y:3,yaw:0,rower:'player',passenger:null,...extra});
const ferry=(i,x,z,extra={})=>({...row(i,x,z),id:'f'+i,owner:'village:lakeside',rower:'npc',riders:['p'],...extra});
let out=p.update([row(0,0,0),ferry(0,30,0)],frame(0));check(out.stats.estimatedDraws===3&&out.oars.length===4,'two hull buckets one oar');
for(let i=1;i<=180;i++){const t=i/60,boats=[row(0,0,4.2*t),ferry(0,30,3.5*t),row(1,100,0,{rower:null,y:undefined}),ferry(1,0,0,{cart:'p',riders:[]})],before=JSON.stringify(boats);out=p.update(boats,frame(t));check(JSON.stringify(boats)===before,'no state mutation');check(out.stats.estimatedDraws<=out.stats.boats+1&&out.stats.estimatedDraws<=5,'batch ceiling excluding piers');
 for(const b of Object.values(out.buckets).flat()){const orig=boats.find(x=>x.id===b.id);check(b.x===orig.x&&b.z===orig.z&&b.yaw===orig.yaw&&b.y===(orig.y??2),'authority preserved');}
 for(const o of out.oars){const m=buildMarine(o.body.kind,'mid'),key=o.side===-1?'oarL':'oarR';check(JSON.stringify(o.pivot)===JSON.stringify(m.sockets[key]),'exact oar pivot');check(Math.abs(Math.hypot(...o.direction)-1)<1e-8,'unit orientation');}
}
const prev=out.oars.find(x=>x.id==='r0'),same=p.update([row(0,0,4.2*3)],frame(3)).oars[0];check(same.phase===prev.phase&&same.effort===prev.effort,'repeat sample no snap');
check(p.update([row(0,500,500)],frame(3.02)).oars[0].effort===0,'teleport resets');check(p.update([],frame(3.03)).stats.estimatedDraws===0&&p.cache.size===0,'remove resets');
for(const b of [{rower:'npc'},{passenger:'p'},{riders:['p']},{horses:['p']},{cart:'p'},{led:{p:['h']}}])check(marineBoatOccupied(b),'occupied flags');
const many=Array.from({length:40},(_,i)=>i%2?row(i,i%4===1?5:50,0):ferry(i,i%4===0?5:50,0));out=p.update(many,frame(5));check(out.stats.boats===40&&out.stats.bodyBatches===4&&out.stats.estimatedDraws===5,'40 boat 4+1 batches');
console.log('MARINE-16 PASS',checks,stats,{fleet:out.stats});
