import * as THREE from 'three';
import type {DungeonId} from '../../mobs/dungeon-recipes.ts';
import {DUNGEON_FINISH} from './dungeon-finish-model.ts';
const installed=new WeakMap<THREE.MeshStandardMaterial,DungeonId>();
const COLOR_MARK='diffuseColor.rgb*=mix(vec3(1.),g7paint,.62);';
const VERT_MARK='vG7Normal=normal;';
/** Enhance existing atlas on the existing instanced room materials.
 * No new texture, mesh, light, pass or instance attributes.
 * Use only with DungeonRoom, never shared lantern/prop materials. */
export function installDungeonFinish(room:THREE.Object3D,id:DungeonId):number{
 const profile=DUNGEON_FINISH[id];if(!profile)return 0;
 let count=0;
 room.traverse(o=>{
  if(!(o instanceof THREE.InstancedMesh)||!o.geometry.hasAttribute('iSurface')||!o.geometry.hasAttribute('iPalette'))return;
  const mat=o.material;
  if(!(mat instanceof THREE.MeshStandardMaterial)||installed.has(mat))return;
  installed.set(mat,id);count++;
  const prev=mat.onBeforeCompile,key=mat.customProgramCacheKey();
  mat.onBeforeCompile=function(shader,renderer){
   prev.call(this,shader,renderer);
   if(!shader.vertexShader.includes(VERT_MARK)||!shader.fragmentShader.includes(COLOR_MARK))return;
   shader.uniforms.tfDungeonFinish={value:new THREE.Vector2(profile.wet,profile.relief)};
   shader.uniforms.tfDungeonTint={value:new THREE.Vector3(...profile.tint)};
   shader.vertexShader='varying float tfRoomY;\n'+shader.vertexShader.replace(VERT_MARK,VERT_MARK+' tfRoomY=(instanceMatrix*vec4(position,1.0)).y;');
   shader.fragmentShader='uniform vec2 tfDungeonFinish;\nuniform vec3 tfDungeonTint;\nvarying float tfRoomY;\n'+shader.fragmentShader.replace(COLOR_MARK,COLOR_MARK+`
     // Distance-gated microfinish uses existing projected UVs, never changes atlas IDs.
     float tfNear=1.0-smoothstep(8.0,22.0,length(vViewPosition));
     float tfWood=(vG7Surface>=.5&&vG7Surface<2.5)||(vG7Surface>=3.5&&vG7Surface<6.5)?1.0:0.0;
     vec2 tfP=g7uv;
     float tfWave=sin(tfP.x*8.2+sin(tfP.y*3.1)*1.15)*cos(tfP.y*5.7+sin(tfP.x*2.6));
     float tfGrain=mix(sin(tfP.x*21.0+sin(tfP.y*12.0))*sin(tfP.y*17.0),sin(tfP.x*28.0+sin(tfP.y*2.1)*1.4),tfWood);
     float tfSeam=mix(1.0-smoothstep(.035,.16,abs(sin(tfP.y*5.4+sin(tfP.x*2.1)*.24))),1.0-smoothstep(.015,.085,abs(sin(tfP.x*3.7+sin(tfP.y*1.3)*.11))),tfWood);
     float tfDamp=tfDungeonFinish.x*(1.0-smoothstep(.15,1.3,tfRoomY))*(.45+.55*smoothstep(-.35,.7,tfWave));
     float tfShade=1.0+tfDungeonFinish.y*(.065*tfWave+.035*tfGrain-.13*tfSeam)*tfNear-.20*tfDamp;
     diffuseColor.rgb*=tfDungeonTint*tfShade;
     `);
   // Set roughness in the scope following the existing color chunk.
   const rough='#include <roughnessmap_fragment>';
   if(shader.fragmentShader.includes(rough))shader.fragmentShader=shader.fragmentShader.replace(rough,rough+'\n roughnessFactor=mix(roughnessFactor,.48,tfDamp*.65);');
  };
  mat.customProgramCacheKey=()=>key+'|tf-dungeon-finish-v1:'+id;mat.needsUpdate=true;
 });
 return count;
}
