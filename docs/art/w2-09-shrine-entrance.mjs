// W2-09 offline entrance study: paired guardian stelae, carved profiles,
// planted stone margins and still-water basins. Not gameplay/world placement.
import {exportArch} from './w2-09-shrine-arch-export.mjs';
import {base64} from './w2-09-limestone-material.mjs';
export function buildEntrance(){
 const ref=exportArch({lod:1}).gltf,groups=[{name:'entrance_stone',rows:[],indices:[],pieces:[]},{name:'basin_water',rows:[],indices:[],pieces:[]}];
 const sub=(a,b)=>a.map((x,i)=>x-b[i]),cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]],dot=(a,b)=>a.reduce((s,x,i)=>s+x*b[i],0),norm=a=>{const l=Math.hypot(...a);if(l<1e-10)throw Error('degenerate');return a.map(x=>x/l);};
 function face(g,p,c){
  const n=norm(cross(sub(p[1],p[0]),sub(p[2],p[0]))),up=Math.abs(n[1])>.95?[0,0,1]:[0,1,0],t=norm(cross(up,n)),b=cross(n,t),i=g.rows.length;
  for(const v of p)g.rows.push([...v,...n,dot(v,t)/2,dot(v,b)/2,...t,1,...c]);
  for(let j=1;j<p.length-1;j++)g.indices.push(i,i+j,i+j+1);
 }
 const stone=groups[0],water=groups[1],gray=[.81,.83,.77],trim=[.98,.95,.82],dark=[.53,.59,.52],moss=[.38,.55,.32];
 function record(g,name,start,p){g.pieces.push({name,firstTriangle:start,triangles:g.indices.length/3-start,min:[0,1,2].map(k=>Math.min(...p.map(v=>v[k]))),max:[0,1,2].map(k=>Math.max(...p.map(v=>v[k])))});}
 function prism(name,poly,z0,z1,transform,c){
  const g=stone,start=g.indices.length/3,lo=poly.map(p=>transform([p[0],p[1],z0])),hi=poly.map(p=>transform([p[0],p[1],z1]));
  face(g,lo.slice().reverse(),c);face(g,hi,c);
  for(let j=0;j<poly.length;j++){const k=(j+1)%poly.length;face(g,[lo[j],lo[k],hi[k],hi[j]],c);}
  record(g,name,start,[...lo,...hi]);
 }
 const identity=p=>p;
 function block(name,x0,y0,z0,x1,y1,z1,c,chip=.04){
  const d=Math.min(chip,(x1-x0)*.2,(y1-y0)*.2);
  prism(name,[[x0+d,y0],[x1-d,y0],[x1,y0+d],[x1,y1-d],[x1-d,y1],[x0+d,y1],[x0,y1-d],[x0,y0+d]],z0,z1,identity,c);
 }
 // Closed faceted lathe around Y; ring order is clockwise seen from above.
 function lathe(name,x,z,profile,n,c,turn=Math.PI/8){
  const g=stone,start=g.indices.length/3;
  if(profile.some(p=>p[0]<=0)||profile.some((p,i)=>i&&p[1]<=profile[i-1][1]))throw Error('bad profile '+name);
  const rings=profile.map(([rad,y])=>Array.from({length:n},(_,k)=>[x+rad*Math.cos(turn+2*Math.PI*k/n),y,z+rad*Math.sin(turn+2*Math.PI*k/n)]));
  face(g,rings[0],c);face(g,rings.at(-1).slice().reverse(),c);
  for(let k=0;k<rings.length-1;k++)for(let j=0;j<n;j++){const m=(j+1)%n;face(g,[rings[k][j],rings[k+1][j],rings[k+1][m],rings[k][m]],c);}
  record(g,name,start,rings.flat());
 }
 for(const side of [-1,1]){
  const x=side*2.55,z=.92,s=side<0?'L':'R';
  block('guardian_foundation_'+s,x-.69,-.23,z-.70,x+.69,0,z+.70,dark);
  lathe('base_'+s,x,z,[[.57,0],[.64,.07],[.64,.17],[.53,.24],[.48,.31]],8,gray);
  lathe('plinth_'+s,x,z,[[.46,.31],[.46,.64],[.52,.69],[.52,.77],[.40,.83]],8,trim);
  // The narrow stela body tapers into the shoulders and hood. Fictional mask,
  // not a copy of a historical deity; no gameplay identity assigned.
  lathe('body_'+s,x,z,[[.37,.83],[.36,.99],[.31,1.66],[.43,1.90],[.38,2.09],[.24,2.21]],8,gray);
  lathe('hood_'+s,x,z,[[.25,2.16],[.37,2.29],[.40,2.54],[.32,2.79],[.15,2.98],[.055,3.04]],10,gray,Math.PI/10);
  const tr=([u,v,t])=>[x+u,v,z+t];
  prism('mask_'+s,[[-.19,2.29],[.19,2.29],[.23,2.47],[.18,2.63],[0,2.73],[-.18,2.63],[-.23,2.47]],.29,.39,tr,trim);
  for(const k of [-1,1]){
   const u=k*.10;
   prism('eye_'+s+'_'+k,[[u-.052,2.49],[u+.052,2.49],[u+.036,2.53],[u-.036,2.53]],.39,.413,tr,dark);
   prism('brow_'+s+'_'+k,[[u-.07,2.55],[u+.07,2.55],[u+.04,2.59],[u-.045,2.59]],.39,.43,tr,gray);
   prism('chest_strap_'+s+'_'+k,[[k*.07-.032,1.12],[k*.07+.032,1.12],[k*.22+.032,1.88],[k*.22-.032,1.88]],.30,.38,tr,trim);
  }
  prism('nose_'+s,[[-.045,2.39],[.045,2.39],[.028,2.56],[-.028,2.56]],.39,.455,tr,gray);
  prism('mouth_'+s,[[-.08,2.34],[.08,2.34],[.05,2.37],[-.05,2.37]],.39,.407,tr,dark);
  prism('chest_diamond_'+s,[[0,1.29],[.16,1.55],[0,1.80],[-.16,1.55]],.31,.42,tr,trim);
  // Low external side basin, not across route. Stone rim contains water plane.
  const cx=side*2.91,x0=cx-.70,x1=cx+.70,z0=-2.94,z1=-.95;
  block('basin_foundation_'+s,x0-.04,-.24,z0-.04,x1+.04,-.04,z1+.04,dark);
  block('basin_floor_'+s,x0,-.045,z0,x1,.035,z1,gray);
  for(const [i,a,b,c,d] of [[0,x0,z0,x0+.14,z1],[1,x1-.14,z0,x1,z1],[2,x0+.14,z0,x1-.14,z0+.14],[3,x0+.14,z1-.14,x1-.14,z1]])block('basin_rim_'+s+'_'+i,a,.035,b,c,.24,d,trim,.026);
  const p=[[x0+.14,.16,z0+.14],[x0+.14,.16,z1-.14],[x1-.14,.16,z1-.14],[x1-.14,.16,z0+.14]],start=water.indices.length/3;
  face(water,p,[.12,.26,.23]);record(water,'water_'+s,start,p);
  // Small colored mineral/moss fragments around the foundation, all outside lane.
  for(let k=0;k<6;k++){
   const xx=x+Math.cos(k*Math.PI/3)*.57,zz=z+Math.sin(k*Math.PI/3)*.57;
   block('moss_'+s+'_'+k,xx-.075,.01,zz-.055,xx+.075,.055,zz+.055,moss,.018);
  }
 }
 const g={asset:{version:'2.0',generator:'Trail Frontier W2-09 entrance study'},scene:0,scenes:[{nodes:[0,1]}],nodes:[],meshes:[],buffers:[],bufferViews:[],accessors:[],images:ref.images,samplers:ref.samplers,textures:ref.textures,materials:[ref.materials[0],{name:'still_basin_water_review',pbrMetallicRoughness:{baseColorFactor:[.19,.38,.34,1],metallicFactor:0,roughnessFactor:.15},doubleSided:false}],extras:{purpose:'offline entrance overlay at identity; opaque still water proxy only; no reflection or simulation',pieces:groups.map(g=>g.pieces)}};
 for(const [mi,m] of groups.entries()){
  const vb=m.rows.length*60,ib=m.indices.length*2,bytes=new Uint8Array(vb+ib),dv=new DataView(bytes.buffer);
  if(m.rows.length>65535)throw Error('index overflow');
  m.rows.forEach((r,i)=>r.forEach((x,j)=>dv.setFloat32(i*60+j*4,x,true)));m.indices.forEach((x,i)=>dv.setUint16(vb+i*2,x,true));
  const min=[0,1,2].map(j=>m.rows.reduce((a,v)=>Math.min(a,Math.fround(v[j])),Infinity)),max=[0,1,2].map(j=>m.rows.reduce((a,v)=>Math.max(a,Math.fround(v[j])),-Infinity));
  const ai=g.accessors.length,vi=g.bufferViews.length;
  g.buffers.push({byteLength:bytes.length,uri:'data:application/octet-stream;base64,'+base64(bytes)});
  g.bufferViews.push({buffer:mi,byteOffset:0,byteLength:vb,byteStride:60,target:34962},{buffer:mi,byteOffset:vb,byteLength:ib,target:34963});
  const attrs=[['VEC3',0],['VEC3',12],['VEC2',24],['VEC4',32],['VEC3',48]].map(([type,byteOffset])=>({bufferView:vi,byteOffset,componentType:5126,count:m.rows.length,type}));Object.assign(attrs[0],{min,max});
  g.accessors.push(...attrs,{bufferView:vi+1,componentType:5123,count:m.indices.length,type:'SCALAR',min:[0],max:[m.rows.length-1]});
  g.meshes.push({name:m.name,primitives:[{attributes:{POSITION:ai,NORMAL:ai+1,TEXCOORD_0:ai+2,TANGENT:ai+3,COLOR_0:ai+4},indices:ai+5,material:mi}]});g.nodes.push({name:m.name,mesh:mi});
 }
 return {gltf:g,groups};
}
