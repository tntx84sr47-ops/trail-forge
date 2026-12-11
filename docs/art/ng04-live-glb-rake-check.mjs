/** Run from repo: node docs/art/ng04-live-glb-rake-check.mjs (original generator + current original GLBs). */
import { readFileSync } from 'node:fs';
function capture(src){
 const cut=src.indexOf("function writeGlb("),b=src.indexOf("const BLD_MATS ="),e=src.indexOf("// ---- Rocks:");
 if(cut<0||b<0||e<0)throw Error("cut");
 const prefix=src.slice(0,cut).replace(/^import .*\n/gm,"").replace(/^const root = .*\n/m,"");
 const calls=src.slice(b,e).replace(/function bld\(name, model\) \{[\s\S]*?\n\}/,"function bld(name, model) { out[name]=model; }");
 return new Function("const out={};\n"+prefix+"\n"+calls+"\nreturn out;")();
}
function audit(src,old,nu,readGlb) {
 if(!src.includes(old)||src.indexOf(old)!==src.lastIndexOf(old))throw Error("preimage");
 const updated=src.replace(old,nu);if(updated.replace(nu,old)!==src)throw Error("reverse");
 const before=capture(src),after=capture(updated);let checks=0,assetValues=0;const ok=(x,m)=>{checks++;if(!x)throw Error(m)};
 const triKey=(p,i)=>JSON.stringify([p.pos.slice(i,i+9),p.nor.slice(i,i+9),p.col.slice(i,i+9)]);
 const reports=[];
 for(const name of Object.keys(before)){
  const b=before[name],c=after[name],main=b.prims.get("main"),cm=c.prims.get("main"),counts=new Map();
  for(let i=0;i<main.pos.length;i+=9){const k=triKey(main,i);counts.set(k,(counts.get(k)||0)+1);}
  const added=[];for(let i=0;i<cm.pos.length;i+=9){const k=triKey(cm,i),n=counts.get(k)||0;if(n)counts.set(k,n-1);else added.push(i);}
  const removed=[...counts.values()].reduce((a,b)=>a+b,0);
  for(const key of b.prims.keys())if(key!=="main")ok(JSON.stringify(b.prims.get(key))===JSON.stringify(c.prims.get(key)),"wall/glass changed "+name);
  ok(removed===(name==="tower"?0:20),"removed "+name+" "+removed);ok(added.length===(name==="tower"?0:48),"added "+name+" "+added.length);
  for(const i of added){const p=cm.pos.slice(i,i+9),n=cm.nor.slice(i,i+3),u=[p[3]-p[0],p[4]-p[1],p[5]-p[2]],v=[p[6]-p[0],p[7]-p[1],p[8]-p[2]],cross=[u[1]*v[2]-u[2]*v[1],u[2]*v[0]-u[0]*v[2],u[0]*v[1]-u[1]*v[0]],l=Math.hypot(...cross);ok(l>1e-7,"degenerate");ok(p.every(Number.isFinite),"finite");ok(cross.reduce((a,b,j)=>a+b*n[j],0)/l>.9999,"normal");}
  const bounds=p=>[0,1,2].map(k=>{const v=p.pos.filter((_,i)=>i%3===k);return [Math.min(...v),Math.max(...v)]});
  const ob=bounds(main),nb=bounds(cm);ok(nb.every((v,k)=>v[0]>=ob[k][0]-1e-9&&v[1]<=ob[k][1]+1e-9),"bounds expanded");
  if(readGlb){
    const bytes=readGlb(name),d=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength);
    ok(d.getUint32(0,true)===0x46546c67&&d.getUint32(4,true)===2&&d.getUint32(8,true)===bytes.length,"glb header");
    const jsonLen=d.getUint32(12,true),j=JSON.parse(String.fromCharCode(...bytes.subarray(20,20+jsonLen))),bin=28+jsonLen;
    for(const primitive of j.meshes[0].primitives){
     const p=b.prims.get(j.materials[primitive.material].name);ok(!!p,"part");
     for(const [key,values] of [["POSITION",p.pos],["NORMAL",p.nor],["COLOR_0",p.col]]){
      const a=j.accessors[primitive.attributes[key]],v=j.bufferViews[a.bufferView];ok(a.count*3===values.length&&a.componentType===5126,"accessor");
      for(let i=0;i<values.length;i++){if(d.getFloat32(bin+(v.byteOffset||0)+(a.byteOffset||0)+i*4,true)!==Math.fround(values[i]))throw Error("asset differs "+name+" "+key+" "+i);assetValues++;}
     }
    }
  }
  reports.push({name,old:main.pos.length/9,new:cm.pos.length/9,removed,added:added.length,oldZ:ob[2],newZ:nb[2]});
 }
 return {checks,assetValues,reports};
}
const source=readFileSync('scripts/gen-models.mjs','utf8');
const patch=readFileSync('docs/art/NG04-live-glb-rake-board-review.patch','utf8');
const old=patch.split('\n').filter(l=>l.startsWith('-')&&!l.startsWith('---')).map(l=>l.slice(1)).join('\n');
const nu=patch.split('\n').filter(l=>l.startsWith('+')&&!l.startsWith('+++')).map(l=>l.slice(1)).join('\n');
console.log(JSON.stringify(audit(source,old,nu,n=>readFileSync('client/public/assets/village/'+n+'.glb')),null,2));
