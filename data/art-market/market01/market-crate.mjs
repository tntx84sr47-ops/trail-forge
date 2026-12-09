// MARKET-01 original portable geometry; run: node market-crate.mjs
import {marketAtlas} from './market-atlas.mjs';
function buildMarketCrate(lod=0,kind="potato") {
  if(!["potato","apple","pear"].includes(kind))throw Error("unknown produce");
  if(![0,1].includes(lod))throw Error("LOD must be 0 or 1");
  const groups=[{name:"Weathered pine",roughness:.86,metallic:0,p:[],n:[],c:[],uv:[],i:[]},{name:kind==="potato"?"Earthy potatoes":kind==="apple"?"Apple skin and stems":"Pear skin and stems",roughness:kind==="potato"?.79:.47,metallic:0,p:[],n:[],c:[],uv:[],i:[]},{name:"Forged nail heads",roughness:.62,metallic:.65,p:[],n:[],c:[],uv:[],i:[]}];
  const dot=(a,b)=>a.reduce((s,v,k)=>s+v*b[k],0), sub=(a,b)=>a.map((v,k)=>v-b[k]), cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]], unit=a=>{let l=Math.hypot(...a);if(l<1e-12)throw Error("zero normal");return a.map(v=>v/l)}, clamp=(x,a,b)=>Math.max(a,Math.min(b,x)), tint=(c,k)=>c.map(x=>clamp(x*k,0,1));
  function tri(g,a,b,c){
    let A=g.p.slice(a*3,a*3+3),B=g.p.slice(b*3,b*3+3),C=g.p.slice(c*3,c*3+3),normal=cross(sub(B,A),sub(C,A));
    if(Math.hypot(...normal)<1e-9)throw Error("degenerate face");
    let n=g.n.slice(a*3,a*3+3).map((v,k)=>v+g.n[b*3+k]+g.n[c*3+k]);
    if(dot(normal,n)<0)[b,c]=[c,b];
    g.i.push(a,b,c);
  }
  function vert(g,p,n,c,u,v,tile){let idx=g.p.length/3;g.p.push(...p);g.n.push(...n);g.c.push(...c);g.uv.push((tile*64+4.5+55*clamp(u,0,1))/128,(4.5+55*clamp(v,0,1))/64);return idx}
  function board(center,size,bevel,color,phase=0,group=0){
    const g=groups[group],h=size.map(x=>x/2),r=lod===0&&group!==2?Math.min(bevel,...h.map(x=>x*.45)):0;
    for(let axis=0;axis<3;axis++)for(let sign of [-1,1]){
      let u=(axis+1)%3,v=(axis+2)%3;
      const steps=k=>r?[-h[k],-h[k]+r,h[k]-r,h[k]]:[-h[k],h[k]];
      let us=steps(u),vs=steps(v),grid=[];
      for(let j=0;j<vs.length;j++){
        let row=[];
        for(let i=0;i<us.length;i++){
          let q=[0,0,0];q[axis]=sign*h[axis];q[u]=us[i];q[v]=vs[j];
          let n=[0,0,0];n[axis]=sign;let p=q;
          if(r){let inner=q.map((x,k)=>clamp(x,-h[k]+r,h[k]-r));n=unit(sub(q,inner));p=inner.map((x,k)=>x+r*n[k])}
          let variation=1+.065*Math.sin((q[0]*27+q[2]*31)+phase)+.035*Math.cos(q[1]*51+phase*2);
          // Align grain with the longest in-plane axis. End grain is a provisional cross-cut.
          const long=h[u]>=h[v]?u:v,short=long===u?v:u;
          row.push(vert(g,p.map((x,k)=>x+center[k]),n,tint(color,variation),(q[long]/h[long]+1)/2,(q[short]/h[short]+1)/2,0));
        }
        grid.push(row);
      }
      for(let j=0;j<vs.length-1;j++)for(let i=0;i<us.length-1;i++){let a=grid[j][i],b=grid[j][i+1],c=grid[j+1][i+1],d=grid[j+1][i];tri(g,a,b,c);tri(g,a,c,d)}
    }
  }
  function potato(center,radius,phase,color){
    const g=groups[1],s=lod===0?10:6,t=lod===0?6:4,angle=phase*.73,cos=Math.cos(angle),sin=Math.sin(angle);
    function point(theta,phi,uvU=phi/(2*Math.PI)){let d=[Math.sin(theta)*Math.cos(phi),Math.cos(theta),Math.sin(theta)*Math.sin(phi)];
      let wobble=1+.065*Math.sin(phi*3+phase)*Math.sin(theta)**2+.035*Math.cos(theta*3+phase)*Math.sin(theta);
      let q=d.map((x,k)=>x*radius[k]*wobble),n=unit(d.map((x,k)=>x/radius[k]));
      const rot=a=>[cos*a[0]-sin*a[2],a[1],sin*a[0]+cos*a[2]];
      let f=1+.14*Math.sin(phi*2+phase)*Math.sin(theta)+.06*Math.cos(theta*4+phase);
      return vert(g,rot(q).map((x,k)=>x+center[k]),rot(n),tint(color,f),uvU,theta/Math.PI,1);
    }
    let rings=[];
    for(let j=1;j<t;j++){let ring=[];for(let k=0;k<=s;k++)ring.push(point(Math.PI*j/t,k===s?0:2*Math.PI*k/s,k/s));rings.push(ring)}
    // Split longitude seam; unique pole UV for each wedge prevents zero-area UV triangles.
    for(let k=0;k<s;k++){let next=k+1,top=point(0,0,(k+.5)/s),bottom=point(Math.PI,0,(k+.5)/s);tri(g,top,rings[0][k],rings[0][next]);for(let j=0;j<rings.length-1;j++){tri(g,rings[j][k],rings[j+1][k],rings[j+1][next]);tri(g,rings[j][k],rings[j+1][next],rings[j][next])}tri(g,bottom,rings.at(-1)[next],rings.at(-1)[k])}
  }
  const packing=[];
  function fruit(center,radius,phase,color,tiltX=0,tiltZ=0){
    const start=groups[1].p.length;
    const g=groups[1],s=lod===0?10:6,t=lod===0?7:5,tau=2*Math.PI;
    const pear=kind==="pear",rot=phase*.7,co=Math.cos(rot),si=Math.sin(rot),rotate=q=>[co*q[0]-si*q[2],q[1],si*q[0]+co*q[2]];
    function surface(theta,phi){let y=Math.cos(theta),sn=Math.sin(theta),lobe=1+(pear?.025:.055)*Math.cos(5*phi+phase)*sn*sn;
      let width=pear?(.92-.32*y+.10*Math.cos(theta*2)):1;
      let dimple=pear?.025:.14;
      return rotate([radius[0]*sn*width*lobe*Math.cos(phi),radius[1]*(y-dimple*Math.sign(y)*Math.pow(Math.abs(y),12)),radius[2]*sn*width*lobe*Math.sin(phi)]);
    }
    function point(theta,phi,u){let q=surface(theta,phi),normal;
      if(theta===0||theta===Math.PI)normal=[0,theta===0?1:-1,0];else{
       let A=sub(surface(theta+.0001,phi),surface(theta-.0001,phi)),B=sub(surface(theta,phi+.0001),surface(theta,phi-.0001));normal=unit(cross(B,A));if(dot(normal,[q[0],q[1]*.35,q[2]])<0)normal=normal.map(v=>-v);
      }
      let sn=Math.sin(theta),blush=.5+.5*Math.cos(phi+phase),fade=sn*sn*blush,base=color.map((v,k)=>v*(1-fade*.34)+[.56,.39,.10][k]*fade*.34);
      let variegation=1+.055*Math.cos(3*phi+phase)*sn+.035*Math.sin(5*theta);
      return vert(g,q.map((v,k)=>v+center[k]),normal,tint(base,variegation),u,theta/Math.PI,1);
    }
    let rings=[];for(let j=1;j<t;j++)rings.push(Array.from({length:s+1},(_,k)=>point(Math.PI*j/t,k===s?0:tau*k/s,k/s)));
    for(let k=0;k<s;k++){let top=point(0,0,(k+.5)/s),bottom=point(Math.PI,0,(k+.5)/s);tri(g,top,rings[0][k],rings[0][k+1]);for(let j=0;j<rings.length-1;j++){tri(g,rings[j][k],rings[j+1][k],rings[j+1][k+1]);tri(g,rings[j][k],rings[j+1][k+1],rings[j][k+1])}tri(g,bottom,rings.at(-1)[k+1],rings.at(-1)[k])}
    // Tapered brown stem; capped, slight lean, no extra material.
    const sides=lod===0?6:4,base=center[1]+radius[1]*(1-(pear?.025:.14))-.001,high=base+(pear?.020:.015),stem=[];
    for(let j=0;j<2;j++)stem.push(Array.from({length:sides+1},(_,k)=>{let a=tau*(k===sides?0:k)/sides,rr=j?.0015:.0024;return vert(g,[center[0]+j*.005*Math.cos(phase)+rr*Math.cos(a),j?high:base,center[2]+j*.004*Math.sin(phase)+rr*Math.sin(a)],[Math.cos(a),0,Math.sin(a)],[.12,.075,.033],k/sides,j,1)}));
    for(let k=0;k<sides;k++){tri(g,stem[0][k],stem[0][k+1],stem[1][k+1]);tri(g,stem[0][k],stem[1][k+1],stem[1][k])}
    for(let j=0;j<2;j++){let N=[0,j?1:-1,0],mid=vert(g,[center[0]+j*.005*Math.cos(phase),j?high:base,center[2]+j*.004*Math.sin(phase)],N,[.15,.09,.04],.5,.5,1),ring=Array.from({length:sides},(_,k)=>{let a=tau*k/sides,rr=j?.0015:.0024;return vert(g,[center[0]+j*.005*Math.cos(phase)+rr*Math.cos(a),j?high:base,center[2]+j*.004*Math.sin(phase)+rr*Math.sin(a)],N,[.15,.09,.04],.5+.45*Math.cos(a),.5+.45*Math.sin(a),1)});for(let k=0;k<sides;k++)tri(g,mid,ring[k],ring[(k+1)%sides])}
    // Rotate the complete fruit (including its stem) before seating on the insert.
    const ax=Math.cos(tiltX),bx=Math.sin(tiltX),az=Math.cos(tiltZ),bz=Math.sin(tiltZ);
    function tilt(q){let y=ax*q[1]-bx*q[2],z=bx*q[1]+ax*q[2];return [az*q[0]-bz*y,bz*q[0]+az*y,z]}
    let low=Infinity,extent=0;
    for(let i=start;i<g.p.length;i+=3){let q=tilt(g.p.slice(i,i+3).map((v,k)=>v-center[k])),nn=tilt(g.n.slice(i,i+3));low=Math.min(low,q[1]);extent=Math.max(extent,Math.hypot(q[0],q[2]));for(let k=0;k<3;k++){g.p[i+k]=q[k]+center[k];g.n[i+k]=nn[k]}}
    const seat=.262-(low+center[1]);let minY=Infinity;
    for(let i=start;i<g.p.length;i+=3){g.p[i+1]+=seat;minY=Math.min(minY,Math.fround(g.p[i+1]))}
    return {x:center[0],z:center[2],radius:extent,minY,tiltDegrees:Math.hypot(tiltX,tiltZ)*180/Math.PI};
  }
  const wood=[.31,.19,.105],wood2=[.38,.24,.13],edge=[.22,.135,.073];
  // Meters, +Y up; origin centered at crate footprint. Actual openings between planks.
  for(let i=0;i<4;i++)board([0,.038,-.172+i*.115],[.64,.05,.105],.008,tint(wood,.88+i*.06),i);
  for(let sign of [-1,1]){
    for(let y of [.112,.214,.316]){
      board([0,y,sign*.235],[.64,.083,.032],.006,tint(wood2,1+(y-.2)*.2),y*10+sign);
      board([sign*.304,y,0],[.032,.083,.438],.006,wood,y*12-sign);
    }
    for(let z of [-.208,.208])board([sign*.272,.181,z],[.055,.312,.055],.006,edge,sign+z*12);
    board([0,.014,sign*.165],[.64,.028,.065],.004,edge,sign);
  }
  // Raised display insert physically supports the shallow produce layer.
  board([0,.251,0],[.554,.022,.411],.004,tint(edge,.78),7);
  if(lod===0)for(let x of [-.267,.267])for(let z of [-1,1])for(let y of [.112,.214,.316])board([x,y,z*.253],[.012,.012,.004],.0015,[.10,.095,.083],x+y,2);
  const crops=[[-.21,.326,-.115,.078,.049,.061],[-.06,.332,-.135,.088,.058,.063],[.11,.323,-.125,.076,.05,.069],[.23,.325,-.11,.067,.05,.057],[-.23,.329,.045,.071,.055,.074],[-.078,.345,.025,.091,.062,.071],[.086,.345,.036,.083,.059,.076],[.235,.334,.045,.066,.051,.064],[-.14,.326,.15,.092,.05,.062],[.034,.326,.15,.077,.048,.058],[.18,.322,.15,.068,.051,.061],[-.009,.402,-.047,.073,.047,.067],[.145,.39,.026,.072,.047,.059]];
  if(kind==="potato")for(let [i,q] of crops.entries())potato([q[0],i<11?.262+q[4]*.96:q[1],q[2]],q.slice(3),i*.73,[.36+(i%3)*.035,.24+(i%4)*.019,.12+(i%2)*.024]);
  else{
    const palette=kind==="apple"?[[.52,.047,.021],[.36,.025,.014],[.59,.18,.035],[.33,.43,.062]]:[[.41,.52,.12],[.57,.49,.13],[.30,.43,.084],[.58,.60,.19]];
    // Deterministic staggered packing. Bounds use conservative disks for all poses.
    const slots=[];let id=0;
    for(let row=0;row<4;row++){let count=row%2===0?5:3;for(let col=0;col<count;col++){let x=(col-(count-1)/2)*(count===5?.101:.119),z=-.146+row*.097;slots.push([x+.004*Math.sin(id*2.3),z+.003*Math.cos(id*1.7)]);id++}}
    for(let [i,[x,z]] of slots.entries()){
      let phase=i*.89,rx=(kind==="pear"?.039:.043)+.003*Math.sin(i*2.1),ry=(kind==="pear"?.056:.043)+.003*Math.cos(i*1.7),rz=rx*(.91+.055*Math.cos(i*1.4));
      const tx=.10*Math.sin(phase*1.8),tz=.13*Math.cos(phase*1.3);
      packing.push(fruit([x,0,z],[rx,ry,rz],phase,palette[(i*3+Math.floor(i/4))%palette.length],tx,tz));
    }
    for(let [i,p] of packing.entries()){
      if(Math.abs(p.minY-.262)>2e-7||Math.abs(p.x)+p.radius>.277||Math.abs(p.z)+p.radius>.2055)throw Error("support/wall envelope "+JSON.stringify(p));
      for(let j=0;j<i;j++){let q=packing[j];if(Math.hypot(p.x-q.x,p.z-q.z)<p.radius+q.radius-.0001)throw Error("fruit disk overlap "+i+"/"+j)}
    }
  }
  // Pack Float32 attributes and UInt16 indices in one aligned, embedded glTF buffer.
  const bytes=[],views=[],accessors=[],primitives=[],stats=[];
  function add(values,type,kind,target){
    while(bytes.length%4)bytes.push(0);
    let offset=bytes.length,arr=new ArrayBuffer(values.length*(type===5126?4:2)),dv=new DataView(arr);
    values.forEach((v,i)=>type===5126?dv.setFloat32(i*4,v,true):dv.setUint16(i*2,v,true));
    bytes.push(...new Uint8Array(arr));
    let view=views.length;views.push({buffer:0,byteOffset:offset,byteLength:arr.byteLength,target});
    let width=kind==="VEC3"?3:kind==="VEC2"?2:1,acc={bufferView:view,componentType:type,count:values.length/width,type:kind};
    if(target===34962&&kind==="VEC3"){acc.min=[Infinity,Infinity,Infinity];acc.max=[-Infinity,-Infinity,-Infinity];for(let i=0;i<values.length;i++){let v=Math.fround(values[i]),k=i%3;acc.min[k]=Math.min(acc.min[k],v);acc.max[k]=Math.max(acc.max[k],v)}}
    accessors.push(acc);return accessors.length-1;
  }
  let minUVArea=Infinity,total=0,vertices=0,bounds=[[Infinity,Infinity,Infinity],[-Infinity,-Infinity,-Infinity]],minArea=Infinity;
  for(let [i,g] of groups.entries()){
    if(!g.i.length)continue;
    let count=g.p.length/3;if(count>65535||g.n.length!==g.p.length||g.c.length!==g.p.length||g.uv.length!==count*2)throw Error("attribute sizes");
    if([...g.p,...g.n,...g.c,...g.uv].some(x=>!Number.isFinite(x)))throw Error("nonfinite");
    if(g.i.some(x=>x<0||x>=count||!Number.isInteger(x)))throw Error("invalid index");
    for(let j=0;j<count;j++){if(Math.abs(Math.hypot(...g.n.slice(j*3,j*3+3))-1)>1e-6)throw Error("nonunit normal");for(let k=0;k<3;k++){let x=Math.fround(g.p[j*3+k]);bounds[0][k]=Math.min(bounds[0][k],x);bounds[1][k]=Math.max(bounds[1][k],x)}}
    for(let j=0;j<g.i.length;j+=3){let [a,b,c]=g.i.slice(j,j+3),p=k=>g.p.slice(k*3,k*3+3).map(Math.fround),n=k=>g.n.slice(k*3,k*3+3).map(Math.fround),face=cross(sub(p(b),p(a)),sub(p(c),p(a))),area=Math.hypot(...face)/2;minArea=Math.min(minArea,area);if(area<=1e-10||dot(face,n(a).map((x,k)=>x+n(b)[k]+n(c)[k]))<=0)throw Error("Float32 face audit")}
    for(let j=0;j<g.uv.length;j+=2){let u=g.uv[j],v=g.uv[j+1],lo=(i===1?68.5:4.5)/128,hi=lo+55/128;if(u<lo-1e-8||u>hi+1e-8||v<4.5/64-1e-8||v>59.5/64+1e-8)throw Error("UV tile leakage")}
    for(let j=0;j<g.i.length;j+=3){let [a,b,c]=g.i.slice(j,j+3),p=k=>g.uv.slice(k*2,k*2+2).map(Math.fround),A=p(a),B=p(b),C=p(c);let area=Math.abs((B[0]-A[0])*(C[1]-A[1])-(B[1]-A[1])*(C[0]-A[0]))/2;if(area<1e-10)throw Error("zero UV area");minUVArea=Math.min(minUVArea,area)}
    const attributes={POSITION:add(g.p,5126,"VEC3",34962),NORMAL:add(g.n,5126,"VEC3",34962),COLOR_0:add(g.c,5126,"VEC3",34962),TEXCOORD_0:add(g.uv,5126,"VEC2",34962)};
    let indices=add(g.i,5123,"SCALAR",34963);primitives.push({attributes,indices,material:i,mode:4});total+=g.i.length/3;vertices+=count;stats.push({material:g.name,triangles:g.i.length/3,vertices:count});
  }
  if(bounds[0][1]<-1e-6||bounds[0][1]>1e-6||bounds[1][1]>.48)throw Error("ground/origin bounds");
  if(total>(kind==="potato"?(lod===0?5500:1100):(lod===0?5400:1500)))throw Error("provisional triangle budget");
  const alphabet="ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";let encoded="";
  for(let i=0;i<bytes.length;i+=3){let a=bytes[i],b=bytes[i+1]||0,c=bytes[i+2]||0,n=a<<16|b<<8|c;encoded+=alphabet[n>>18&63]+alphabet[n>>12&63]+(i+1<bytes.length?alphabet[n>>6&63]:"=")+(i+2<bytes.length?alphabet[n&63]:"=")}
  const atlas=marketAtlas();
  const report={...(kind==="potato"?{}:{kind,fruitCount:packing.length,packing}),lod,minUVArea,atlas:{width:atlas.width,height:atlas.height,maps:atlas.stats},triangles:total,vertices,materialPrimitives:primitives.length,rawBytes:bytes.length,boundsMeters:bounds,minTriangleArea:minArea,groups:stats};
  const gltf={asset:{version:"2.0",generator:"Trail Frontier MARKET-01 original procedural study"},scene:0,scenes:[{nodes:[0]}],nodes:[{name:(kind==="potato"?"MarketPotatoCrate":"Market"+kind[0].toUpperCase()+kind.slice(1)+"Crate")+"_LOD"+lod,mesh:0}],meshes:[{primitives}],materials:groups.map((g,i)=>({name:g.name,pbrMetallicRoughness:{baseColorFactor:[1,1,1,1],metallicFactor:g.metallic,roughnessFactor:(i===0||(i===1&&kind==="potato"))?1:g.roughness,...((i===0||(i===1&&kind==="potato"))?{baseColorTexture:{index:0},metallicRoughnessTexture:{index:2}}:{})},...((i===0||(i===1&&kind==="potato"))?{normalTexture:{index:1,scale:lod===0?.65:.45}}:{})})),images:atlas.images,textures:atlas.images.map((_,source)=>({source,sampler:0})),samplers:[{magFilter:9729,minFilter:9729,wrapS:33071,wrapT:33071}],buffers:[{byteLength:bytes.length,uri:"data:application/octet-stream;base64,"+encoded}],bufferViews:views,accessors,extras:{source:"market-crate.mjs",study:true,units:"meters",lod,provenance:"original procedural geometry; no external art",suggestedSwitchMeters:lod===0?0:12}};
  return {gltf,report};
}
export {buildMarketCrate};
import {writeFileSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
if(process.argv[1] && fileURLToPath(import.meta.url)===process.argv[1]){
 const reports=[]; for(const kind of ["potato","apple","pear"])for(const lod of [0,1]){const {gltf,report}=buildMarketCrate(lod,kind);writeFileSync(new URL(kind+'-crate-lod'+lod+'.gltf',import.meta.url),JSON.stringify(gltf));reports.push(report);}
 console.log(JSON.stringify(reports,null,2));
}
