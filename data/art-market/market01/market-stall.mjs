// Original isolated market stall art study. No runtime or collision authority.
import {marketAtlas} from './market-atlas.mjs';
function buildStall(lod=0,variant='gable'){
 if(!['gable','open','lean'].includes(variant))throw Error('variant');
 if(![0,1].includes(lod))throw Error("LOD");
 const p=[],n=[],c=[],uv=[],ix=[],add=(a,b)=>a.map((v,i)=>v+b[i]),sub=(a,b)=>a.map((v,i)=>v-b[i]),dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0),cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]],unit=a=>{let m=Math.hypot(...a);if(m<1e-12)throw Error("normal");return a.map(v=>v/m)};
 const wood=[.29,.17,.083],dark=[.21,.125,.065],cloth=variant==='lean'?[.27,.38,.29]:[.56,.42,.24];
 function vertex(q,N,col,u=0,v=0,tile=0){let i=p.length/3;p.push(...q);n.push(...N);c.push(...col);uv.push((tile*64+4.5+55*u)/128,(4.5+55*v)/64);return i}
 function tri(a,b,d){let v=i=>p.slice(3*i,3*i+3),N=i=>n.slice(3*i,3*i+3),f=cross(sub(v(b),v(a)),sub(v(d),v(a)));if(dot(f,add(add(N(a),N(b)),N(d)))<0)[b,d]=[d,b];ix.push(a,b,d)}
 function quad(a,b,d,e){tri(a,b,d);tri(a,d,e)}
 function box(center,size,color){for(let axis=0;axis<3;axis++)for(let sign of [-1,1]){let u=(axis+1)%3,v=(axis+2)%3,N=[0,0,0];N[axis]=sign;let ring=[];for(let [a,b] of [[-1,-1],[1,-1],[1,1],[-1,1]]){let q=center.slice();q[axis]+=sign*size[axis]/2;q[u]+=a*size[u]/2;q[v]+=b*size[v]/2;ring.push(vertex(q,N,color.map(x=>x*(1+.045*Math.sin(q[0]*13+q[2]*17))),(size[u]>=size[v]?a:b)*.5+.5,(size[u]>=size[v]?b:a)*.5+.5,0))}quad(...ring)}}
 // 2.36 x 1.12 m table, top at .9m; four 2.46m canopy uprights outside display.
 for(let x of [-1.06,1.06])for(let z of [-.43,.43])box([x,.425,z],[.10,.85,.10],dark);
 for(let z of [-.43,.43])box([0,.76,z],[2.22,.14,.07],wood);
 for(let x of [-1.06,1.06])box([x,.76,0],[.07,.14,.88],wood);
 for(let j=0;j<5;j++)box([0,.875,-.448+j*.224],[2.36,.05,.222],wood.map(v=>v*(.94+j*.025)));
 if(variant==='gable'){
 for(let x of [-1.29,1.29])for(let z of [-.66,.66])box([x,1.19,z],[.085,2.38,.085],dark);
 for(let z of [-.66,.66])box([0,2.35,z],[2.67,.075,.075],wood);
 for(let x of [-1.29,1.29])box([x,2.35,0],[.075,.075,1.39],wood);
 for(let x of [-1.29,1.29])box([x,2.48,0],[.07,.21,.075],wood);
 box([0,2.61,0],[2.67,.065,.065],dark);
 }
 // Diagonal braces terminate inside the post and eave crossbar envelopes.
 const scale=(a,k)=>a.map(v=>v*k);
 function brace(a,b){
   const start=p.length,axis=unit(sub(b,a)),A=unit(cross(axis,[0,0,1])),B=unit(cross(A,axis)),center=scale(add(a,b),.5);
   box([0,0,0],[.052,Math.hypot(...sub(b,a)),.055],wood);
   for(let i=start;i<p.length;i+=3){const q=p.slice(i,i+3),N=n.slice(i,i+3),rot=v=>add(add(scale(A,v[0]),scale(axis,v[1])),scale(B,v[2]));let P=add(center,rot(q)),NN=rot(N);for(let k=0;k<3;k++){p[i+k]=P[k];n[i+k]=NN[k]}}
 }
 if(variant==='gable')for(let x of [-1.29,1.29])for(let z of [-.66,.66]){
   brace([x,2.06,z],[x-Math.sign(x)*.29,2.35,z]);
   brace([x,2.08,z],[x,2.35,z-Math.sign(z)*.27]);
 }
 // Continuous helical lashing around each square upright, with capped ends.
 function lashing(x,z){
   const turns=lod===0?2:1,steps=lod===0?16:8,sides=lod===0?5:4,path=[],tau=2*Math.PI,r=.0055;
   for(let j=0;j<=steps*turns;j++){
     let a=tau*j/steps,cs=Math.cos(a),sn=Math.sin(a),rad=.0485/Math.max(Math.abs(cs),Math.abs(sn));
     path.push([x+rad*cs,2.29+.016*j/steps,z+rad*sn]);
   }
   const rows=[];
   for(let j=0;j<path.length;j++){let T=unit(sub(path[Math.min(path.length-1,j+1)],path[Math.max(0,j-1)])),A=unit(cross(T,[0,1,0])),B=unit(cross(T,A)),row=[];
     for(let k=0;k<=sides;k++){let a=tau*(k===sides?0:k)/sides,N=add(scale(A,Math.cos(a)),scale(B,Math.sin(a))),q=add(path[j],scale(N,r)),shade=.86+.12*Math.cos(a*2+j*1.3);row.push(vertex(q,N,[.28,.195,.105].map(v=>v*shade),j/(path.length-1),k/sides,1))}
     rows.push(row);
   }
   for(let j=0;j<rows.length-1;j++)for(let k=0;k<sides;k++)quad(rows[j][k],rows[j+1][k],rows[j+1][k+1],rows[j][k+1]);
   for(let end of [0,path.length-1]){let N=unit(end===0?sub(path[0],path[1]):sub(path.at(-1),path.at(-2))),mid=vertex(path[end],N,[.24,.16,.08],.5,.5,1),ring=[];
     for(let k=0;k<sides;k++){let a=tau*k/sides,q=p.slice(rows[end][k]*3,rows[end][k]*3+3);ring.push(vertex(q,N,[.24,.16,.08],.5+.4*Math.cos(a),.5+.4*Math.sin(a),1))}
     for(let k=0;k<sides;k++)tri(mid,ring[k],ring[(k+1)%sides]);
   }
 }
 if(variant==='gable')for(let x of [-1.29,1.29])for(let z of [-.66,.66])lashing(x,z);
 if(variant==='open'){
  // Open-air counter: low back display rail and lower side braces outside storage area.
  for(let x of [-1.12,1.12])box([x,1.02,-.49],[.045,.24,.045],dark);
  box([0,1.12,-.49],[2.28,.045,.04],wood);
  for(let x of [-1.06,1.06])for(let z of [-.43,.43])brace([x,.49,z],[x-Math.sign(x)*.16,.76,z]);
 }
 if(variant==='lean'){
  // Higher rear eave, low front eave, support beams follow the roof pitch.
  for(let x of [-1.29,1.29])for(let z of [-.66,.66]){let y=z<0?2.56:2.23;box([x,y/2,z],[.085,y,.085],dark);}
  for(let z of [-.66,.66]){let y=z<0?2.53:2.20;box([0,y,z],[2.67,.075,.075],wood);for(let x of [-1.29,1.29])brace([x,y-.25,z],[x-Math.sign(x)*.29,y,z]);}
  for(let x of [-1.29,0,1.29])brace([x,2.56,-.66],[x,2.23,.66]);
 }
 // Roof fabric double sided, profile includes sag between tie points, ridge and hems.
 const nx=lod===0?18:8,nz=lod===0?12:6;
 function roof(u,v){if(variant==='lean')return [-1.39+2.78*u,2.64-.39*v-.022*Math.sin(Math.PI*u*3)**2*Math.sin(Math.PI*v)**2,-.77+1.54*v];let x=-1.39+2.78*u,z=-.77+1.54*v,y=2.65-.26*Math.abs(2*v-1)-.035*Math.sin(Math.PI*u*3)**2*Math.sin(Math.PI*v*2)**2+.008*Math.cos(u*12*Math.PI)*Math.abs(2*v-1);return [x,y,z]}
 if(variant!=='open'){
 for(let side of [1,-1]){let rows=[];for(let j=0;j<=nz;j++){let row=[];for(let i=0;i<=nx;i++){let u=i/nx,v=j/nz,q=roof(u,v),du=sub(roof(Math.min(1,u+.001),v),roof(Math.max(0,u-.001),v)),dv=sub(roof(u,Math.min(1,v+.001)),roof(u,Math.max(0,v-.001))),N=unit(cross(dv,du)).map(x=>x*side);q[1]+=side*.0015;let blend=.5+.5*Math.cos(u*8*Math.PI),stripe=cloth.map((x,k)=>x*(.83+.17*blend)),fade=.92+.05*Math.sin(u*7+v*9);row.push(vertex(q,N,stripe.map(x=>x*fade),u,v,1))}rows.push(row)}for(let j=0;j<nz;j++)for(let i=0;i<nx;i++)quad(rows[j][i],rows[j][i+1],rows[j+1][i+1],rows[j+1][i])}
 // Front/back scalloped fabric valance, vertical double-sided faces.
 for(let z of [-.77,.77])for(let side of [-1,1]){let top=[],bottom=[];for(let i=0;i<=nx;i++){let u=i/nx,x=-1.39+2.78*u,y=roof(u,z<0?0:1)[1],N=[0,0,side],col=cloth.map(x=>x*(.83+.17*(.5+.5*Math.cos(u*8*Math.PI))));top.push(vertex([x,y,z+side*.0015],N,col,u,0,1));bottom.push(vertex([x,y-.115-.035*Math.sin(u*Math.PI*9)**2,z+side*.0015],N,col.map(v=>v*.9),u,1,1))}for(let i=0;i<nx;i++)quad(top[i],top[i+1],bottom[i+1],bottom[i])}
 // Folded hem strip on each side of each valance. Small offset keeps the strip visible.
 for(let z of [-.77,.77])for(let side of [-1,1]){let lower=[],upper=[];
   for(let i=0;i<=nx;i++){let u=i/nx,x=-1.39+2.78*u,y=roof(u,z<0?0:1)[1]-.115-.035*Math.sin(u*Math.PI*9)**2,N=[0,0,side],zz=z+side*.0025;
     lower.push(vertex([x,y,zz],N,[.37,.27,.14],u,.83,1));upper.push(vertex([x,y+.013,zz],N,[.44,.33,.18],u,.98,1))}
   for(let i=0;i<nx;i++)quad(lower[i],lower[i+1],upper[i+1],upper[i]);
 }
 }
 let bounds=[[Infinity,Infinity,Infinity],[-Infinity,-Infinity,-Infinity]],minArea=Infinity;
 for(let i=0;i<p.length/3;i++){let q=p.slice(3*i,3*i+3).map(Math.fround),N=n.slice(3*i,3*i+3);if(!q.every(Number.isFinite)||Math.abs(Math.hypot(...N)-1)>1e-6)throw Error("vertex");for(let k=0;k<3;k++){bounds[0][k]=Math.min(bounds[0][k],q[k]);bounds[1][k]=Math.max(bounds[1][k],q[k])}}
 for(let i=0;i<ix.length;i+=3){let [a,b,d]=ix.slice(i,i+3),v=j=>p.slice(3*j,3*j+3).map(Math.fround),N=j=>n.slice(3*j,3*j+3),f=cross(sub(v(b),v(a)),sub(v(d),v(a))),area=Math.hypot(...f)/2;if(area<1e-10||dot(f,add(add(N(a),N(b)),N(d)))<=0)throw Error("face");minArea=Math.min(minArea,area)}
 let minUVArea=Infinity;for(let i=0;i<ix.length;i+=3){let [a,b,d]=ix.slice(i,i+3).map(k=>uv.slice(2*k,2*k+2).map(Math.fround));let area=Math.abs((b[0]-a[0])*(d[1]-a[1])-(b[1]-a[1])*(d[0]-a[0]))/2;if(area<1e-10)throw Error('UV area');minUVArea=Math.min(minUVArea,area)}
 let bytes=[],views=[],accessors=[];
 function pack(arr,type,width,target){while(bytes.length%4)bytes.push(0);let offset=bytes.length,ab=new ArrayBuffer(arr.length*(type===5126?4:2)),dv=new DataView(ab);arr.forEach((x,i)=>type===5126?dv.setFloat32(i*4,x,true):dv.setUint16(i*2,x,true));for(let x of new Uint8Array(ab))bytes.push(x);let bufferView=views.length;views.push({buffer:0,byteOffset:offset,byteLength:ab.byteLength,target});let a={bufferView,componentType:type,count:arr.length/width,type:width===3?"VEC3":width===2?"VEC2":"SCALAR"};if(!accessors.length){a.min=bounds[0];a.max=bounds[1]}accessors.push(a);return accessors.length-1}
 let attributes={POSITION:pack(p,5126,3,34962),NORMAL:pack(n,5126,3,34962),COLOR_0:pack(c,5126,3,34962),TEXCOORD_0:pack(uv,5126,2,34962)},indices=pack(ix,5123,1,34963),alphabet="ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/",encoded="";
 for(let i=0;i<bytes.length;i+=3){let v=bytes[i]<<16|(bytes[i+1]||0)<<8|(bytes[i+2]||0);encoded+=alphabet[v>>18&63]+alphabet[v>>12&63]+(i+1<bytes.length?alphabet[v>>6&63]:"=")+(i+2<bytes.length?alphabet[v&63]:"=")}
 const atlas=marketAtlas("stall");
 return {gltf:{asset:{version:"2.0",generator:"Trail Frontier MARKET-01 stall study"},scene:0,scenes:[{nodes:[0]}],nodes:[{name:variant==="gable"?"MarketStall_LOD"+lod:"MarketStall_"+variant+"_LOD"+lod,mesh:0}],meshes:[{primitives:[{attributes,indices,material:0,mode:4}]}],materials:[{name:"Weathered timber and linen study",pbrMetallicRoughness:{baseColorFactor:[1,1,1,1],metallicFactor:0,roughnessFactor:1,baseColorTexture:{index:0},metallicRoughnessTexture:{index:2}},normalTexture:{index:1,scale:.55}}],images:atlas.images,textures:atlas.images.map((_,source)=>({source,sampler:0})),samplers:[{magFilter:9729,minFilter:9729,wrapS:33071,wrapT:33071}],buffers:[{byteLength:bytes.length,uri:"data:application/octet-stream;base64,"+encoded}],bufferViews:views,accessors,extras:{visualOnly:true,study:true}},report:{lod,triangles:ix.length/3,vertices:p.length/3,meshBytes:bytes.length,boundsMeters:bounds,minArea,minUVArea,atlas:atlas.stats,materialPrimitives:1,tableHeight:.9,braces:variant==='gable'?8:variant==='lean'?7:4,lashingTurns:variant==='gable'?(lod===0?8:4):0,hemStrips:variant==='open'?0:4}};
}
export {buildStall};
import {writeFileSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
if(process.argv[1]&&fileURLToPath(import.meta.url)===process.argv[1])for(const variant of ['gable','open','lean'])for(const lod of [0,1]){const r=buildStall(lod,variant);writeFileSync(new URL('market-stall'+(variant==='gable'?'':'-'+variant)+'-lod'+lod+'.gltf',import.meta.url),JSON.stringify(r.gltf));console.log(JSON.stringify({variant,...r.report}));}
