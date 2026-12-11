// W2-09 isolated ecological aging overlay, no world spawn or terrain claims.
import {base64} from './w2-09-limestone-material.mjs';
export function buildOvergrowth({lod=0}={}){
 if(![0,1].includes(lod))throw Error('Unsupported foliage LOD');
 const groups=[{name:'woody_roots',rows:[],indices:[],pieces:[]},{name:'fern_leaves',rows:[],indices:[],pieces:[]}];
 const [wood,leaf]=groups;
 const sub=(a,b)=>a.map((x,i)=>x-b[i]),cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]],dot=(a,b)=>a.reduce((s,x,i)=>s+x*b[i],0);
 const norm=a=>{const l=Math.hypot(...a);if(l<1e-9)throw Error('degenerate');return a.map(x=>x/l);};
 const add=(a,b)=>a.map((x,i)=>x+b[i]),mul=(a,s)=>a.map(x=>x*s);
 const hash=(n,s=0)=>{let h=Math.imul(n+721,0x45d9f3b)^Math.imul(s+211,0x119de1f3);h=Math.imul(h^(h>>>16),0x45d9f3b);return((h^(h>>>16))>>>0)/4294967295;};
 function tri(g,a,b,c,tint){
  const n=norm(cross(sub(b,a),sub(c,a))),ref=Math.abs(n[1])>.95?[0,0,1]:[0,1,0],t=norm(cross(ref,n)),bt=cross(n,t),i=g.rows.length;
  for(const p of [a,b,c])g.rows.push([...p,...n,dot(p,t),dot(p,bt),...t,1,...tint]);
  g.indices.push(i,i+1,i+2);
 }
 function piece(g,name,start,points){
  g.pieces.push({name,firstTriangle:start,triangles:g.indices.length/3-start,min:[0,1,2].map(i=>Math.min(...points.map(p=>p[i]))),max:[0,1,2].map(i=>Math.max(...points.map(p=>p[i])))});
 }
 // Piecewise smooth interpolation with transported frames, positive radius ends.
 function root(name,control,sides=7,tint=[.20,.13,.075]){
  const start=wood.indices.length/3,pts=[];
  for(let j=0;j<control.length-1;j++)for(let k=0;k<4;k++){
   const t=k/4,p0=control[Math.max(0,j-1)],p1=control[j],p2=control[j+1],p3=control[Math.min(control.length-1,j+2)];
   pts.push(p1.map((v,i)=>i===3?v+(p2[i]-v)*t:.5*((2*v)+(-p0[i]+p2[i])*t+(2*p0[i]-5*v+4*p2[i]-p3[i])*t*t+(-p0[i]+3*v-3*p2[i]+p3[i])*t*t*t)));
  }
  pts.push(control.at(-1));let previous=null;const rings=[];
  for(let i=0;i<pts.length;i++){
   const p=pts[i],axis=norm(sub(pts[Math.min(i+1,pts.length-1)].slice(0,3),pts[Math.max(i-1,0)].slice(0,3)));
   let u=previous?sub(previous,mul(axis,dot(previous,axis))):cross(Math.abs(axis[1])>.92?[1,0,0]:[0,1,0],axis);
   if(Math.hypot(...u)<1e-7)u=cross([0,0,1],axis);
   u=norm(u);previous=u;const v=cross(axis,u);
   rings.push(Array.from({length:sides},(_,j)=>{const a=j*2*Math.PI/sides,r=p[3]*(.88+.24*hash(j,i+31));return add(p.slice(0,3),add(mul(u,r*Math.cos(a)),mul(v,r*Math.sin(a))));}));
  }
  const first=rings[0],last=rings.at(-1);
  for(let j=1;j<sides-1;j++){tri(wood,first[0],first[j+1],first[j],tint);tri(wood,last[0],last[j],last[j+1],tint);}
  for(let i=0;i<rings.length-1;i++)for(let j=0;j<sides;j++){
   const k=(j+1)%sides,c=tint.map((x,l)=>x*(.88+.22*hash(j+17*i,l+2)));
   tri(wood,rings[i][j],rings[i][k],rings[i+1][k],c);tri(wood,rings[i][j],rings[i+1][k],rings[i+1][j],c);
  }
  piece(wood,name,start,rings.flat());
 }
 // Asymmetric root curtain on the left outer wall and broken second vault.
 // All controls lie outside the central walking prism; no dangling center roots.
 root('left_ancient_root',[[-2.58,0,1.55,.19],[-2.48,.55,.65,.15],[-2.31,1.25,-.05,.13],[-2.20,2.0,-.85,.12],[-1.95,2.62,-1.50,.10],[-1.67,3.18,-2.1,.065],[-1.36,3.62,-2.45,.018]],9);
 root('left_fork',[[-2.31,1.25,-.05,.09],[-2.55,1.12,-.45,.07],[-2.70,.7,-.8,.045],[-2.89,.08,-1.05,.018]],7);
 root('ground_tendril',[[-2.58,.11,1.55,.105],[-2.37,.09,1.83,.075],[-1.90,.065,1.97,.045],[-1.22,.035,1.88,.012]],7);
 root('wall_tendril',[[-2.20,2.0,-.85,.07],[-2.05,2.13,-1.65,.05],[-1.86,1.93,-2.22,.032],[-1.70,1.56,-2.58,.009]],6);
 root('breach_root',[[1.95,2.58,-5.35,.11],[1.72,3.02,-5.67,.10],[1.43,3.45,-6.02,.07],[1.12,3.65,-6.36,.035],[.88,3.52,-6.56,.009]],7);
 root('breach_fork',[[1.43,3.45,-6.02,.055],[1.55,3.12,-6.3,.043],[1.45,2.79,-6.51,.025],[1.35,2.51,-6.62,.008]],6);
 // Fern fronds consist of curved rachis and paired tapered leaflets, true geometry.
 // Use two-sided leaf material; no alpha cards or wind simulation.
 function fern(name,x,y,z,scale,seed){
  const start=leaf.indices.length/3,points=[];
  for(let j=0;j<7;j++){
   const angle=2*Math.PI*j/7+hash(seed,j)*.28,dx=Math.cos(angle),dz=Math.sin(angle),len=scale*(.72+.28*hash(seed+1,j));
   const center=t=>[x+dx*len*t*.80,y+len*(.60*Math.sin(t*Math.PI*.82)+.09*t),z+dz*len*t*.80];
   for(let k=1;k<=7;k++){
    const t=k/8,p=center(t),next=center(Math.min(1,t+.105)),w=len*.25*Math.sin(Math.PI*t)*(.9+.2*hash(k,seed+j)),c=[.095+.055*hash(seed,k),.24+.14*hash(seed+j,k+9),.065+.045*hash(seed,k+21)];
    for(const s of [-1,1]){
     const tip=[p[0]-dz*s*w+dx*len*.075,p[1]-.018*scale,p[2]+dx*s*w+dz*len*.075];
     const mid=[(p[0]+tip[0])*.5,(p[1]+tip[1])*.5+.025*scale,(p[2]+tip[2])*.5];
     const back=center(Math.max(0,t-.035));
     if(lod===0){tri(leaf,back,tip,mid,c);tri(leaf,mid,tip,next,c);tri(leaf,back,mid,next,c);}
     else tri(leaf,back,tip,next,c);
     points.push(back,tip,next);if(lod===0)points.push(mid);
    }
   }
   const p=center(.88),q=center(1),w=.023*scale;
   const a=[p[0]-dz*w,p[1],p[2]+dx*w],b=[p[0]+dz*w,p[1],p[2]-dx*w];
   tri(leaf,a,b,q,[.14,.35,.08]);points.push(a,b,q);
  }
  piece(leaf,name,start,points);
 }
 const patches=[[-2.72,0,1.78,.66],[-2.17,0,1.82,.48],[-2.12,0,-.73,.55],[-2.04,0,-3.55,.42],[-1.52,0,-7.35,.39],[2.24,0,-4.35,.51],[2.16,0,-7.43,.45],[1.67,0,-9.75,.34]];
 patches.forEach((p,i)=>fern('fern_'+i,...p,61+i*13));
 const g={asset:{version:'2.0',generator:'Trail Frontier W2-09 overgrowth study'},scene:0,scenes:[{nodes:[0,1]}],nodes:[],meshes:[],buffers:[],bufferViews:[],accessors:[],materials:[
 {name:'root_bark_vertex_color',pbrMetallicRoughness:{metallicFactor:0,roughnessFactor:.91}},
 {name:'fern_vertex_color',pbrMetallicRoughness:{metallicFactor:0,roughnessFactor:.78},doubleSided:true}],
 extras:{purpose:'offline overlay, no terrain seating, wind or production approval',pieces:groups.map(m=>m.pieces)}};
 for(const [mi,m] of groups.entries()){
  const vb=m.rows.length*60,ib=m.indices.length*2,bytes=new Uint8Array(vb+ib),dv=new DataView(bytes.buffer);if(m.rows.length>65535)throw Error('index overflow');
  m.rows.forEach((r,i)=>r.forEach((x,j)=>dv.setFloat32(i*60+j*4,x,true)));m.indices.forEach((x,i)=>dv.setUint16(vb+i*2,x,true));
  const min=[0,1,2].map(j=>m.rows.reduce((a,v)=>Math.min(a,Math.fround(v[j])),Infinity)),max=[0,1,2].map(j=>m.rows.reduce((a,v)=>Math.max(a,Math.fround(v[j])),-Infinity)),ai=g.accessors.length,vi=g.bufferViews.length;
  g.buffers.push({byteLength:bytes.length,uri:'data:application/octet-stream;base64,'+base64(bytes)});
  g.bufferViews.push({buffer:mi,byteOffset:0,byteLength:vb,byteStride:60,target:34962},{buffer:mi,byteOffset:vb,byteLength:ib,target:34963});
  const attrs=[['VEC3',0],['VEC3',12],['VEC2',24],['VEC4',32],['VEC3',48]].map(([type,byteOffset])=>({bufferView:vi,byteOffset,componentType:5126,count:m.rows.length,type}));Object.assign(attrs[0],{min,max});
  g.accessors.push(...attrs,{bufferView:vi+1,componentType:5123,count:m.indices.length,type:'SCALAR',min:[0],max:[m.rows.length-1]});
  g.meshes.push({name:m.name,primitives:[{attributes:{POSITION:ai,NORMAL:ai+1,TEXCOORD_0:ai+2,TANGENT:ai+3,COLOR_0:ai+4},indices:ai+5,material:mi}]});g.nodes.push({name:m.name,mesh:mi});
 }
 return {gltf:g,groups};
}
