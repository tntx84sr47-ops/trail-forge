// V10.8-ART: actual material swatch pixels from weather maps under matched light.
import {WEATHER_FAMILIES,WEATHER_STATES,bakeWeatherMaterial} from "./m35-weather-material.mjs";
import {encodeRefinedPng,bytesToBase64} from "./m35-refined-textured-gltf.mjs";
const clamp=x=>Math.max(0,Math.min(1,x)),linear=x=>x<=.04045?x/12.92:((x+.055)/1.055)**2.4,srgb=x=>x<=.0031308?12.92*x:1.055*x**(1/2.4)-.055;
const unit=a=>a.map(v=>v/Math.hypot(...a)),dot=(a,b)=>a.reduce((s,x,i)=>s+x*b[i],0);
export function renderWeatherBoard(size=128,seed=42){
 if(!Number.isInteger(size)||size<32||size>256)throw Error("invalid board size");
 const width=size*4,height=size*3,rgba=new Uint8Array(width*height*4),L=unit([-.62,-.38,.69]),H=unit([L[0],L[1],L[2]+1]),metrics=[];
 for(const [row,kind] of WEATHER_FAMILIES.entries())for(const [col,[state,settings]] of Object.entries(WEATHER_STATES).entries()){
  const m=bakeWeatherMaterial(kind,size,settings,seed);
  for(let y=0;y<size;y++)for(let x=0;x<size;x++){
   const i=4*(y*size+x),o=4*((row*size+y)*width+col*size+x);
   const n=unit([0,1,2].map(c=>m.normal[i+c]/255*2-1)),rough=m.orm[i+1]/255,ao=m.orm[i]/255;
   const nl=Math.max(0,dot(n,L)),nh=Math.max(0,dot(n,H)),nv=Math.max(0,n[2]),a2=rough**4;
   const D=a2/(Math.PI*(nh*nh*(a2-1)+1)**2),k=(rough+1)**2/8,G=(nl/(nl*(1-k)+k))*(nv/(nv*(1-k)+k)),F=.04+.96*(1-H[2])**5;
   const spec=nl>0&&nv>0?D*G*F/(4*nv)*.9:0;
   for(let c=0;c<3;c++){const base=linear(m.albedo[i+c]/255),v=base*(.3*ao+.7*nl)+spec;rgba[o+c]=Math.round(clamp(srgb(clamp(v)))*255);}rgba[o+3]=255;
  }
  metrics.push({kind,state,mossCoverage:m.mossCoverage,meanDamage:m.meanDamage});
 }
 return {width,height,rgba,metrics};
}
export function weatherBoardSvg(size=128,seed=42){
 const b=renderWeatherBoard(size,seed),uri="data:image/png;base64,"+bytesToBase64(encodeRefinedPng(b.width,b.height,b.rgba,true)),w=b.width+80,h=b.height+78;
 const columns=["Fresh","Aged","Mossy*","Rain"],rows=["Root bark","Leaf litter","Stone"];
 return {svg:`<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}"><rect width="100%" height="100%" fill="#242522"/><g fill="#eee9dc" font-family="sans-serif" font-size="12"><text x="12" y="19">M3.5 V10.8-ART | CPU PBR swatches</text>${columns.map((v,i)=>`<text x="${70+(i+.5)*size}" y="40" text-anchor="middle">${v}</text>`).join("")}${rows.map((v,i)=>`<text x="5" y="${46+(i+.5)*size}" font-size="10">${v}</text>`).join("")}<text x="12" y="${h-12}" font-size="10">*Leaf moss disabled. Same light and exposure. Not a native render.</text></g><image x="70" y="46" width="${b.width}" height="${b.height}" xlink:href="${uri}"/></svg>\n`,metrics:b.metrics};
}
