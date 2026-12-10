import {mapDisplay,encodeSDR,displayMetrics} from './display-tone-reference.mjs';
import {shadeActorProbe} from './actor-lighting-probe.mjs';
const unit=v=>{const n=Math.hypot(...v);return v.map(x=>x/n);};
const specimens=[['Skin','skin',[.48,.25,.15]],['Dark skin','skin',[.12,.065,.035]],['Linen','linen',[.72,.68,.53]],['Iron','iron',[.52,.55,.58]],['Leather','leather',[.16,.075,.035]],['Wet stone','ground',[.16,.19,.18]]];
const light=unit([-.45,.65,.62]);
function color(c,mode){return 'rgb('+encodeSDR(mapDisplay(c,0,mode)).join(',')+')';}
export function renderToneStudy(){
 const W=768,H=560,parts=['<svg xmlns="http://www.w3.org/2000/svg" width="'+W+'" height="'+H+'" viewBox="0 0 '+W+' '+H+'"><rect width="100%" height="100%" fill="#20282d"/><g font-family="sans-serif" fill="#e6e9e6"><text x="16" y="27" font-size="21" font-weight="bold">M3.7 | SDR tone mapping study</text><text x="16" y="47" font-size="12">Identical scene-linear input, exposure and material probes. Reference vs candidate.</text><text x="16" y="72" font-size="13" font-weight="bold">BEFORE — per-channel rational reference</text><text x="390" y="72" font-size="13" font-weight="bold">AFTER — luminance shoulder + gamut compression</text></g>'];
 const metrics={};
 for(const [panel,mode] of ['reference','candidate'].entries()){
  const ox=16+panel*374,pixels=[];
  for(let i=0;i<256;i++){const p=[i/32,i/32,i/32];parts.push('<rect x="'+(ox+i*1.37).toFixed(2)+'" y="86" width="1.45" height="38" fill="'+color(p,mode)+'"/>');}
  parts.push('<text x="'+ox+'" y="140" fill="#c5d0d0" font-family="sans-serif" font-size="11">Neutral HDR ramp: 0–7.97 linear</text>');
  for(let s=0;s<specimens.length;s++){
   const [label,kind,base]=specimens[s],cx=ox+59+(s%3)*115,cy=210+Math.floor(s/3)*120;
   parts.push('<text x="'+cx+'" y="'+(cy+53)+'" fill="#e5e9e4" font-family="sans-serif" text-anchor="middle" font-size="11">'+label+'</text>');
   for(let y=-20;y<=20;y++)for(let x=-20;x<=20;x++){
    const u=x/20,v=-y/20,q=1-u*u-v*v;if(q<=0)continue;
    const n=[u,v,Math.sqrt(q)],c=shadeActorProbe({kind,albedo:base,normal:n,view:[0,0,1],light,direct:6.0,ambient:.7});
    if(s===5){const h=Math.max(0,n[0]*light[0]+n[1]*light[1]+n[2]*light[2])**24;for(let j=0;j<3;j++)c[j]+=h*[5,4.6,4.1][j];}
    pixels.push(encodeSDR(mapDisplay(c,0,mode)));
    parts.push('<rect x="'+(cx+x*2)+'" y="'+(cy+y*2)+'" width="2.1" height="2.1" fill="'+color(c,mode)+'"/>');
   }
  }
  metrics[mode]=displayMetrics(pixels);
  const accents=[[8,2,.3],[.2,6,1],[.1,.4,7],[5,4,3],[.015,.01,.008],[.2,.1,.05]];
  for(let i=0;i<accents.length;i++)parts.push('<rect x="'+(ox+i*57)+'" y="405" width="54" height="44" fill="'+color(accents[i],mode)+'"/>');
  parts.push('<text x="'+ox+'" y="467" fill="#c5d0d0" font-family="sans-serif" font-size="11">HDR color / shadow patches (synthetic)</text>');
  parts.push('<text x="'+ox+'" y="495" fill="#e6e9e6" font-family="sans-serif" font-size="12">Material pixels with any channel at 255: '+(metrics[mode].channelClipFraction*100).toFixed(1)+'%</text>');
 }
 parts.push('<path d="M384 60V514" stroke="#65757b"/><text x="16" y="544" fill="#b3c2c3" font-family="sans-serif" font-size="11">Offline analytic swatches; not actual hero, textures, Godot, Metal or calibrated display output.</text></svg>');
 return {svg:parts.join(''),metrics};
}
