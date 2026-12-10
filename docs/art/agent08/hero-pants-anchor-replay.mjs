// Analytic live attachment reference displacement; no surface collision/renderer acceptance.
import {readFileSync} from 'node:fs';
import {resolve,dirname} from 'node:path';
import {fileURLToPath} from 'node:url';
import assert from 'node:assert/strict';
const root=resolve(dirname(fileURLToPath(import.meta.url)),'../../..');
function replay(hero,gear,art,pose,ground,appearance,wardrobe){
 const must=(v,m)=>{if(!v)throw Error(m);return v;};
 must(hero.includes("body.add(gearSock.pants)")&&hero.includes("gearSock.pants.position.y = HIP_Y")&&hero.includes("hip.position.set(side * hipW, HIP_Y - 0.02, 0)")&&gear.includes("Object.assign(BUILD, WORN_ART_BUILDERS)"),"attachment source changed");
 const hy=Number(must(hero.match(/const HIP_Y = ([\d.]+)/),"hip y")[1]);
 const [px,py]=must(art.match(/b\.cyl\(\[s\*([\d.]+),(-?[\d.]+),0\],\.112,\.09,\.28/),"pants descriptor").slice(1).map(Number);
 const [fw,mw]=must(hero.match(/const hipW = female \? ([\d.]+) : ([\d.]+)/),"hip width").slice(1).map(Number);
 const ry=must(pose.match(/a === 'ride_horse'\) \{([\s\S]*?)\} else if/),"ride")[1];
 const sy=must(pose.match(/a === 'sleep' \|\| a === 'sit'\) \{([\s\S]*?)\} else/),"sit")[1];
 const read=(s,k)=>Number(must(s.match(new RegExp("T\\."+k+" = (-?[\\d.]+)")),"pose "+k)[1]);
 const walking=Number(must(ground.match(/t\.hLx=-s\*([\d.]+)\*blend/),"gait")[1]);
 const jump=Number(must(ground.match(/t\.hLx=(-?[\d.]+)\*launch/),"jump")[1]);
 const bodyScale=must(appearance.match(/BODY_SCALE[^=]+= (\{[^\n]+\})/),"scale")[1];
 const kinds=new Function("return ("+bodyScale+")")();
 const poses=[["idle",0,0],["walk peak",walking,0],["walk reverse",-walking,0],["jump launch",jump,0],["ride",read(ry,"hRx"),read(ry,"hRz")],["sit",read(sy,"hRx"),0]];
 const out=[];
 for(const [sex,hip] of [["male",mw],["female",fw]])for(const h of [0,.5,1])for(const build of [0,.5,1])for(const [kind,rs] of Object.entries(kinds))for(const [label,rx,rz] of poses)for(const side of [-1,1]){
  const v=[side*(px-hip),py+.02,0],cos=Math.cos,sin=Math.sin;const z=side*rz;
  // Three default XYZ Euler with Y=0: apply Rz first, then Rx. Reference point on art thigh panel, not skin collision.
  const x=v[0]*cos(z)-v[1]*sin(z),y=v[0]*sin(z)+v[1]*cos(z),w=[x,y*cos(rx),y*sin(rx)];
  const hs=(.93+(.14*h))*(sex==="female"?.95:1),ws=.94+.16*build;
  const distance=Math.hypot((w[0]-v[0])*ws,(w[1]-v[1])*hs,(w[2]-v[2])*ws)*rs;
  out.push({sex,h,build,kind,label,side,distance});
 }
 return {hy,px,py,rows:out};
}
const result=replay(...["client/src/actors/hero-adult.ts","client/src/actors/gear-meshes.ts","client/src/render/gfx/equipment-art.ts","client/src/actors/pose.ts","client/src/actors/grounding.ts","shared/appearance.ts","client/src/actors/appearance/index.ts"].map(p=>readFileSync(resolve(root,p),'utf8')));
assert.equal(result.rows.length,648);assert.ok(result.rows.every(x=>Number.isFinite(x.distance)));assert.ok(result.rows.filter(x=>x.label==='idle').every(x=>x.distance===0));assert.ok(result.rows.filter(x=>x.label==='ride').every(x=>x.distance>0));console.log(JSON.stringify(result,null,2));
