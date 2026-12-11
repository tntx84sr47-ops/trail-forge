import * as b from './hero-narrative-performance.mjs';
import * as c from './hero-narrative-continuity.mjs';
import * as s from './hero-narrative-social.mjs';
import * as e from './hero-narrative-effort.mjs';
import * as skin from './hero-narrative-portable-skin.mjs';
import {readFileSync,writeFileSync} from 'node:fs';
function renderSheet(input,skin,b,c,s,e){
 const api=skin.preparePortableSkin(input),P=api.primitives;
 const W=240,H=320,scale=140,rows=[["Neutral",null,0],["Dawn", "dawn",3.7866666667],["Resolve","resolve",2.755],["Greeting","greeting",2.0416666667],["Recover","recover",1.85],["Prepare","prepare",2.405]];
 const neutral=api.skinPose({}),minY=Math.min(...neutral.map(a=>Math.min(...a.filter((_,i)=>i%3===1)))),maxY=Math.max(...neutral.map(a=>Math.max(...a.filter((_,i)=>i%3===1))));
 const sample=(n,t)=>!n?{}:Object.hasOwn(b.HERO_NARRATIVE_CLIPS,n)?c.sampleMovingPose(n,t):Object.hasOwn(s.HERO_SOCIAL_CLIPS,n)?s.sampleSocialPose(n,t):e.sampleEffortPose(n,t);
 const panels=[],clamp=x=>Math.max(0,Math.min(1,x)),unit=v=>{const d=Math.hypot(...v);return d>1e-12?v.map(x=>x/d):[0,0,1]},dot=(a,b)=>a.reduce((z,v,i)=>z+v*b[i],0),cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]],minus=(a,b)=>a.map((v,i)=>v-b[i]);
 const srgb=x=>x<=.0031308?12.92*x:1.055*Math.pow(x,1/2.4)-.055;
 for(const [label,name,t] of rows)for(const yaw of [0,Math.PI/3]){
  const positions=api.skinPose(sample(name,t)),pixels=new Uint8Array(W*H*3),depth=new Float64Array(W*H).fill(-Infinity);
  for(let i=0;i<W*H;i++){pixels[3*i]=229;pixels[3*i+1]=231;pixels[3*i+2]=224;}
  const C=Math.cos(yaw),S=Math.sin(yaw),light=unit([-.45,.8,.65]);let triangles=0,visibleSamples=0;
  for(let j=0;j<P.length;j++){
   const p=P[j],pos=positions[j],count=pos.length/3,verts=Array.from({length:count},(_,i)=>[pos[3*i]*C-pos[3*i+2]*S,pos[3*i+1],pos[3*i]*S+pos[3*i+2]*C]),screen=verts.map(v=>[W/2+v[0]*scale,H-23-(v[1]-minY)*scale,v[2]]);
   const normals=Array.from({length:count},()=>[0,0,0]);for(let k=0;k<p.indices.length;k+=3){const ids=Array.from(p.indices.slice(k,k+3)),a=verts[ids[0]],n=cross(minus(verts[ids[1]],a),minus(verts[ids[2]],a));for(const id of ids)for(let q=0;q<3;q++)normals[id][q]+=n[q];}
   const cols=normals.map((n,i)=>{const l=.42+.58*Math.max(0,dot(unit(n),light));return [0,1,2].map(q=>Math.round(255*clamp(srgb(clamp(p.colors[3*i+q]*l)))));});
   for(let k=0;k<p.indices.length;k+=3){
    const ids=Array.from(p.indices.slice(k,k+3)),[a,b,c]=ids.map(i=>screen[i]),den=(b[1]-c[1])*(a[0]-c[0])+(c[0]-b[0])*(a[1]-c[1]);if(Math.abs(den)<1e-10)continue;triangles++;
    const x0=Math.max(0,Math.floor(Math.min(a[0],b[0],c[0]))),x1=Math.min(W-1,Math.ceil(Math.max(a[0],b[0],c[0]))),y0=Math.max(0,Math.floor(Math.min(a[1],b[1],c[1]))),y1=Math.min(H-1,Math.ceil(Math.max(a[1],b[1],c[1])));
    for(let y=y0;y<=y1;y++)for(let x=x0;x<=x1;x++){
     const u=((b[1]-c[1])*(x+.5-c[0])+(c[0]-b[0])*(y+.5-c[1]))/den,v=((c[1]-a[1])*(x+.5-c[0])+(a[0]-c[0])*(y+.5-c[1]))/den,w=1-u-v;if(Math.min(u,v,w)<-1e-9)continue;
     const z=u*a[2]+v*b[2]+w*c[2],i=y*W+x;if(z<=depth[i])continue;depth[i]=z;for(let q=0;q<3;q++)pixels[3*i+q]=Math.round(u*cols[ids[0]][q]+v*cols[ids[1]][q]+w*cols[ids[2]][q]);visibleSamples++;
    }
   }
  }
  panels.push({label,name,t,yaw,pixels,triangles,visiblePixels:depth.filter(Number.isFinite).length,visibleSamples});
 }
 return {W,H,minY,maxY,scale,panels};
}
function makeSvg(out){
 const {W,H,panels}=out;let svg=`<svg xmlns="http://www.w3.org/2000/svg" width="${6*W}" height="${2*(H+30)+60}" viewBox="0 0 ${6*W} ${2*(H+30)+60}"><rect width="100%" height="100%" fill="#e5e7e0"/><g font-family="Arial,sans-serif" fill="#24332d"><text x="16" y="26" font-size="20" font-weight="bold">TRAIL FRONTIER — portable hero / actual CPU skin &amp; raster</text><text x="16" y="45" font-size="12">Frozen older pilot • vertex colors, computed normals, z-buffer • no game renderer or latest web model</text>`;
 for(let i=0;i<panels.length;i++){const p=panels[i],x=Math.floor(i/2)*W,y=60+(i%2)*(H+30),groups=new Map();for(let v=0;v<H;v++){let u=0;while(u<W){const id=(v*W+u)*3,co=[0,1,2].map(k=>Math.min(255,Math.round(p.pixels[id+k]/12)*12)),key=co.join(",");let end=u+1;while(end<W&&[0,1,2].every(k=>Math.min(255,Math.round(p.pixels[(v*W+end)*3+k]/12)*12)===co[k]))end++;if(!(p.pixels[id]===229&&p.pixels[id+1]===231&&p.pixels[id+2]===224)){const a=groups.get(key)??[];a.push(`M${u} ${v}h${end-u}v1h-${end-u}z`);groups.set(key,a);}u=end;}}
 svg+=`<g transform="translate(${x} ${y})"><rect width="${W}" height="${H}" fill="#e5e7e0"/>`;for(const [key,paths] of groups)svg+=`<path fill="rgb(${key})" d="${paths.join("")}"/>`;svg+=`<text x="${W/2}" y="${H+18}" text-anchor="middle" font-size="13">${p.label} ${p.t.toFixed(2)}s · ${p.yaw?"60°":"front"}</text></g>`;}
 return svg+"</g></svg>";
}
const data=renderSheet(JSON.parse(readFileSync(process.argv[2],'utf8')),skin,b,c,s,e);
writeFileSync(process.argv[3],makeSvg(data),{flag:'wx'});
console.log(JSON.stringify({minY:data.minY,maxY:data.maxY,panels:data.panels.map(({pixels,...p})=>p)},null,2));
