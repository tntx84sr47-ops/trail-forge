import {filterNormalRoughness} from "./m35-normal-filter.mjs";
// M3.5 offline world-space sampling reference; not a runtime shader.
export function makeSurfaceSampler(maps,meters){
 if(!Number.isFinite(meters)||meters<=0||!Number.isInteger(maps.size)||maps.size<2||(maps.size&(maps.size-1))!==0)throw Error("invalid sampler");
 const s=maps.size,n=s*s,levels=[],lin=x=>x<=.04045?x/12.92:((x+.055)/1.055)**2.4;
 for(const k of ["albedo","normal","orm"])if(maps[k]?.length!==n*4)throw Error("invalid map "+k);
 let data=new Float32Array(n*8);
 for(let i=0;i<n;i++){let j=i*8,k=i*4;for(let c=0;c<3;c++){data[j+c]=lin(maps.albedo[k+c]/255);data[j+3+c]=maps.normal[k+c]/127.5-1;}data[j+6]=maps.orm[k]/255;data[j+7]=(maps.orm[k+1]/255)**2;}
 for(let size=s;;size/=2){levels.push({size,data});if(size===1)break;const next=new Float32Array(size*size*2);for(let y=0;y<size/2;y++)for(let x=0;x<size/2;x++)for(let c=0;c<8;c++)next[(y*size/2+x)*8+c]=.25*(data[(2*y*size+2*x)*8+c]+data[(2*y*size+2*x+1)*8+c]+data[((2*y+1)*size+2*x)*8+c]+data[((2*y+1)*size+2*x+1)*8+c]);data=next;}
 const wrap=(x,n)=>((x%n)+n)%n;
 function at(level,u,v){const {size,data}=levels[level];if(size===1)return Array.from(data);const x=u*size,y=v*size,ix=Math.floor(x),iy=Math.floor(y),fx=x-ix,fy=y-iy,out=new Array(8).fill(0);for(let j=0;j<2;j++)for(let i=0;i<2;i++){const p=(wrap(iy+j,size)*size+wrap(ix+i,size))*8,w=(i?fx:1-fx)*(j?fy:1-fy);for(let c=0;c<8;c++)out[c]+=data[p+c]*w;}return out;}
 return {meters,size:s,read(u,v,footprint){let lod=Math.min(levels.length-1,Math.max(0,Math.log2(Math.max(1,footprint*s/meters)))),lo=Math.floor(lod),hi=Math.min(lo+1,levels.length-1),a=at(lo,u,v),b=at(hi,u,v);return a.map((x,c)=>x+(b[c]-x)*(lod-lo));}};
}

export function worldMaterial(sampler,x,z,footprint,seed=42,mode="multiscale"){
 if(![x,z,footprint].every(Number.isFinite)||footprint<=0||!Number.isSafeInteger(seed)||!["multiscale","repeat","multiscale-aa","repeat-aa"].includes(mode))throw Error("invalid world sample");
 const clamp=x=>Math.max(0,Math.min(1,x)),smooth=x=>{x=clamp(x);return x*x*(3-2*x);},mix=(a,b,t)=>a+(b-a)*t;
 const hash=(i,j,k)=>{let h=Math.imul(i,374761393)^Math.imul(j,668265263)^Math.imul((seed|0)+k,1597334677);h=Math.imul(h^(h>>>13),1274126177);return ((h^(h>>>16))>>>0)/4294967295;};
 function noise(x,z,k){const i=Math.floor(x),j=Math.floor(z),u=smooth(x-i),v=smooth(z-j);return mix(mix(hash(i,j,k),hash(i+1,j,k),u),mix(hash(i,j+1,k),hash(i+1,j+1,k),u),v);}
 let p;
 if(mode==="repeat"||mode==="repeat-aa")p=sampler.read(x/sampler.meters,z/sampler.meters,footprint);
 else{
  const cell=4.3,i=Math.floor(x/cell),j=Math.floor(z/cell),fx=smooth(x/cell-i),fy=smooth(z/cell-j);
  p=new Array(8).fill(0);
  for(let b=0;b<2;b++)for(let a=0;a<2;a++){
   const cx=i+a,cz=j+b,theta=hash(cx,cz,11)*Math.PI*2,cos=Math.cos(theta),sin=Math.sin(theta),weight=(a?fx:1-fx)*(b?fy:1-fy);
   const u=(cos*x-sin*z)/sampler.meters+hash(cx,cz,12),v=(sin*x+cos*z)/sampler.meters+hash(cx,cz,13),q=sampler.read(u,v,footprint);
   // Pull sampled normal back through the UV rotation to common world axes.
   const nx=cos*q[3]+sin*q[4],ny=-sin*q[3]+cos*q[4];q[3]=nx;q[4]=ny;
   for(let c=0;c<8;c++)p[c]+=q[c]*weight;
  }
  const macro=noise(x/12,z/12,51),mid=noise(x/3.7,z/3.7,52),gain=.81+.26*macro+.13*mid;
  for(let c=0;c<3;c++)p[c]*=gain;
 }
 const len=Math.hypot(p[3],p[4],p[5]),roughness=Math.sqrt(clamp(p[7]));
 const base=p.slice(0,3).map(clamp),ao=clamp(p[6]);
 if(mode.endsWith("-aa")){
  const f=filterNormalRoughness(p.slice(3,6),roughness,.5);
  return {base,normal:f.normal,ao,roughness:f.roughness};
 }
 return {base,normal:len>1e-8?p.slice(3,6).map(x=>x/len):[0,0,1],ao,roughness};
}

export function blendWorldMaterials(a,b,weight){
 if(!Number.isFinite(weight)||weight<0||weight>1)throw Error("invalid blend");
 if(weight===0)return a;if(weight===1)return b;
 const t=weight*weight*(3-2*weight),mix=(a,b)=>a+(b-a)*t,normal=a.normal.map((x,i)=>mix(x,b.normal[i])),l=Math.hypot(...normal);
 return {base:a.base.map((x,i)=>mix(x,b.base[i])),normal:l>1e-8?normal.map(x=>x/l):[0,0,1],ao:mix(a.ao,b.ao),roughness:Math.sqrt(mix(a.roughness**2,b.roughness**2))};
}
