// G3 standalone trace for native consumer; synthetic positions, real mesh geometry.
import {readFileSync,writeFileSync} from "node:fs";
import {resolve} from "node:path";
import assert from "node:assert/strict";
import {makeAnchors} from "./m35-litter-budget-policy.mjs";
import {scenario} from "./m35-litter-world-scheduler-fixture.mjs";
import {streamingScenario} from "./m35-litter-streaming-fixture.mjs";
import {planShadowOwners} from "./m35-litter-shadow-budget.mjs";
import {composeResidentLitter} from "./m35-litter-resident-compose.mjs";
import {viewAdmissionPriority} from "./m35-litter-admission-priority.mjs";
import {planAppearance} from "./m35-litter-appearance.mjs";
const read=p=>JSON.parse(readFileSync(new URL(p,import.meta.url),"utf8"));
const paths={leaf:"m35-decayed-leaf-kit/leaves.gltf",stone:"m35-sculpted-stone-kit/stones.gltf",twig:"m35-collared-twig-kit/twigs.gltf",needle:"m35-litter-micro-needle-kit/needles.gltf"};
const costs={},catalog={};
for(const [k,p] of Object.entries(paths)){const d=read("./"+p);costs[k]={};catalog[k]={path:"res://assets/"+p,names:d.meshes.map(m=>m.name),nodes:d.nodes.filter(n=>n.mesh!==undefined).map(n=>({name:n.name,mesh:d.meshes[n.mesh].name}))};for(const m of d.meshes)costs[k][m.name]=m.primitives.reduce((s,q)=>s+d.accessors[q.indices].count/3,0)}
const anchors=makeAnchors(read("./m35-litter-density-kit/metrics.json").placements,costs),cal=read("../../docs/art/M35-LITTER-SCREEN-CALIBRATION.json").calibration,all={},frames=[];
let previousShadow=null;
const collect=(p,active,cap,fade=null,shadowOverride=null)=>{
 for(const c of active)for(const a of c.anchors)if(!all[a.id])all[a.id]={kind:a.fixed?"leaf":a.kind,meshes:a.fixed?["torn-lod2","torn-lod2","torn-lod2"]:[0,1,2].map(l=>a.variant+"-lod"+l),position:a.worldTransform.position,basis:a.worldTransform.basis,scale:a.scale,cost:a.cost};
 const t=p.nowMs/1000,x=t<3?.325+.028*Math.sin(2*Math.PI*7*t):t<5?.325-(t-3)*.43:-.535+.025*Math.sin(t*17);
 const camera={x,y:.23,z:.24,targetX:x,targetY:0,targetZ:0};
 const shadowCap=Math.min(1200,Math.floor(cap*.3));
 if(fade){const shadowAnchors=Object.fromEntries(active.flatMap(c=>c.anchors.map(a=>[a.id,{...a,shadowPriority:1/Math.max(.05,Math.hypot(a.x-x,a.z-.24))}])));previousShadow=shadowOverride??planShadowOwners(p,fade,shadowAnchors,{cap:shadowCap,previous:previousShadow,maxOwners:32});}
 frames.push({camera,shadowCap,shadow:fade?previousShadow:null,nowMs:p.nowMs,cap,triangles:p.triangles,items:Object.fromEntries(Object.entries(p.items).map(([id,v])=>[id,v.lod])),spawned:p.spawned,removed:p.removed.length,...(fade?{ghosts:fade.ghosts,totalTriangles:fade.triangles,extraTriangles:fade.extraTriangles}:{} )});
};
let summary;
if(["resident","resident-priority","resident-appearance"].includes(process.argv[3])){
 let previous=null,appearance=null,spawned=0,removed=0,swaps=0,maxPending=0,maxAdded=0;
 const desired=streamingScenario(anchors,cal,30,"reserve",(v,m)=>assert.ok(v,m),(p,f,active,cap)=>{
 const t=p.nowMs/1000,x=t<3?.325+.028*Math.sin(2*Math.PI*7*t):t<5?.325-(t-3)*.43:-.535+.025*Math.sin(t*17);
 const shadowAnchors=Object.fromEntries(active.flatMap(c=>c.anchors.map(a=>[a.id,{...a,shadowPriority:1/Math.max(.05,Math.hypot(a.x-x,a.z-.24))}])));
 const camera={x,y:.23,z:.24,targetX:x,targetY:0,targetZ:0,width:1266,height:585,fovY:55};
 const priority=process.argv[3]!=="resident"?(_,a)=>viewAdmissionPriority(a,cal,camera):null;
 const q=composeResidentLitter(p,shadowAnchors,{cap,shadowCap:Math.min(1200,Math.floor(cap*.3)),nowMs:p.nowMs,previous,priority});
 const a=q.admission;
 for(const [id,v] of Object.entries(a.items))if(previous?.admission.items[id]&&previous.admission.items[id].lod!==v.lod)swaps++;
 spawned+=a.added.length;removed+=a.removed.length;
 maxPending=Math.max(maxPending,Object.keys(a.pending).length);maxAdded=Math.max(maxAdded,a.added.length);
 collect({...a,spawned:a.added.length},active,cap,q.fade,q.shadow);
 if(process.argv[3]==="resident-appearance"){
 appearance=planAppearance(a,q.fade,shadowAnchors,{previous:appearance,nowMs:p.nowMs,maxActive:96});
 frames.at(-1).appearance=appearance.samples;
 }
 previous=q;
 });
 summary={mode:process.argv[3],spawned,removed,swaps,maxPending,maxAdded,remaining:Object.keys(previous.admission.items).length,desiredFrames:desired.frames};
}else summary=process.argv[3]==="streaming"?streamingScenario(anchors,cal,30,"reserve",(v,m)=>assert.ok(v,m),(p,f,a,cap)=>collect(p,a,cap,f)):scenario(anchors,cal,30,(v,m)=>assert.ok(v,m),collect);
if(!process.argv[2])throw Error("output trace path required");writeFileSync(resolve(process.argv[2]),JSON.stringify({catalog,anchors:all,frames,summary}));
console.log("M35_G3_TRACE "+JSON.stringify({anchors:Object.keys(all).length,frames:frames.length,summary}));
