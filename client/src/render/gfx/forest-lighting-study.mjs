import {leafLight,canopyVisibility,aerialPerspective} from './forest-lighting-optics.mjs';
import {treeBlueprint} from './tree-art-data.mjs';
import {displayRGB} from './actor-lighting-probe.mjs';
/** Reproducible software study using existing tree crown/branch recipes, not full mesh renderer.
 * Same camera, crown shapes, branch shapes, ground and sun for both panels.
 */
const unit=v=>{const n=Math.hypot(...v);return v.map(x=>x/n);};
const dot=(a,b)=>a.reduce((s,x,i)=>s+x*b[i],0);
const clamp=x=>Math.max(0,Math.min(1,x));
const lin=x=>{x/=255;return x<=.04045?x/12.92:((x+.055)/1.055)**2.4;};
const color=n=>[lin((n>>16)&255),lin((n>>8)&255),lin(n&255)];
const rgb=a=>'rgb('+displayRGB(a).join(',')+')';
const L=unit([-0.62,.67,-.41]),fog=[.44,.53,.51],camera=[0,2.2,12];
const layout=[['oak',-4,-2,42],['birch',4,-4,84],['pine',-7,-10,17],['cypress',6,-13,37],['oak',-3,-17,91],['pine',3,-23,12],['birch',-8,-28,8],['pine',8,-32,61]];
export function forestScene(){
 const branches=[],crowns=[];
 for(const [species,x,z,seed] of layout){
  const t=treeBlueprint(species,'mature',seed,'near'),p=a=>[a[0]+x,a[1],a[2]+z];
  for(const b of t.bark)branches.push({a:p(b.a),b:p(b.b),r0:b.r0,r1:b.r1,albedo:color(t.palette.bark)});
  for(const c of t.crowns)crowns.push({center:p(c.at),radii:c.size,density:.52,albedo:color(t.palette.leaf[c.color]),kind:species==='pine'?'needle':species==='cypress'?'wetleaf':'broadleaf'});
 }
 return {branches,crowns};
}
function project(p){const d=12-p[2],s=365/d;return [300+p[0]*s,208+(2.2-p[1])*s,s];}
function fogged(col,p,enhanced){const d=Math.hypot(...p.map((x,i)=>x-camera[i])),f=enhanced?aerialPerspective(d,camera[1],p[1],{extinction:.018,heightFalloff:.11}):1-Math.exp(-.006*d);return col.map((v,i)=>v*(1-f)+fog[i]*f);}
export function renderForestPanel(enhanced){
 const {branches,crowns}=forestScene(),out=[];
 out.push('<rect width="600" height="360" fill="#9daea9"/>');
 // Fixed ground grid: only lighting changes; crown ray intersections give dappled shade.
 for(let z=-35;z<10;z+=.55)for(let x=-16;x<16;x+=.55){
  const p=[x+.275,0,z+.275],pts=[[x,0,z],[x+.55,0,z],[x+.55,0,z+.55],[x,0,z+.55]].map(project);
  if(pts.every(v=>v[0]<0)||pts.every(v=>v[0]>600)||pts.every(v=>v[1]>360))continue;
  const c=canopyVisibility(p,L,crowns),shade=enhanced?(.38*c.indirect+.62*c.direct):.72;
  const detail=.91+.09*Math.sin(x*12.3+z*8.1),path=Math.abs(p[0])<1.25;
  const base=path?[.23,.18,.115]:[.085,.145,.055];
  const col=fogged(base.map(v=>v*shade*detail),p,enhanced);
  out.push('<polygon points="'+pts.map(a=>a.slice(0,2).map(v=>v.toFixed(2)).join(',')).join(' ')+'" fill="'+rgb(col)+'"/>');
 }
 const objects=[...branches.map(b=>({type:'branch',data:b,z:(b.a[2]+b.b[2])/2})),...crowns.map(c=>({type:'crown',data:c,z:c.center[2]}))].sort((a,b)=>a.z-b.z);
 for(const {type,data:o} of objects){
  if(type==='branch'){
   const a=project(o.a),b=project(o.b),p=o.a.map((v,i)=>(v+o.b[i])/2),shade=enhanced?(.42+.58*canopyVisibility(p,L,crowns).indirect):.72;
   out.push('<path d="M'+a[0].toFixed(2)+' '+a[1].toFixed(2)+' L'+b[0].toFixed(2)+' '+b[1].toFixed(2)+'" stroke="'+rgb(fogged(o.albedo.map(x=>x*shade),p,enhanced))+'" stroke-width="'+Math.max(.4,(o.r0*a[2]+o.r1*b[2])).toFixed(2)+'" stroke-linecap="round"/>');
  }else{
   const p=project(o.center),rx=o.radii[0]*p[2],ry=o.radii[1]*p[2];
   // Fixed crown proxy sample facets on both sides, no new geometry in candidate.
   for(let j=0;j<7;j++)for(let i=0;i<9;i++){
    const u=(i-4)/4.4,v=(j-3)/3.4;if(u*u+v*v>1)continue;
    const n=unit([u,-v,Math.sqrt(Math.max(0,1-u*u-v*v))]),w=[o.center[0]+u*o.radii[0],o.center[1]-v*o.radii[1],o.center[2]];
    const front=clamp(dot(n,L)),f=leafLight({kind:o.kind,normal:n,light:L,albedo:o.albedo,thickness:.48,shadowVisibility:1});
    const c=enhanced?f.total.map((x,k)=>x*.86+o.albedo[k]*.32):o.albedo.map(x=>x*(.42+.74*front));
    out.push('<ellipse cx="'+(p[0]+u*rx).toFixed(2)+'" cy="'+(p[1]+v*ry).toFixed(2)+'" rx="'+(rx*.265).toFixed(2)+'" ry="'+(ry*.31).toFixed(2)+'" fill="'+rgb(fogged(c,w,enhanced))+'"/>');
   }
  }
 }
 return out.join('');
}
export function forestComparisonSVG(){
 return '<svg xmlns="http://www.w3.org/2000/svg" width="1240" height="470" viewBox="0 0 1240 470"><defs><clipPath id="a"><rect width="600" height="360"/></clipPath></defs><rect width="1240" height="470" fill="#182128"/><g fill="#e9eee8" font-family="sans-serif"><text x="15" y="28" font-size="23" font-weight="bold">M3.7 | Forest light — matched crown proxy study</text><text x="15" y="51" font-size="13">Same eight authored tree recipes, camera and sun. Optical model only; not Godot / Metal.</text><text x="15" y="77" font-size="15" font-weight="bold">BEFORE — neutral fill</text><text x="625" y="77" font-size="15" font-weight="bold">AFTER — canopy transmission + height haze</text></g><g transform="translate(15 86)" clip-path="url(#a)">'+renderForestPanel(false)+'</g><g transform="translate(625 86)" clip-path="url(#a)">'+renderForestPanel(true)+'</g><text x="15" y="462" fill="#b7c5c4" font-family="sans-serif" font-size="11">Actual tree blueprint positions; crowns are analytic proxies, not full foliage meshes. No performance claim.</text></svg>';
}
