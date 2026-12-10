// CPU sample of actual M3.4 texture arrays, not a Godot/PBR screenshot.
import {marineTextureMaps,marineBase64,marinePng} from './marine07-materials.mjs';
export function marineMaterialPreview(bakeMaterial,surfaces){
 const size=64,W=900,H=542,rows=[{id:"oak_longgrain",label:"OAK / DRY",wet:0,tint:[.36,.23,.12]},{id:"oak_longgrain",label:"OAK / WET",wet:1,tint:[.26,.166,.086]},{id:"oak_endgrain",label:"END GRAIN",wet:0,tint:[.42,.28,.15]},{id:"linen",label:"SAIL LINEN",wet:0,tint:[.76,.70,.55]},{id:"forged_iron",label:"IRON",wet:0,tint:[.29,.28,.25]}],N=40,lin=x=>{x/=255;return x<=.04045?x/12.92:((x+.055)/1.055)**2.4},rgb=x=>Math.round(255*Math.min(1,Math.max(0,x<=.0031308?12.92*x:1.055*x**(1/2.4)-.055))),light=[.65,-.28,.706],clamp=x=>Math.min(1,Math.max(0,x));
 let g="";
 for(let i=0;i<rows.length;i++){const r=rows[i],m=marineTextureMaps(bakeMaterial,surfaces,r.id,{size,wet:r.wet}),y=40+i*98;
  const paths=new Map(),flat=r.tint.map(x=>rgb(x*(.30+.70*light[2]))),hex=c=>"#"+c.map(x=>x.toString(16).padStart(2,"0")).join("");
  g+=`<text x="15" y="${y+18}" font-weight="bold" font-size="12">${r.label}</text><text x="15" y="${y+35}" font-size="11">${m.tileMeters} m tile</text><rect x="160" y="${y}" width="120" height="84" fill="${hex(flat)}"/>`;
  for(let j=0;j<N;j++)for(let k=0;k<N*2;k++){const px=Math.floor(k/(N*2)*size),py=Math.floor(j/N*size),o=(py*size+px)*4,n=[m.normal[o]/127.5-1,m.normal[o+1]/127.5-1,m.normal[o+2]/127.5-1],d=Math.max(0,n.reduce((s,v,k)=>s+v*light[k],0)),rough=m.orm[o+1]/255,ao=m.orm[o]/255,shine=(1-rough)*Math.pow(d,14)*.16,col=r.tint.map((v,c)=>rgb(clamp(v*lin(m.albedo[o+c])*(.30+.70*d)*ao+shine))),key=hex(col);paths.set(key,(paths.get(key)||"")+`M${300+k*5} ${y+j*2}h5v2h-5z`);}
  g+=`<g shape-rendering="crispEdges">${[...paths].map(([k,d])=>`<path fill="${k}" d="${d}"/>`).join("")}</g>`;
  const normal=marineBase64(marinePng(m.normal,size,false)),orm=marineBase64(marinePng(m.orm,size,false));
  g+=`<image x="725" y="${y}" width="80" height="80" href="data:image/png;base64,${normal}"/><image x="810" y="${y}" width="80" height="80" href="data:image/png;base64,${orm}"/>`;
 }
 return `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}"><rect width="${W}" height="${H}" fill="#e8ebe4"/><g fill="#263e3e" font-family="sans-serif"><text x="15" y="23" font-size="16" font-weight="bold">MARINE-07 · ACTUAL M3.4 MAP SAMPLES</text><text x="160" y="35" font-size="10">Flat tint</text><text x="300" y="35" font-size="10">CPU material sample, simplified grazing light</text><text x="725" y="35" font-size="10">Normal</text><text x="810" y="35" font-size="10">ORM</text>${g}</g></svg>`;
}
