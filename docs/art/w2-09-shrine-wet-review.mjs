// W2-09 portable review scene verifier and software depth preview.
// No Three/Godot runtime, textures or physical traversal are implied.
import {readFileSync,writeFileSync} from 'node:fs';
import {rgbPng,base64} from './w2-09-limestone-material.mjs';
export function reviewWetShrine(base,vault,entrance,addon){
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
 const old=[...read(base,'base'),...read(vault,'base'),...read(entrance,'base')],added=read(addon,'addon'),all=[...old,...added];
 // Orthographic directional shadow map computed from actual scene triangles.
 const lightDir=norm([-.38,.87,.31]),sx=norm(cross([0,1,0],lightDir)),sy=cross(lightDir,sx),S=512;
 const corners=all.flatMap(t=>t.v.map(v=>v.slice(0,3)));
 const xx=corners.map(p=>dot(p,sx)),yy=corners.map(p=>dot(p,sy));
 const minX=Math.min(...xx)-.3,maxX=Math.max(...xx)+.3,minY=Math.min(...yy)-.3,maxY=Math.max(...yy)+.3;
 const sp=p=>[(dot(p,sx)-minX)/(maxX-minX)*(S-1),(dot(p,sy)-minY)/(maxY-minY)*(S-1),dot(p,lightDir)];
 const shadow=new Float64Array(S*S).fill(-Infinity);
 const e=(a,b,x,y)=>(b[0]-a[0])*(y-a[1])-(b[1]-a[1])*(x-a[0]);
 for(const t of all){
  const q=t.v.map(v=>sp(v.slice(0,3))),ar=e(q[0],q[1],q[2][0],q[2][1]);if(Math.abs(ar)<1e-9)continue;
  for(let y=Math.max(0,Math.floor(Math.min(...q.map(p=>p[1]))));y<=Math.min(S-1,Math.ceil(Math.max(...q.map(p=>p[1]))));y++)for(let x=Math.max(0,Math.floor(Math.min(...q.map(p=>p[0]))));x<=Math.min(S-1,Math.ceil(Math.max(...q.map(p=>p[0]))));x++){
   const b=[e(q[1],q[2],x+.5,y+.5)/ar,e(q[2],q[0],x+.5,y+.5)/ar,e(q[0],q[1],x+.5,y+.5)/ar];if(b.some(v=>v<0))continue;
   const z=b.reduce((sum,v,j)=>sum+v*q[j][2],0),i=y*S+x;if(z>shadow[i])shadow[i]=z;
  }
 }
 function visibility(p,n){
  const q=sp(p),x=Math.floor(q[0]),y=Math.floor(q[1]),bias=.045+.025*(1-Math.max(0,dot(n,lightDir)));let visible=0,count=0;
  for(let dy=-1;dy<=1;dy++)for(let dx=-1;dx<=1;dx++){const a=x+dx,b=y+dy;if(a<0||b<0||a>=S||b>=S)continue;count++;if(q[2]+bias>=shadow[b*S+a])visible++;}
  return count?visible/count:1;
 }
 // Offline BVH: segment visibility for two warm, finite-range review lights.
 const lights=[{id:'left_sconce',p:[-1.48,1.78,-2.05],range:4.1,power:1.25,tint:[1,.67,.36]},{id:'altar_lamp',p:[1.03,1.30,-8.75],range:4.5,power:1.10,tint:[1,.72,.43]}];
 const geom=all.filter(t=>!t.water).map(t=>{const p=t.v.map(v=>v.slice(0,3));return {p,tri:t,min:[0,1,2].map(k=>Math.min(...p.map(v=>v[k]))),max:[0,1,2].map(k=>Math.max(...p.map(v=>v[k])))};});
 function buildBVH(items){
  const min=[0,1,2].map(k=>items.reduce((v,t)=>Math.min(v,t.min[k]),Infinity)),max=[0,1,2].map(k=>items.reduce((v,t)=>Math.max(v,t.max[k]),-Infinity));
  if(items.length<=8)return {min,max,items};
  const a=max.map((v,k)=>v-min[k]).reduce((best,v,k,arr)=>v>arr[best]?k:best,0);
  items.sort((x,y)=>x.min[a]+x.max[a]-y.min[a]-y.max[a]);const mid=items.length>>1;
  return {min,max,l:buildBVH(items.slice(0,mid)),r:buildBVH(items.slice(mid))};
 }
 const bvh=buildBVH(geom.slice());let rays=0,blocked=0;
 function occluded(origin,d,limit){
  function box(n){let near=0,far=limit;for(let k=0;k<3;k++){if(Math.abs(d[k])<1e-10){if(origin[k]<n.min[k]||origin[k]>n.max[k])return false;continue;}let a=(n.min[k]-origin[k])/d[k],b=(n.max[k]-origin[k])/d[k];if(a>b)[a,b]=[b,a];near=Math.max(near,a);far=Math.min(far,b);if(near>far)return false;}return true;}
  function hit(t){const [a,b,c]=t.p,e1=sub(b,a),e2=sub(c,a),h=cross(d,e2),det=dot(e1,h);if(Math.abs(det)<1e-9)return false;const inv=1/det,q=sub(origin,a),u=dot(q,h)*inv;if(u<0||u>1)return false;const k=cross(q,e1),v=dot(d,k)*inv;if(v<0||u+v>1)return false;const dist=dot(e2,k)*inv;return dist>.008&&dist<limit;}
  function visit(n){return box(n)&&(n.items?n.items.some(hit):visit(n.l)||visit(n.r));}
  rays++;const yes=visit(bvh);if(yes)blocked++;return yes;
 }
 function localLight(p,n){
  const out=[0,0,0],o=p.map((x,k)=>x+n[k]*.025);
  for(const l of lights){const v=sub(l.p,o),dist=Math.hypot(...v);if(dist>=l.range||dist<.03)continue;const d=v.map(x=>x/dist),cos=Math.max(0,dot(n,d));if(cos===0||occluded(o,d,dist-.025))continue;const fall=(1-dist/l.range)**2*l.power/(.40+dist*dist);for(let k=0;k<3;k++)out[k]+=l.tint[k]*fall*cos;}
  return out;
 }
 // Artist-selected ambient gradient: approximation, NOT solved indirect light.
 function fill(p,n){const openness=Math.max(0,Math.min(1,(p[2]+1)/3)),up=Math.max(0,n[1]);return [.26+.07*openness+.03*up,.27+.07*openness+.04*up,.29+.06*openness+.06*up];}
 // One-bounce nearest triangle ray, excluding water surfaces themselves.
 let reflectedRays=0,reflectedHits=0;
 function reflection(o,d){
  let limit=40,best=null;reflectedRays++;
  function box(n){let near=0,far=limit;for(let k=0;k<3;k++){if(Math.abs(d[k])<1e-10){if(o[k]<n.min[k]||o[k]>n.max[k])return false;continue;}let a=(n.min[k]-o[k])/d[k],b=(n.max[k]-o[k])/d[k];if(a>b)[a,b]=[b,a];near=Math.max(near,a);far=Math.min(far,b);if(near>far)return false;}return true;}
  function hit(t){const [a,b,c]=t.p,e1=sub(b,a),e2=sub(c,a),h=cross(d,e2),det=dot(e1,h);if(Math.abs(det)<1e-9)return;const inv=1/det,q=sub(o,a),u=dot(q,h)*inv;if(u<0||u>1)return;const k=cross(q,e1),v=dot(d,k)*inv;if(v<0||u+v>1)return;const z=dot(e2,k)*inv;if(z>.008&&z<limit){limit=z;best=t.tri;}}
  function visit(n){if(!box(n))return;if(n.items)n.items.forEach(hit);else{visit(n.l);visit(n.r);}}
  visit(bvh);if(!best)return [.23,.32,.39];reflectedHits++;
  const v=best.v[0],n=v.slice(3,6),p=o.map((x,k)=>x+d[k]*limit),lit=.25+.75*Math.max(0,dot(n,lightDir))*visibility(p,n);
  return v.slice(12,15).map((x,k)=>x*(best.organic?1:[.68,.65,.56][k]**2.2)*lit);
 }
 function waterColor(p,eye,base){
  const view=norm(sub(eye,p)),n=norm([.035*Math.sin(p[0]*17+p[2]*11),1,.045*Math.cos(p[2]*15-p[0]*7)]),cos=Math.max(0,dot(n,view)),dir=n.map((x,k)=>2*cos*x-view[k]);
  const F=.0204+(1-.0204)*(1-cos)**5;
  const refl=reflection(p.map((x,k)=>x+n[k]*.008),dir);
  return base.map((v,k)=>v*(1-F)+refl[k]*F);
 }
 function raster(tris,eye,target,mode,W=280,H=200){
  const f=norm(sub(target,eye)),r=norm(cross(f,[0,1,0])),u=cross(r,f),scale=H/(2*Math.tan(35*Math.PI/180)),depth=new Float64Array(W*H).fill(Infinity),owner=new Uint8Array(W*H),shadeMask=new Float32Array(W*H).fill(1),surface=new Uint8Array(W*H),normals=new Float32Array(W*H*3),colors=new Float32Array(W*H*3),rgb=new Uint8Array(W*H*3);
  for(let y=0;y<H;y++)for(let x=0;x<W;x++)rgb.set([36+Math.round(y/H*13),43+Math.round(y/H*9),47+Math.round(y/H*6)],(y*W+x)*3);
  const edge=(a,b,x,y)=>(b[0]-a[0])*(y-a[1])-(b[1]-a[1])*(x-a[0]),light=lightDir;
  let clipped=0;const near=.15;
  for(const tri of tris){
   const v=tri.v,raw=v.map(a=>{const d=sub(a.slice(0,3),eye);return [dot(d,r),dot(d,u),dot(d,f)];});const poly=[];
   for(let k=0;k<3;k++){const a=raw[k],b=raw[(k+1)%3],ia=a[2]>=near,ib=b[2]>=near;if(ia)poly.push(a);if(ia!==ib){const t=(near-a[2])/(b[2]-a[2]);poly.push(a.map((x,j)=>x+t*(b[j]-x)));}}
   if(raw.some(a=>a[2]<near))clipped++;
   if(poly.length<3)continue;
   const n=v[0].slice(3,6),diffuse=.32+.68*Math.max(0,dot(n,light));
   const col=tri.organic?v[0].slice(12,15).map(c=>Math.round(255*Math.pow(Math.min(1,c*diffuse),1/2.2))):tri.water?[.55,.80,.75].map((c,k)=>Math.round(255*Math.pow(c*v[0][12+k]*diffuse,1/2.2))):[.68,.65,.56].map((c,k)=>Math.round(255*Math.pow(Math.min(1,c**2.2*v[0][12+k]*diffuse),1/2.2)));
   const projected=poly.map(a=>[W/2+scale*a[0]/a[2],H/2-scale*a[1]/a[2],a[2]]);
   for(let k=1;k<projected.length-1;k++){
    const q=[projected[0],projected[k],projected[k+1]],ar=edge(q[0],q[1],q[2][0],q[2][1]);if(Math.abs(ar)<1e-8)continue;
    for(let y=Math.max(0,Math.floor(Math.min(...q.map(a=>a[1]))));y<=Math.min(H-1,Math.ceil(Math.max(...q.map(a=>a[1]))));y++)for(let x=Math.max(0,Math.floor(Math.min(...q.map(a=>a[0]))));x<=Math.min(W-1,Math.ceil(Math.max(...q.map(a=>a[0]))));x++){
     const b=[edge(q[1],q[2],x+.5,y+.5)/ar,edge(q[2],q[0],x+.5,y+.5)/ar,edge(q[0],q[1],x+.5,y+.5)/ar];if(b.some(a=>a<0))continue;
     const z=1/b.reduce((s,a,j)=>s+a/q[j][2],0),i=y*W+x;if(z>=depth[i])continue;depth[i]=z;owner[i]=tri.kind==='addon'?2:1;surface[i]=tri.water?2:tri.organic?3:1;normals.set(n,i*3);colors.set(col.map(c=>(c/255)**2.2/diffuse),i*3);
    }
   }
  }
  const lum=[];let bright=0,dark=0;const rayStart=reflectedRays,hitStart=reflectedHits;for(let i=0;i<owner.length;i++){if(!owner[i])continue;const x=i%W,y=Math.floor(i/W),z=depth[i],n=Array.from(normals.slice(i*3,i*3+3)),world=eye.map((a,j)=>a+f[j]*z+r[j]*(x+.5-W/2)*z/scale+u[j]*(H/2-y-.5)*z/scale),vis=visibility(world,n),direct=Math.max(0,dot(n,light))*vis,ambient=fill(world,n),local=localLight(world,n);shadeMask[i]=vis;let linear=ambient.map((a,k)=>colors[i*3+k]*(a+.82*direct*[1.09,1,.91][k]+local[k]));if(mode==='Wet + reflections'&&surface[i]===1){const wet=Math.max(0,1-world[1]/.8)*(.60+.20*Math.sin(world[0]*5+world[2]*2));const V=norm(sub(eye,world)),H=norm(V.map((v,k)=>v+lightDir[k]));const spec=.14*wet*vis*Math.max(0,dot(n,H))**24;linear=linear.map((v,k)=>v*(1-wet*[.43,.38,.31][k])+spec);}if(mode==='Wet + reflections'&&surface[i]===2)linear=waterColor(world,eye,linear);const col=linear.map(v=>Math.round(255*Math.min(1,Math.max(0,v))**(1/2.2)));rgb.set(col,i*3);const l=.2126*col[0]+.7152*col[1]+.0722*col[2];lum.push(l);if(l<65)dark++;if(l>220)bright++;}lum.sort((a,b)=>a-b);const metrics={p10:lum[Math.floor(lum.length*.1)],median:lum[Math.floor(lum.length*.5)],p90:lum[Math.floor(lum.length*.9)],dark,bright,waterPixels:surface.filter(x=>x===2).length,reflectionRays:reflectedRays-rayStart,reflectionHits:reflectedHits-hitStart};
  return {rgb,metrics,basePixels:owner.filter(v=>v===1).length,addonPixels:owner.filter(v=>v===2).length,clipped,shadowPixels:shadeMask.filter((v,i)=>owner[i]&&v<.5).length};
 }
 const views=[{label:'Basin oblique',eye:[4.8,1.9,.5],target:[2.9,.15,-1.9]},{label:'Basin low view',eye:[4.15,.78,-.65],target:[2.85,.16,-2.2]},{label:'Interior damp stone',eye:[0,1.65,-1],target:[0,.7,-6]}];
 const panels=[];for(const view of views)for(const version of ['Dry + opaque water','Wet + reflections']){
  const p=raster(all,view.eye,view.target,version);panels.push({label:view.label+' / '+version,...p});
 }
 const svg='<svg xmlns="http://www.w3.org/2000/svg" width="1168" height="704"><rect width="1168" height="704" fill="#202421"/><text x="24" y="32" fill="#eee8db" font-family="sans-serif" font-size="22">W2-09 | Wet stone and water study</text><text x="24" y="55" fill="#b9bcb5" font-family="sans-serif" font-size="13">CPU depth raster of committed geometry · CPU single-bounce geometry reflection · no refraction or engine render</text>'+panels.map((p,i)=>'<image x="'+(24+Math.floor(i/2)*380)+'" y="'+(72+i%2*310)+'" width="360" height="257" href="data:image/png;base64,'+base64(rgbPng(280,200,p.rgb))+'"/><text x="'+(24+Math.floor(i/2)*380)+'" y="'+(347+i%2*310)+'" font-family="sans-serif" font-size="13" fill="#eee8db">'+p.label+'</text>').join('')+'</svg>';
 return {svg,receipt:{checks,baseTriangles:old.length,addedTriangles:added.length,totalTriangles:all.length,lights,rays,blocked,reflectedRays,reflectedHits,panels:panels.map(({label,basePixels,addonPixels,clipped,shadowPixels,metrics})=>({label,basePixels,addonPixels,clipped,shadowPixels,metrics}))}};
}
if(process.argv.includes('--write')){const read=name=>JSON.parse(readFileSync(new URL(name,import.meta.url),'utf8'));const r=reviewWetShrine(...['w2-09-shrine-gallery.gltf','w2-09-shrine-vault-addon.gltf','w2-09-shrine-entrance-addon.gltf','w2-09-shrine-overgrowth-lod1.gltf'].map(read));writeFileSync(new URL('./w2-09-shrine-wet-ab.svg',import.meta.url),r.svg);console.log(JSON.stringify(r.receipt,null,2));}
