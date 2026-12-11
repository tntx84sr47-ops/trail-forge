import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import * as THREE from './three.core.js';
import {GLTFLoader} from './GLTFLoader.js';
globalThis.document={};
// Only replace transport (local GLB bytes instead of HTTP) and the texture loading adapter.
GLTFLoader.prototype.loadAsync=async function(url){const b=await readFile('game/'+url.replace(/^\.\//,''));return this.parseAsync(b.buffer.slice(b.byteOffset,b.byteOffset+b.byteLength),'')};
const original=await import('./original/models.ts'),candidate=await import('./candidate/models.ts');
const a=await import('./original/village-meshes.ts'),b=await import('./candidate/village-meshes.ts');
await Promise.all([original.loadModelKit(),candidate.loadModelKit()]);assert(original.modelKitReady()&&candidate.modelKitReady());
const q=s=>{globalThis.location={search:s}};
const attr=g=>{const h=createHash('sha256');for(const k of Object.keys(g.attributes).sort()){h.update(k);const ar=g.attributes[k].array;h.update(Buffer.from(ar.buffer,ar.byteOffset,ar.byteLength))}if(g.index){const ar=g.index.array;h.update(Buffer.from(ar.buffer,ar.byteOffset,ar.byteLength))}return h.digest('hex')};
const desc=g=>g.children.map(m=>({geom:attr(m.geometry),tri:(m.geometry.index?.count??m.geometry.attributes.position.count)/3,map:m.material.map?.name??null,bump:m.material.bumpMap?.name??null,color:m.material.color.getHex(),roughness:m.material.roughness,metalness:m.material.metalness,side:m.material.side}));
let cases=0,changed=0,tower=0,tri=0,cache=0,legacy=0;const materialSet=new Set();const rows=[];
for(const type of ['house','warehouse','market','hall','forge','workshop','tower'])for(let i=0;i<6;i++)for(const mat of ['wood','stone','metal']){
 const uid='test-'+i;q('');const old=a.createNativeBuildingMesh(type,uid,'done',mat),off=b.createNativeBuildingMesh(type,uid,'done',mat);assert.deepEqual(desc(old),desc(off));legacy++;
 q('?wallmat=1');const on=b.createNativeBuildingMesh(type,uid,'done',mat),repeat=b.createNativeBuildingMesh(type,uid,'done',mat);const x=desc(off),y=desc(on);assert.equal(on.userData.g3Model,off.userData.g3Model);assert.equal(on.userData.sharedGeometry,true);assert.equal(x.length,y.length);assert.deepEqual(x.map(v=>[v.geom,v.tri]),y.map(v=>[v.geom,v.tri]));assert(on.children.every((m,j)=>m.geometry===off.children[j].geometry&&m.material===repeat.children[j].material));cache++;
 if(type==='tower'){assert.deepEqual(x,y);tower++;}else{assert.equal(x.length,3);assert.deepEqual(x[0],y[0]);assert.deepEqual(x[2],y[2]);assert(y[1].map.endsWith('/'+({wood:'wood_planks',stone:'stone_wall',metal:'metal_sheet'}[mat])+'.jpg'));assert(y[1].bump.endsWith('/'+({wood:'wood_planks',stone:'stone_wall',metal:'metal_sheet'}[mat])+'_height.png'));assert.notEqual(x[1].map,y[1].map);assert.notEqual(off.children[1].material,on.children[1].material);materialSet.add(on.children[1].material);changed++;}tri+=y.reduce((s,v)=>s+v.tri,0);cases++;
 if(i===0&&mat==='stone')rows.push({type,model:on.userData.g3Model,tri:y.reduce((s,v)=>s+v.tri,0),wall:y[1]?.map??null});
}
console.log(JSON.stringify({revision:THREE.REVISION,cases,legacy,changed,tower,cache,trianglesAcrossCases:tri,uniquePreviewWallMaterials:materialSet.size,rows}));
