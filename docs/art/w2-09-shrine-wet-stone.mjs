// W2-09 review-only stone moisture material, no runtime hooks.
// Generate matching dry/wet maps using the same actual stone-only source.
import {stoneMaps} from './w2-09-shrine-arch-export.mjs';
import {rgbPng,base64} from './w2-09-limestone-material.mjs';
export function wetStoneMaps({size=256,wet=.8}={}){
 if(!Number.isInteger(size)||size<32||size>512||!Number.isFinite(wet)||wet<0||wet>1)throw Error('Invalid moisture options');
 const dry=stoneMaps(size),color=dry.color.slice(),normal=dry.normal.slice(),orm=dry.orm.slice(),moisture=new Float32Array(size*size),tau=Math.PI*2;
 const clamp=x=>Math.max(0,Math.min(1,x));
 const field=(u,v)=>clamp(.60+.18*Math.sin(tau*(3*u+v)+.7*Math.sin(tau*2*v))+.12*Math.cos(tau*(5*u-3*v))+.10*Math.sin(tau*(13*u+7*v)));
 for(let y=0;y<size;y++)for(let x=0;x<size;x++){
  const i=y*size+x,w=wet*field((x+.5)/size,(y+.5)/size);
  moisture[i]=w;
  // Darken in linear color space; encode back to sRGB for base color.
  const decode=v=>v<=.04045?v/12.92:((v+.055)/1.055)**2.4;
  const encode=v=>v<=.0031308?12.92*v:1.055*v**(1/2.4)-.055;
  for(let k=0;k<3;k++)color[3*i+k]=Math.round(255*encode(decode(dry.color[3*i+k]/255)*(1-w*[.43,.38,.31][k])));
  orm[3*i+1]=Math.round(255*(dry.orm[3*i+1]/255*(1-w)+.22*w));
 }
 return {size,wet,color,normal,orm,moisture};
}
export function wetSwatch(template,opts={}){
 const g=JSON.parse(JSON.stringify(template)),t=wetStoneMaps(opts);
 g.images=[t.color,t.normal,t.orm].map((a,i)=>({name:['wet_stone_sRGB','stone_normal_linear','wet_ORM_linear'][i],uri:'data:image/png;base64,'+base64(rgbPng(t.size,t.size,a))}));
 g.materials[0].name='wet_stone_review';g.extras={purpose:'2m isolated solid stone swatch, not masonry joints; no runtime approval',size:t.size,wet:t.wet};
 return g;
}
