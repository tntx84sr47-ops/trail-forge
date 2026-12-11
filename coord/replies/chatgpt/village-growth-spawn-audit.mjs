// Review only 5957fea2f3abced38f1e2c89c3da9cfe4044ddf2: growthTick spawn ring vs Golden building circles.
// No actual world growth, wet terrain, NPC density or save test.
// Run: node coord/replies/chatgpt/village-growth-spawn-audit.mjs
import { readFileSync } from 'node:fs';
function audit(g){let obs=g.village.buildings.filter(b=>b.r>0),v=g.village;const clear=(x,z,wet)=>!wet?.(x,z)&&obs.every(b=>Math.hypot(x-b.x,z-b.z)>=b.r+.35);function choose(a,wet){for(let r of [4,5.5,7])for(let k=0;k<16;k++){let t=a+(k%2?-1:1)*Math.ceil(k/2)*Math.PI/8,x=v.cx+Math.cos(t)*r,z=v.cz+Math.sin(t)*r;if(clear(x,z,wet))return{x,z,r,t}}return null}
let n=3600,oldBad=0,oldInside=0,newBad=0,changed=0,notFound=0,allWet=0,used={};for(let i=0;i<n;i++){let a=i/n*Math.PI*2,x=v.cx+Math.cos(a)*4,z=v.cz+Math.sin(a)*4;if(!clear(x,z))oldBad++;if(obs.some(b=>Math.hypot(x-b.x,z-b.z)<b.r))oldInside++;let p=choose(a);if(!p)notFound++;else{if(!clear(p.x,p.z))newBad++;if(p.t!==a||p.r!==4)changed++;used[p.r]=(used[p.r]??0)+1}if(!choose(a,()=>true))allWet++}return{n,oldBad,oldInside,newBad,changed,notFound,allWet,used}}
console.log(JSON.stringify(audit(JSON.parse(readFileSync(process.argv[2]??'godot/data/golden-v2-s42.json','utf8'))),null,2));
