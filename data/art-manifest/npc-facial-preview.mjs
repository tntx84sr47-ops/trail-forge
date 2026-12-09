// node data/art-manifest/npc-facial-preview.mjs OUTPUT.svg
import {readFileSync,writeFileSync} from 'node:fs';
import {decodePortrait} from './npc-portable-identity.mjs';
import {heroGltfBuilder,weldedNormals} from './hero-portable-export.mjs';
import {bakeRepairedPortrait} from './npc-facial-bake.mjs';
import {portraitSheet} from './npc-portable-preview.mjs';
function posed(source,w){const r=decodePortrait(source),prim=source.meshes[0].primitives[0],p=r(prim.attributes.POSITION),ix=r(prim.indices),d=prim.targets.map(t=>r(t.POSITION)),pos=p.map((x,i)=>x+w.reduce((s,v,j)=>s+v*d[j][i],0)),ids=[];for(let i=0;i<p.length;i+=3)ids.push(p.slice(i,i+3).join(','));const {doc,accessor,finish}=heroGltfBuilder();doc.meshes=[{primitives:[{attributes:{POSITION:accessor(pos,'VEC3',5126,34962,true),NORMAL:accessor(weldedNormals(pos,ix,ids),'VEC3',5126,34962)},indices:accessor(ix,'SCALAR',5123,34963)}]}];return finish();}
export function facialPreview(source){const out=bakeRepairedPortrait(source),panels=[];for(const [label,w] of [['blink',[1,1,0]],['mouth',[0,0,1]],['combined',[1,1,1]]])panels.push({id:label+' before',doc:posed(source,w)},{id:label+' after',doc:posed(out.doc,w)});return portraitSheet(source,panels,decodePortrait).replace('M3i | actual head mesh, front + 3/4 | no separate eyes, hair or engine render','M3k | full weights, before / after | actual head mesh, no eyes or hair');}
if(process.argv[2])writeFileSync(process.argv[2],facialPreview(JSON.parse(readFileSync(new URL('./hero-portable-head.gltf',import.meta.url),'utf8'))),{flag:'wx'});
