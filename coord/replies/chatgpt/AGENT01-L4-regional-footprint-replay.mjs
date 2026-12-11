import * as T from 'three';
import {readFileSync,writeFileSync,unlinkSync} from 'node:fs';
import {createHash} from 'node:crypto';
import assert from 'node:assert/strict';
import {SOLID_R,villageSolids,arriveRadius} from './shared/world/village-solids.ts';
const blob=s=>createHash('sha1').update(`blob ${Buffer.byteLength(s)}\0`).update(s).digest('hex');
const file='./client/src/world/regional-village-live-exact.ts', tmp='./client/src/world/regional-village-live-probe.ts';
const source=readFileSync(file,'utf8');assert.equal(blob(source),'bbf2e7d93b5c6cd9ff2c6ce410ce4fab513f9b8a');
for(const [p,h] of [['client/src/render/gfx/regional-village-current.ts','e3a4ba3668f9a0a1035700a1116c9cd9851bab46'],['client/src/render/gfx/regional-art-builder.ts','4ebd35325b2b553ee30a22f211407239c864b893'],['shared/world/village-solids.ts','011a0c87f66c4aa6c49810bacedcf0a03140c026']])assert.equal(blob(readFileSync(p,'utf8')),h);
const regions=['meadow','forest','lake','ridge','lighthouse'];
// Fixture chooses region directly, deliberately does not test actual map lookup.
writeFileSync(tmp,source.replace("import { regionAt } from '@shared/world/regions.ts';",`const regionAt=(x:number)=>({id:${JSON.stringify(regions)}[x]});`).replace("from '../render/gfx/regional-village-buildings'","from '../render/gfx/regional-village-current'"),{flag:'wx'});
const rows=[],flags=[];let geomChecks=0,materialChecks=0;
try{
 const {regionalVillageMesh}=await import(tmp);
 const types=['house','warehouse','market','hall','forge','workshop','tower','pier'];
 globalThis.location={search:''};for(const type of types){assert.equal(regionalVillageMesh({villageBuildingType:type,stage:'done',mat:'wood',x:0,z:0}),null);flags.push('off:'+type)}
 globalThis.location={search:'?regionart=1'};
 for(const type of types){for(const stage of ['plan','foundation','frame']){assert.equal(regionalVillageMesh({villageBuildingType:type,stage,mat:'wood',x:0,z:0}),null);flags.push(stage+':'+type)}}
 for(const type of ['field','well','palisade','gate','hearth','shrine']){assert.equal(regionalVillageMesh({villageBuildingType:type,stage:'done',mat:'wood',x:0,z:0}),null);flags.push('fallback:'+type)}
 const digest=a=>createHash('sha256').update(Buffer.from(a.buffer,a.byteOffset,a.byteLength)).digest('hex');
 for(const type of types)for(const [x,region] of regions.entries()){
   let prev;
   for(const mat of ['wood','stone','metal']){
    const g=regionalVillageMesh({villageBuildingType:type,stage:'done',mat,x,z:0});assert.ok(g,`${type}/${region}/${mat}`);assert.equal(g.name,'village-regional-art');assert.equal(g.children.length,1);const m=g.children[0],p=m.geometry.getAttribute('position'),c=m.geometry.getAttribute('color'),n=m.geometry.getAttribute('normal');assert.ok(p.count>0&&p.count===c.count&&p.count===n.count);assert.ok([...p.array,...c.array,...n.array].every(Number.isFinite));assert.ok(m.castShadow&&m.receiveShadow);geomChecks++;
    const s=m.scale.x,rad=SOLID_R[type]??0,solid=villageSolids({id:`${type}-${region}-${mat}`,buildings:[{type,stage:'done',x:0,z:0}]}),approach=arriveRadius(solid,0,0);let maxR=0,lowR=0,out=0,lowCount=0,lowOut=0,atApproach=0;
    for(let i=0;i<p.count;i++){const X=p.getX(i)*s,Y=p.getY(i)*s,Z=p.getZ(i)*s,R=Math.hypot(X,Z);maxR=Math.max(maxR,R);if(rad&&solid.at(X,Z)<0)out++;if(Y>=0&&Y<=1){lowCount++;lowR=Math.max(lowR,R);if(rad&&solid.at(X,Z)<0)lowOut++;if(rad&&R>approach)atApproach++;}}
    const ph=digest(p.array),nh=digest(n.array),ch=digest(c.array);if(prev){assert.equal(ph,prev.ph);assert.equal(nh,prev.nh);assert.notEqual(ch,prev.ch);materialChecks++;}prev={ph,nh,ch};
    rows.push({type,region,mat,vertices:p.count,scale:s,rad,approach,maxR,lowR,out,lowCount,lowOut,atApproach});m.geometry.dispose();
   }
 }
 const solidRows=rows.filter(r=>r.rad>0);const byType=Object.fromEntries(types.map(t=>{const a=rows.filter(r=>r.type===t);return [t,{cases:a.length,radius:a[0].rad,approach:a[0].approach,radialExtent:Math.max(...a.map(r=>r.maxR)),lowRadialExtent:Math.max(...a.map(r=>r.lowR)),lowOutside:a.filter(r=>r.lowOut>0).length,beyondApproach:a.filter(r=>r.atApproach>0).length}]}));
 console.log(JSON.stringify({three:T.REVISION,geomChecks,materialChecks,flags:flags.length,solidCases:solidRows.length,solidOutside:solidRows.filter(r=>r.out>0).length,lowOutside:solidRows.filter(r=>r.lowOut>0).length,beyondApproach:solidRows.filter(r=>r.atApproach>0).length,byType,rows},null,2));
}finally{unlinkSync(tmp);delete globalThis.location;}
