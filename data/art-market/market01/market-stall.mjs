// Original isolated market stall art study. No runtime or collision authority.
function buildStall(lod=0){
 if(![0,1].includes(lod))throw Error("LOD");
 const p=[],n=[],c=[],ix=[],add=(a,b)=>a.map((v,i)=>v+b[i]),sub=(a,b)=>a.map((v,i)=>v-b[i]),dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0),cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]],unit=a=>{let m=Math.hypot(...a);if(m<1e-12)throw Error("normal");return a.map(v=>v/m)};
 const wood=[.29,.17,.083],dark=[.21,.125,.065],cloth=[.56,.42,.24];
 function vertex(q,N,col){let i=p.length/3;p.push(...q);n.push(...N);c.push(...col);return i}
 function tri(a,b,d){let v=i=>p.slice(3*i,3*i+3),N=i=>n.slice(3*i,3*i+3),f=cross(sub(v(b),v(a)),sub(v(d),v(a)));if(dot(f,add(add(N(a),N(b)),N(d)))<0)[b,d]=[d,b];ix.push(a,b,d)}
 function quad(a,b,d,e){tri(a,b,d);tri(a,d,e)}
 function box(center,size,color){for(let axis=0;axis<3;axis++)for(let sign of [-1,1]){let u=(axis+1)%3,v=(axis+2)%3,N=[0,0,0];N[axis]=sign;let ring=[];for(let [a,b] of [[-1,-1],[1,-1],[1,1],[-1,1]]){let q=center.slice();q[axis]+=sign*size[axis]/2;q[u]+=a*size[u]/2;q[v]+=b*size[v]/2;ring.push(vertex(q,N,color.map(x=>x*(1+.045*Math.sin(q[0]*13+q[2]*17)))))}quad(...ring)}}
 // 2.36 x 1.12 m table, top at .9m; four 2.46m canopy uprights outside display.
 for(let x of [-1.06,1.06])for(let z of [-.43,.43])box([x,.425,z],[.10,.85,.10],dark);
 for(let z of [-.43,.43])box([0,.76,z],[2.22,.14,.07],wood);
 for(let x of [-1.06,1.06])box([x,.76,0],[.07,.14,.88],wood);
 for(let j=0;j<5;j++)box([0,.875,-.448+j*.224],[2.36,.05,.222],wood.map(v=>v*(.94+j*.025)));
 for(let x of [-1.29,1.29])for(let z of [-.66,.66])box([x,1.23,z],[.085,2.46,.085],dark);
 for(let z of [-.66,.66])box([0,2.43,z],[2.67,.075,.075],wood);
 for(let x of [-1.29,1.29])box([x,2.43,0],[.075,.075,1.39],wood);
 for(let x of [-1.29,1.29])box([x,2.535,0],[.07,.20,.075],wood);
 box([0,2.63,0],[2.67,.065,.065],dark);
 // Roof fabric double sided, profile includes sag between tie points, ridge and hems.
 const nx=lod===0?18:8,nz=lod===0?12:6;
 function roof(u,v){let x=-1.39+2.78*u,z=-.77+1.54*v,y=2.65-.30*Math.abs(2*v-1)-.035*Math.sin(Math.PI*u*3)**2*Math.sin(Math.PI*v*2)**2+.008*Math.cos(u*12*Math.PI)*Math.abs(2*v-1);return [x,y,z]}
 for(let side of [1,-1]){let rows=[];for(let j=0;j<=nz;j++){let row=[];for(let i=0;i<=nx;i++){let u=i/nx,v=j/nz,q=roof(u,v),du=sub(roof(Math.min(1,u+.001),v),roof(Math.max(0,u-.001),v)),dv=sub(roof(u,Math.min(1,v+.001)),roof(u,Math.max(0,v-.001))),N=unit(cross(dv,du)).map(x=>x*side);q[1]+=side*.0015;let stripe=Math.floor(u*9)%2===0?[.51,.32,.16]:cloth,fade=.92+.07*Math.sin(u*7+v*9);row.push(vertex(q,N,stripe.map(x=>x*fade)))}rows.push(row)}for(let j=0;j<nz;j++)for(let i=0;i<nx;i++)quad(rows[j][i],rows[j][i+1],rows[j+1][i+1],rows[j+1][i])}
 // Front/back scalloped fabric valance, vertical double-sided faces.
 for(let z of [-.77,.77])for(let side of [-1,1]){let top=[],bottom=[];for(let i=0;i<=nx;i++){let u=i/nx,x=-1.39+2.78*u,y=roof(u,z<0?0:1)[1],N=[0,0,side],col=(Math.floor(u*9)%2===0?[.51,.32,.16]:cloth);top.push(vertex([x,y,z+side*.0015],N,col));bottom.push(vertex([x,y-.115-.035*Math.sin(u*Math.PI*9)**2,z+side*.0015],N,col.map(v=>v*.9)))}for(let i=0;i<nx;i++)quad(top[i],top[i+1],bottom[i+1],bottom[i])}
 let bounds=[[Infinity,Infinity,Infinity],[-Infinity,-Infinity,-Infinity]],minArea=Infinity;
 for(let i=0;i<p.length/3;i++){let q=p.slice(3*i,3*i+3).map(Math.fround),N=n.slice(3*i,3*i+3);if(!q.every(Number.isFinite)||Math.abs(Math.hypot(...N)-1)>1e-6)throw Error("vertex");for(let k=0;k<3;k++){bounds[0][k]=Math.min(bounds[0][k],q[k]);bounds[1][k]=Math.max(bounds[1][k],q[k])}}
 for(let i=0;i<ix.length;i+=3){let [a,b,d]=ix.slice(i,i+3),v=j=>p.slice(3*j,3*j+3).map(Math.fround),N=j=>n.slice(3*j,3*j+3),f=cross(sub(v(b),v(a)),sub(v(d),v(a))),area=Math.hypot(...f)/2;if(area<1e-10||dot(f,add(add(N(a),N(b)),N(d)))<=0)throw Error("face");minArea=Math.min(minArea,area)}
 let bytes=[],views=[],accessors=[];
 function pack(arr,type,width,target){while(bytes.length%4)bytes.push(0);let offset=bytes.length,ab=new ArrayBuffer(arr.length*(type===5126?4:2)),dv=new DataView(ab);arr.forEach((x,i)=>type===5126?dv.setFloat32(i*4,x,true):dv.setUint16(i*2,x,true));for(let x of new Uint8Array(ab))bytes.push(x);let bufferView=views.length;views.push({buffer:0,byteOffset:offset,byteLength:ab.byteLength,target});let a={bufferView,componentType:type,count:arr.length/width,type:width===3?"VEC3":"SCALAR"};if(!accessors.length){a.min=bounds[0];a.max=bounds[1]}accessors.push(a);return accessors.length-1}
 let attributes={POSITION:pack(p,5126,3,34962),NORMAL:pack(n,5126,3,34962),COLOR_0:pack(c,5126,3,34962)},indices=pack(ix,5123,1,34963),alphabet="ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/",encoded="";
 for(let i=0;i<bytes.length;i+=3){let v=bytes[i]<<16|(bytes[i+1]||0)<<8|(bytes[i+2]||0);encoded+=alphabet[v>>18&63]+alphabet[v>>12&63]+(i+1<bytes.length?alphabet[v>>6&63]:"=")+(i+2<bytes.length?alphabet[v&63]:"=")}
 return {gltf:{asset:{version:"2.0",generator:"Trail Frontier MARKET-01 stall study"},scene:0,scenes:[{nodes:[0]}],nodes:[{name:"MarketStall_LOD"+lod,mesh:0}],meshes:[{primitives:[{attributes,indices,material:0,mode:4}]}],materials:[{name:"Weathered timber and linen study",pbrMetallicRoughness:{baseColorFactor:[1,1,1,1],metallicFactor:0,roughnessFactor:.92}}],buffers:[{byteLength:bytes.length,uri:"data:application/octet-stream;base64,"+encoded}],bufferViews:views,accessors,extras:{visualOnly:true,study:true}},report:{lod,triangles:ix.length/3,vertices:p.length/3,meshBytes:bytes.length,boundsMeters:bounds,minArea,materialPrimitives:1,tableHeight:.9}};
}
export {buildStall};
import {writeFileSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
if(process.argv[1]&&fileURLToPath(import.meta.url)===process.argv[1])for(const lod of [0,1]){const r=buildStall(lod);writeFileSync(new URL('market-stall-lod'+lod+'.gltf',import.meta.url),JSON.stringify(r.gltf));console.log(JSON.stringify(r.report));}
