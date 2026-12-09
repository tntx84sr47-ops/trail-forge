// M3.8 offline geometry translation of existing StableView/hearth/field source recipes; no runtime changes.
export function villageRecipes(g){
 const s=g.meta.stable,W=s.w,D=s.d,stable=[],hearth=[],field=[];
 if(W!==9||D!==6.5)throw Error("stable dimensions changed");
 const box=(list,id,center,size,yaw,tilt,color)=>list.push({id,kind:"box",center,size,yaw,tilt,color});
 const b=(id,w,h,d,a,dep,y0,color,tilt=0)=>{
  const x=s.x+Math.cos(s.yaw)*a+Math.sin(s.yaw)*dep,z=s.z-Math.sin(s.yaw)*a+Math.cos(s.yaw)*dep,ground=g.heightAt(x,z);
  box(stable,id,[x,ground+y0+h/2,z],[w,h,d],s.yaw,tilt,color);
  stable.at(-1).ground=ground;stable.at(-1).baseOffset=y0;stable.at(-1).local=[a,dep];
 };
 const wood=0x7a5634,dark=0x5b3d24,roof=0x6e5a44;
 const posts=[];
 for(let a=-W/2;a<=W/2+.01;a+=W/6)posts.push([a,-D/2]);
 for(let d=-D/2+D/4;d<=D/2+.01;d+=D/4)posts.push([-W/2,d],[W/2,d]);
 posts.push([-1.4,D/2],[1.4,D/2],[-W/2+1.5,D/2],[W/2-1.5,D/2]);
 posts.forEach(([a,d],i)=>b("post_"+i,.16,1.45,.16,a,d,-.2,dark));
 for(const y of [.55,1.05])for(const sign of [-1,1]){
  b("side_rail_"+y+"_"+sign,.08,.1,D,sign*W/2,0,y,wood);
  b("gate_rail_"+y+"_"+sign,W/2-1.4,.1,.08,sign*(1.4+(W/2-1.4)/2),D/2,y,wood);
 }
 b("back_wall",W,2.3,.14,0,-D/2+.05,-.2,wood);
 b("lean_to",W+.4,.1,3,0,-D/2+1.4,2.05,roof,.3);
 for(const [i,a] of [-W/2+.2,0,W/2-.2].entries())b("roof_post_"+i,.16,1.95,.16,a,-D/2+2.8,-.2,dark);
 b("trough",2.2,.45,.55,-W/4,-D/2+.45,0,dark);
 b("trough_water",2,.08,.42,-W/4,-D/2+.45,.4,0x4f7f95);
 b("hay",2,.55,.5,W/4,-D/2+.4,.55,0xc9a95a);
 b("hay_rack",2.2,.08,.6,W/4,-D/2+.4,.5,wood);
 for(const [type,list] of [["hearth",hearth],["field",field]]){
  const a=g.meta.village.buildings.find(b=>b.type===type);if(!a)throw Error("missing "+type);
  const y=g.heightAt(a.x,a.z),at=(x,dy,z)=>[a.x+x*Math.cos(a.rot)+z*Math.sin(a.rot),y+dy,a.z-x*Math.sin(a.rot)+z*Math.cos(a.rot)];
  if(type==="hearth"){
   list.push({id:"stone_base",kind:"frustum",center:at(0,.18,0),top:1.4,bottom:1.5,height:.35,sides:8,yaw:a.rot,color:0x8a8171});
   list.push({id:"fire",kind:"frustum",center:at(0,.45,0),top:0,bottom:.35,height:.55,sides:6,yaw:a.rot,color:0xffa030,emissive:true});
   box(list,"thatch",at(0,2.55,-.4),[2.8,.12,2.2],a.rot,-.35,0x8a7951);
  }else{
   box(list,"soil",at(0,.04,0),[4.2,.08,4.2],a.rot,0,0x795037);
   for(const x of [-2,2])for(const z of [-2,2])box(list,"field_post_"+x+"_"+z,at(x,.55,z),[.12,1.1,.12],a.rot,0,wood);
  }
 }
 return {stable,hearth,field,gate:{x:s.x+Math.sin(s.yaw)*(D/2+1.2),z:s.z+Math.cos(s.yaw)*(D/2+1.2),nominalOpeningM:2.8,postClearanceM:2.64}};
}
export function recipeMesh(recipes){
 const p=[],norm=[],col=[],indices=[];
 const linear=v=>{v/=255;return v<=.04045?v/12.92:((v+.055)/1.055)**2.4;};
 for(const r of recipes){
  const c=[linear(r.color>>16&255),linear(r.color>>8&255),linear(r.color&255)],cy=Math.cos(r.yaw),sy=Math.sin(r.yaw),ct=Math.cos(r.tilt||0),st=Math.sin(r.tilt||0);
  const rot=([x,y,z])=>[cy*x+sy*(st*y+ct*z),ct*y-st*z,-sy*x+cy*(st*y+ct*z)];
  const v=(a,n)=>{const i=p.length/3;p.push(...rot(a).map((x,k)=>x+r.center[k]));norm.push(...rot(n));col.push(...c);return i;};
  const face=(a,b,c,d,n)=>{const k=v(a,n),l=v(b,n),m=v(c,n);indices.push(k,l,m);if(d)indices.push(k,m,v(d,n));};
  if(r.kind==="box"){
   const [x,y,z]=r.size.map(v=>v/2);
   face([-x,-y,z],[x,-y,z],[x,y,z],[-x,y,z],[0,0,1]);
   face([x,-y,-z],[-x,-y,-z],[-x,y,-z],[x,y,-z],[0,0,-1]);
   face([x,-y,z],[x,-y,-z],[x,y,-z],[x,y,z],[1,0,0]);
   face([-x,-y,-z],[-x,-y,z],[-x,y,z],[-x,y,-z],[-1,0,0]);
   face([-x,y,z],[x,y,z],[x,y,-z],[-x,y,-z],[0,1,0]);
   face([-x,-y,-z],[x,-y,-z],[x,-y,z],[-x,-y,z],[0,-1,0]);
  }else if(r.kind==="frustum"){
   const h=r.height/2;
   for(let i=0;i<r.sides;i++){
    const a=i*2*Math.PI/r.sides,b=(i+1)*2*Math.PI/r.sides,pt=(rad,y,t)=>[rad*Math.cos(t),y,rad*Math.sin(t)],n=[Math.cos((a+b)/2),(r.bottom-r.top)/r.height,Math.sin((a+b)/2)],l=Math.hypot(...n),nn=n.map(x=>x/l);
    face(pt(r.bottom,-h,b),pt(r.bottom,-h,a),pt(r.top,h,a),r.top?pt(r.top,h,b):null,nn);
    face([0,-h,0],pt(r.bottom,-h,a),pt(r.bottom,-h,b),null,[0,-1,0]);
    if(r.top)face([0,h,0],pt(r.top,h,b),pt(r.top,h,a),null,[0,1,0]);
   }
  }else throw Error("unknown recipe");
 }
 return {p,norm,col,indices,triangles:indices.length/3};
}
export function auditRecipeMesh(m){
 let minDot=1;
 for(let i=0;i<m.indices.length;i+=3){const [a,b,c]=m.indices.slice(i,i+3).map(j=>m.p.slice(j*3,j*3+3)),u=b.map((x,k)=>x-a[k]),v=c.map((x,k)=>x-a[k]),n=[u[1]*v[2]-u[2]*v[1],u[2]*v[0]-u[0]*v[2],u[0]*v[1]-u[1]*v[0]],l=Math.hypot(...n);if(l<1e-10)throw Error("degenerate recipe");const dot=n.reduce((s,x,k)=>s+x*m.norm[m.indices[i]*3+k],0)/l;if(dot<.9)throw Error("wrong winding");minDot=Math.min(minDot,dot);}
 return {vertices:m.p.length/3,triangles:m.triangles,minNormalDot:minDot};
}

export function appendVillageRecipes(doc,recipes,encode){
 const d=JSON.parse(JSON.stringify(doc));
 for(const k of ["nodes","meshes","materials","accessors","bufferViews","buffers"])d[k]??=[];
 const add=(name,parts,emissive=false)=>{
  const m=recipeMesh(parts),audit=auditRecipeMesh(m),n=m.p.length/3;
  const put=(arr,type,count,index=false,bounds=false)=>{
   const a=new Uint8Array(arr.length*(index?2:4)),dv=new DataView(a.buffer);
   for(let i=0;i<arr.length;i++){if(!Number.isFinite(arr[i]))throw Error("nonfinite vertex");if(index)dv.setUint16(i*2,arr[i],true);else dv.setFloat32(i*4,arr[i],true);}
   const b=d.buffers.push({byteLength:a.length,uri:"data:application/octet-stream;base64,"+encode(a)})-1,v=d.bufferViews.push({buffer:b,byteLength:a.length,target:index?34963:34962})-1;
   const acc={bufferView:v,componentType:index?5123:5126,count,type};
   if(bounds){const min=[Infinity,Infinity,Infinity],max=[-Infinity,-Infinity,-Infinity];for(let j=0;j<arr.length;j++){min[j%3]=Math.min(min[j%3],Math.fround(arr[j]));max[j%3]=Math.max(max[j%3],Math.fround(arr[j]));}acc.min=min;acc.max=max;}
   return d.accessors.push(acc)-1;
  };
  if(n>65535)throw Error("index overflow");
  const material=d.materials.push(emissive?{name:"hearth_fire_review",pbrMetallicRoughness:{baseColorFactor:[1,.352,0.014,1],metallicFactor:0,roughnessFactor:1},emissiveFactor:[1,.352,.014]}:{name:name+"_vertex_color",pbrMetallicRoughness:{baseColorFactor:[1,1,1,1],metallicFactor:0,roughnessFactor:.9}})-1;
  const position=put(m.p,"VEC3",n,false,true),normal=put(m.norm,"VEC3",n),color=put(m.col,"VEC3",n),indices=put(m.indices,"SCALAR",m.indices.length,true);
  const mesh=d.meshes.push({primitives:[{attributes:{POSITION:position,NORMAL:normal,...(emissive?{}:{COLOR_0:color})},indices,material}]})-1;
  d.scenes[d.scene].nodes.push(d.nodes.push({name,mesh})-1);return audit;
 };
 const stats={stable:add("stable",recipes.stable),hearth:add("hearth",recipes.hearth.filter(p=>!p.emissive)),fire:add("hearth_fire",recipes.hearth.filter(p=>p.emissive),true),field:add("field",recipes.field)};
 d.extras={...d.extras,proceduralVillageReview:true,recipeStats:stats,notLiveMaterialParity:true};
 return d;
}

export function stablePlanSvg(recipes){
 const ox=255,oy=215,s=43,colors={0x7a5634:"#99734a",0x5b3d24:"#62452d",0x6e5a44:"#baa07d",0x4f7f95:"#72adbb",0xc9a95a:"#d6b661"},e=[];
 e.push(`<svg xmlns="http://www.w3.org/2000/svg" width="760" height="500" viewBox="0 0 760 500"><rect width="760" height="500" fill="#182a25"/><g font-family="system-ui,sans-serif"><text x="34" y="38" font-size="22" fill="#f1e9d1" font-weight="700">LAKESIDE STABLE · 9 × 6.5 m</text><rect x="${ox-4.5*s}" y="${oy-3.25*s}" width="${9*s}" height="${6.5*s}" fill="#c8b38b" fill-opacity=".22" stroke="#82937d" stroke-dasharray="5 4"/>`);
 const ordered=[...recipes.stable].sort((a,b)=>(a.id==="lean_to"?-1:b.id==="lean_to"?1:0));
 for(const r of ordered){const [x,z]=r.local,[w,,d]=r.size;const fill=colors[r.color]||"#b9a88a";e.push(`<rect x="${ox+(x-w/2)*s}" y="${oy+(z-d/2)*s}" width="${w*s}" height="${d*s}" rx="1" fill="${fill}" ${r.id==="lean_to"?'fill-opacity=".2" stroke="#ddbd88" stroke-dasharray="4 3"':'stroke="#1b241d" stroke-width=".6"'}/>`);}
 e.push(`<path d="M${ox-1.32*s} ${oy+3.5*s}H${ox+1.32*s}" stroke="#e8d08d" stroke-width="2"/><text x="${ox}" y="${oy+4*s}" font-size="13" fill="#f2dca0" text-anchor="middle">2.64 m post clearance</text><path d="M${ox} ${oy+3.8*s}v35" stroke="#f2dca0" stroke-width="2"/><text x="${ox}" y="${oy+5*s}" text-anchor="middle" font-size="12" fill="#f2dca0">GATE TOWARD VILLAGE</text><text x="490" y="100" font-size="17" font-weight="600" fill="#eee9d7">Source geometry</text><text x="490" y="130" font-size="14" fill="#d6e0ca">19 fence posts + 3 roof posts</text><text x="490" y="154" font-size="14" fill="#d6e0ca">8 rails · lean-to · back wall</text><text x="490" y="178" font-size="14" fill="#d6e0ca">Water trough · hay rack</text><text x="490" y="222" font-size="14" fill="#d6e0ca">Roof shown translucent</text><text x="490" y="246" font-size="14" fill="#d6e0ca">Plan view, not rendered game</text><text x="34" y="475" font-size="12" fill="#aabdb0">Source-derived offline review · layout preserved · no runtime changes</text></g></svg>`);
 return e.join("\n");
}
