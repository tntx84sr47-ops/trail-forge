import * as THREE from 'three';
import {createGame,questSites,questSitesV2} from './quest-sites-compiled.js';
import {createLakeArtLantern,createForestArtLantern,createMeadowArtLantern} from './regional-lantern-view.js';
import {createRidgeArtLantern} from './ridge-shrine-view.js';
import {createLantern} from './dungeon-view.js';
THREE.TextureLoader.prototype.load=function(){return new THREE.Texture()};
const models={lake:createLakeArtLantern,forest:createForestArtLantern,meadow:createMeadowArtLantern,mountain:createRidgeArtLantern,surf:()=>createLantern('lighthouse')};
const footprints={};
for(const [id,f] of Object.entries(models)){
 const v=f();v.group.updateMatrixWorld(true);const vertices=[];
 v.group.traverseVisible(m=>{if(!m.isMesh)return;const a=m.geometry.attributes.position;const transforms=[];if(m.isInstancedMesh){for(let i=0;i<m.count;i++){const mm=new THREE.Matrix4();m.getMatrixAt(i,mm);transforms.push(m.matrixWorld.clone().multiply(mm));}}else transforms.push(m.matrixWorld);for(const mm of transforms)for(let i=0;i<a.count;i++)vertices.push(new THREE.Vector3().fromBufferAttribute(a,i).applyMatrix4(mm));});
 const minY=Math.min(...vertices.map(p=>p.y));const contact=vertices.filter(p=>p.y<=minY+.035);const unique=[...new Map(contact.map(p=>[p.x.toFixed(5)+','+p.z.toFixed(5),p])).values()];
 footprints[id]={minY,radius:Math.max(...unique.map(p=>Math.hypot(p.x,p.z))),points:unique.map(p=>[p.x,p.y,p.z])};v.dispose();
}
const seeds=[0,1,2,3,4,5,6,7,8,9,10,11,12,13,14,15,16,17,18,19,20,21,22,23,24,25,26,27,28,29,30,31,42,43,123,56584];
const rows=[];
for(const worldV of [1,2])for(const mapId of ['moontrail','florida'])for(const seed of seeds){
 const g=createGame({seed,worldV,mapId});const sites=worldV===2?questSitesV2(seed,mapId):questSites(1);
 for(const id of mapId==='moontrail'?['lake','forest','meadow','mountain']:['surf']){
 const s=sites.find(s=>s.signal==='lantern:'+id);if(!s)throw Error('missing '+id);
 const h=g.heightAt(s.x,s.z);const gaps=footprints[id].points.map(([x,y,z])=>h+y-g.heightAt(s.x+x,s.z+z));const wet=footprints[id].points.filter(([x,y,z])=>g.heightAt(s.x+x,s.z+z)<g.waterLevel).length;
 rows.push({worldV,mapId,seed,id,x:s.x,z:s.z,h,water:g.waterLevel,waterGap:h-g.waterLevel,wet,contacts:gaps.length,minGap:Math.min(...gaps),maxGap:Math.max(...gaps)});
 }
}
const stats=[];for(const worldV of [1,2])for(const id of Object.keys(models)){const rr=rows.filter(r=>r.worldV===worldV&&r.id===id);stats.push({worldV,id,n:rr.length,wetSites:rr.filter(r=>r.waterGap<0).length,wetContacts:rr.filter(r=>r.wet>0).length,gapsOver10cm:rr.filter(r=>r.maxGap>.1||r.minGap<-.1).length,worstFloat:Math.max(...rr.map(r=>r.maxGap)),worstSink:Math.min(...rr.map(r=>r.minGap)),minWaterGap:Math.min(...rr.map(r=>r.waterGap))});}
console.log(JSON.stringify({three:THREE.REVISION,seeds,footprints:Object.fromEntries(Object.entries(footprints).map(([k,v])=>[k,{minY:v.minY,radius:v.radius,n:v.points.length}])),stats,rows},null,2));
