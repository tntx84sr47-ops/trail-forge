import {deerCoatSample} from "./fauna02-deer-coat-field.mjs";
// Portable triangle-chart atlas; seam-duplicated render vertices keep original skin data.
export function deerAtlas(mesh,{variant="summer",seed=17,size=mesh.tier==="near"?1024:512,sample=deerCoatSample}={}){
 if(![512,1024,2048].includes(size))throw Error("atlas size");
 const T=mesh.indices.length/3,cols=Math.ceil(Math.sqrt(T)),tile=Math.floor(size/cols),pad=2;if(tile<12)throw Error("atlas capacity");
 const baseColor=new Uint8Array(size*size*3),normal=new Uint8Array(size*size*3),orm=new Uint8Array(size*size*3);
 for(let i=0;i<size*size;i++){normal[i*3]=128;normal[i*3+1]=128;normal[i*3+2]=255;orm[i*3]=255;orm[i*3+1]=205;}
 const out={...mesh,positions:[],normals:[],colors:[],joints:[],weights:[],indices:[],uv:[],tangents:[],sourceVertices:[]};
 const add=(a,b)=>a.map((x,i)=>x+b[i]),sub=(a,b)=>a.map((x,i)=>x-b[i]),mul=(a,s)=>a.map(x=>x*s),dot=(a,b)=>a.reduce((s,x,i)=>s+x*b[i],0),cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]],unit=a=>mul(a,1/Math.max(1e-12,Math.hypot(...a))),cl=x=>Math.max(0,Math.min(1,x)),srgb=v=>Math.round(255*(v<=.0031308?12.92*v:1.055*v**(1/2.4)-.055));
 const slice=(a,i,n)=>a.slice(i*n,(i+1)*n),lerp3=(a,b,c,u,v)=>a.map((x,i)=>x*(1-u-v)+b[i]*u+c[i]*v);
 let covered=0;for(let t=0;t<T;t++){
 const ids=mesh.indices.slice(t*3,t*3+3),[a,b,c]=ids.map(i=>slice(mesh.positions,i,3)),[na,nb,nc]=ids.map(i=>slice(mesh.normals,i,3)),e1=sub(b,a),e2=sub(c,a),x0=(t%cols)*tile,y0=Math.floor(t/cols)*tile,L=tile-2*pad-1,rawT=unit(e1);
 const tangent=n=>{const v=unit(sub(rawT,mul(n,dot(rawT,n)))),sgn=dot(cross(n,v),e2)<0?-1:1;return {v,sgn,b:mul(cross(n,v),sgn)};};
 const corner=[[pad,pad],[pad+L,pad],[pad,pad+L]];for(let k=0;k<3;k++){const i=ids[k],n=slice(mesh.normals,i,3),tng=tangent(n);out.positions.push(...slice(mesh.positions,i,3));out.normals.push(...n);out.colors.push(1,1,1);out.joints.push(...slice(mesh.joints,i,4));out.weights.push(...slice(mesh.weights,i,4));out.uv.push((x0+corner[k][0]+.5)/size,(y0+corner[k][1]+.5)/size);out.tangents.push(...tng.v,tng.sgn);out.indices.push(out.indices.length);out.sourceVertices.push(i);}
 for(let py=0;py<tile;py++)for(let px=0;px<tile;px++){let u=cl((px-pad)/L),v=cl((py-pad)/L);if(u+v>1){const excess=(u+v-1)/2;u-=excess;v-=excess;}const p=lerp3(a,b,c,u,v),n=unit(lerp3(na,nb,nc,u,v)),tng=tangent(n),s=sample(p,variant,seed,t),eps=.0015;
 const hT=sample(add(p,mul(tng.v,eps)),variant,seed,t).height,hB=sample(add(p,mul(tng.b,eps)),variant,seed,t).height,nn=unit([-(hT-s.height)/eps,-(hB-s.height)/eps,1]),i=((y0+py)*size+x0+px)*3;
 for(let k=0;k<3;k++){baseColor[i+k]=srgb(s.color[k]);normal[i+k]=Math.round(255*(nn[k]*.5+.5));}orm[i]=255;orm[i+1]=Math.round(s.roughness*255);orm[i+2]=0;covered++;}
 }
 return {mesh:out,size,tile,pad,cols,variant,seed,covered,baseColor,normal,orm};
}
