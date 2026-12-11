// MARINE-20 surface classification on authored triangle groups; no topology or socket changes.
import {marine19MapMesh} from './marine19-mapping.mjs';
export function marine20Surface(mesh){
 const m=marine19MapMesh(mesh),uv=m.uv.slice(),colors=m.colors.slice(),wet=[],material=[],tags=Object.entries(mesh.tags??{oar:mesh.positions.length/9});
 let start=0;for(const [tag,count] of tags){for(let i=0;i<count;i++){
  const tri=start+i,metal=tag.endsWith('-iron')||tag==='rowlocks'||(tag==='cleats'&&Math.floor(i/12)%2===1);material.push(metal?1:0);
  for(let j=0;j<3;j++){const v=tri*3+j,y=m.positions[v*3+1],a=Math.max(0,Math.min(1,(.14-y)/.38)),w=['hull','endwalls'].includes(tag)?a*a*(3-2*a):0;wet.push(w);
   if(metal){uv[v*2]*=.6/.32;uv[v*2+1]*=.6/.32;for(let k=0;k<3;k++)colors[v*3+k]=1;}
  }
 }start+=count;}
 if(start!==m.positions.length/9)throw Error('tag coverage');return {...m,uv,colors,wet,material};
}
export function marine20Index(mesh){
 const m=marine20Surface(mesh),arrays={positions:[],normals:[],colors:[],uv:[],tangents:[],wet:[]},widths={positions:3,normals:3,colors:3,uv:2,tangents:4,wet:1},seen=new Map(),parts=[[],[]];
 for(let i=0;i<m.positions.length/3;i++){
 const mat=m.material[Math.floor(i/3)],values=Object.fromEntries(Object.entries(widths).map(([k,w])=>[k,m[k].slice(i*w,(i+1)*w).map(Math.fround)])),key=Object.values(values).flat().join(',')+':'+mat;let j=seen.get(key);
 if(j===undefined){j=arrays.positions.length/3;seen.set(key,j);for(const k of Object.keys(arrays))arrays[k].push(...values[k]);}parts[mat].push(j);
 }
 if(arrays.positions.length/3>65535)throw Error('index budget');const indices=Uint16Array.from([...parts[0],...parts[1]]),groups=parts.map((p,i)=>({start:i?parts[0].length:0,count:p.length,materialIndex:i})).filter(g=>g.count);
 const result=Object.fromEntries(Object.entries(arrays).map(([k,v])=>[k,Float32Array.from(v)]));return {...result,indices,groups,bytes:indices.byteLength+Object.values(result).reduce((s,a)=>s+a.byteLength,0)};
}
// Shader patch is explicit and fails closed if the expected Three.js chunks change.
export function marine20WetShader(vertex,fragment){
 const inject=(s,needle,addition)=>{if(!s.includes(needle)||s.indexOf(needle)!==s.lastIndexOf(needle))throw Error('wet shader chunk mismatch '+needle);return s.replace(needle,needle+'\n'+addition);};
 vertex=inject(vertex,'#include <common>','attribute float marineWet; varying float vMarineWet;');
 vertex=inject(vertex,'#include <begin_vertex>','vMarineWet = marineWet;');
 fragment=inject(fragment,'#include <common>','varying float vMarineWet; uniform float marineWetStrength;');
 fragment=inject(fragment,'#include <color_fragment>','diffuseColor.rgb *= 1.0 - 0.26 * clamp(vMarineWet * marineWetStrength, 0.0, 1.0);');
 fragment=inject(fragment,'#include <roughnessmap_fragment>','roughnessFactor = max(0.18, roughnessFactor - 0.24 * clamp(vMarineWet * marineWetStrength, 0.0, 1.0));');
 return {vertex,fragment};
}
