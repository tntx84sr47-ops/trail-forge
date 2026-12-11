// W2-09 portable review scene verifier and software depth preview.
// No Three/Godot runtime, textures or physical traversal are implied.
import {readFileSync,writeFileSync} from 'node:fs';
import {rgbPng,base64} from './w2-09-limestone-material.mjs';
export function reviewFoliageLOD(base,vault,entrance,high,low){
 function decode(s){const abc='ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/',o=[];s=s.split(',')[1];for(let i=0;i<s.length;i+=4){const v=(abc.indexOf(s[i])<<18)|(abc.indexOf(s[i+1])<<12)|(Math.max(0,abc.indexOf(s[i+2]))<<6)|Math.max(0,abc.indexOf(s[i+3]));o.push(v>>16&255);if(s[i+2]!=='=')o.push(v>>8&255);if(s[i+3]!=='=')o.push(v&255);}return Uint8Array.from(o);}
 const sub=(a,b)=>a.map((x,i)=>x-b[i]),dot=(a,b)=>a.reduce((s,x,i)=>s+x*b[i],0),cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]],norm=a=>{const l=Math.hypot(...a);if(!(l>1e-10))throw Error('degenerate');return a.map(x=>x/l);};
 let checks=0;
 function read(g,kind){
  const buffers=g.buffers.map(b=>{const v=decode(b.uri);if(v.length!==b.byteLength)throw Error('buffer');return new DataView(v.buffer);});
  const meshes=g.meshes.map(m=>{const p=m.primitives[0],a=g.accessors[p.attributes.POSITION],b=g.bufferViews[a.bufferView],v=buffers[b.buffer];
   if(b.byteStride!==60||b.byteLength!==60*a.count)throw Error('vertex layout');
   const rows=Array.from({length:a.count},(_,j)=>Array.from({length:15},(_,k)=>v.getFloat32(b.byteOffset+j*60+k*4,true)));
   for(const row of rows){if(!row.every(Number.isFinite))throw Error('nonfinite');checks+=15;}
   const ix=g.accessors[p.indices],ib=g.bufferViews[ix.bufferView],id=Array.from({length:ix.count},(_,j)=>buffers[ib.buffer].getUint16(ib.byteOffset+j*2,true));if(id.length%3||id.some(x=>x>=rows.length))throw Error('index');checks+=id.length;
   for(let k=0;k<id.length;k+=3){const [a,b,c]=id.slice(k,k+3).map(x=>rows[x]);const n=cross(sub(b.slice(0,3),a.slice(0,3)),sub(c.slice(0,3),a.slice(0,3)));if(dot(norm(n),a.slice(3,6))<.9999)throw Error('winding');}
   return {rows,id};
  });
  const tris=[];for(const node of g.nodes){const m=meshes[node.mesh],p=node.translation??[0,0,0];if(node.rotation||node.scale||node.matrix)throw Error('unsupported transform');for(let i=0;i<m.id.length;i+=3)tris.push({kind,water:node.name==='basin_water',organic:node.name==='woody_roots'||node.name==='fern_leaves',v:m.id.slice(i,i+3).map(j=>{const a=m.rows[j].slice();for(let k=0;k<3;k++)a[k]+=p[k];return a;})});}return tris;
 }
 const old=[...read(base,'base'),...read(vault,'base'),...read(entrance,'base')],hi=read(high,'addon'),lo=read(low,'addon');
 function raster(tris,eye,target,W=280,H=200){
  const f=norm(sub(target,eye)),r=norm(cross(f,[0,1,0])),u=cross(r,f),scale=H/(2*Math.tan(35*Math.PI/180)),depth=new Float64Array(W*H).fill(Infinity),owner=new Uint8Array(W*H),rgb=new Uint8Array(W*H*3);
  for(let y=0;y<H;y++)for(let x=0;x<W;x++)rgb.set([36+Math.round(y/H*13),43+Math.round(y/H*9),47+Math.round(y/H*6)],(y*W+x)*3);
  const edge=(a,b,x,y)=>(b[0]-a[0])*(y-a[1])-(b[1]-a[1])*(x-a[0]),light=norm([-.45,.8,.52]);
  let clipped=0;const near=.15;
  for(const tri of tris){
   const v=tri.v,raw=v.map(a=>{const d=sub(a.slice(0,3),eye);return [dot(d,r),dot(d,u),dot(d,f)];});const poly=[];
   for(let k=0;k<3;k++){const a=raw[k],b=raw[(k+1)%3],ia=a[2]>=near,ib=b[2]>=near;if(ia)poly.push(a);if(ia!==ib){const t=(near-a[2])/(b[2]-a[2]);poly.push(a.map((x,j)=>x+t*(b[j]-x)));}}
   if(raw.some(a=>a[2]<near))clipped++;
   if(poly.length<3)continue;
   const diffuse=.32+.68*Math.max(0,dot(v[0].slice(3,6),light));
   const col=tri.organic?v[0].slice(12,15).map(c=>Math.round(255*Math.pow(Math.min(1,c*diffuse),1/2.2))):tri.water?[.55,.80,.75].map((c,k)=>Math.round(255*Math.pow(c*v[0][12+k]*diffuse,1/2.2))):[.68,.65,.56].map((c,k)=>Math.round(255*Math.pow(Math.min(1,c**2.2*v[0][12+k]*diffuse),1/2.2)));
   const projected=poly.map(a=>[W/2+scale*a[0]/a[2],H/2-scale*a[1]/a[2],a[2]]);
   for(let k=1;k<projected.length-1;k++){
    const q=[projected[0],projected[k],projected[k+1]],ar=edge(q[0],q[1],q[2][0],q[2][1]);if(Math.abs(ar)<1e-8)continue;
    for(let y=Math.max(0,Math.floor(Math.min(...q.map(a=>a[1]))));y<=Math.min(H-1,Math.ceil(Math.max(...q.map(a=>a[1]))));y++)for(let x=Math.max(0,Math.floor(Math.min(...q.map(a=>a[0]))));x<=Math.min(W-1,Math.ceil(Math.max(...q.map(a=>a[0]))));x++){
     const b=[edge(q[1],q[2],x+.5,y+.5)/ar,edge(q[2],q[0],x+.5,y+.5)/ar,edge(q[0],q[1],x+.5,y+.5)/ar];if(b.some(a=>a<0))continue;
     const z=1/b.reduce((s,a,j)=>s+a/q[j][2],0),i=y*W+x;if(z>=depth[i])continue;depth[i]=z;owner[i]=tri.kind==='addon'?2:1;rgb.set(col,i*3);
    }
   }
  }
  return {rgb,owner,basePixels:owner.filter(v=>v===1).length,addonPixels:owner.filter(v=>v===2).length,clipped};
 }
 const views=[{label:'Arrival',eye:[0,1.65,7.5],target:[0,1.65,-1]},{label:'Left wall and roots',eye:[-6,2.7,3.5],target:[-1.8,1.3,-1]},{label:'Fern close-up',eye:[-3.8,.8,3.1],target:[-2.5,.18,1.8]}];
 const panels=[],comparison=[];for(const view of views){
  const a=raster([...old,...hi],view.eye,view.target),b=raster([...old,...lo],view.eye,view.target);let intersection=0,union=0;for(let i=0;i<a.owner.length;i++){intersection+=a.owner[i]===2&&b.owner[i]===2?1:0;union+=a.owner[i]===2||b.owner[i]===2?1:0;}comparison.push({view:view.label,high:a.addonPixels,low:b.addonPixels,iou:union?intersection/union:null});panels.push({label:view.label+' / LOD0',...a},{label:view.label+' / LOD1',...b});
 }
 const svg='<svg xmlns="http://www.w3.org/2000/svg" width="1168" height="704"><rect width="1168" height="704" fill="#202421"/><text x="24" y="32" fill="#eee8db" font-family="sans-serif" font-size="22">W2-09 | Foliage LOD0 vs LOD1</text><text x="24" y="55" fill="#b9bcb5" font-family="sans-serif" font-size="13">CPU depth raster of committed geometry · simplified lighting · no engine, textures or water reflections</text>'+panels.map((p,i)=>'<image x="'+(24+Math.floor(i/2)*380)+'" y="'+(72+i%2*310)+'" width="360" height="257" href="data:image/png;base64,'+base64(rgbPng(280,200,p.rgb))+'"/><text x="'+(24+Math.floor(i/2)*380)+'" y="'+(347+i%2*310)+'" font-family="sans-serif" font-size="13" fill="#eee8db">'+p.label+'</text>').join('')+'</svg>';
 return {svg,receipt:{checks,baseTriangles:old.length,highTriangles:hi.length,lowTriangles:lo.length,comparison,panels:panels.map(({label,basePixels,addonPixels,clipped})=>({label,basePixels,addonPixels,clipped}))}};
}
if(process.argv.includes('--write')){const read=name=>JSON.parse(readFileSync(new URL(name,import.meta.url),'utf8'));const r=reviewFoliageLOD(...['w2-09-shrine-gallery.gltf','w2-09-shrine-vault-addon.gltf','w2-09-shrine-entrance-addon.gltf','w2-09-shrine-overgrowth-addon.gltf','w2-09-shrine-overgrowth-lod1.gltf'].map(read));writeFileSync(new URL('./w2-09-shrine-foliage-lod-ab.svg',import.meta.url),r.svg);console.log(JSON.stringify(r.receipt,null,2));}
