/** Export matched base/local wear texture packs for inspection or real prop UV application.
 * node data/art-manifest/m34-object-wear-export.mjs /tmp/tf-wear 256
 */
import {mkdirSync,writeFileSync} from 'node:fs';
import {join,resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {WEAR_PROFILES,applyLocalWear} from './m34-object-wear.mjs';
import {bakeMaterial,SURFACES} from './m34-portable-pbr.mjs';
import {png} from './m34-pbr-export.mjs';
export function exportObjectWear(out,size=256){
 if(!Number.isInteger(size)||size<32||size>1024||(size&(size-1)))throw Error('size must be power of two 32..1024');
 mkdirSync(out,{recursive:true});const rows=[];
 for(const [profile,p] of Object.entries(WEAR_PROFILES))for(const condition of [1,.75,.5,.25,0]){
  const base=bakeMaterial(p.material,size,4,42,condition),local=applyLocalWear(base,profile,condition);
  const prefix=profile+'-c'+Math.round(condition*100),files={};
  // Normal maps are identical; share by reference, not duplicate output bytes.
  for(const [name,a,srgb] of [['normal',base.normal,false],['base-color',base.albedo,true],['base-orm',base.orm,false],['local-color',local.albedo,true],['local-orm',local.orm,false]]){
   const file=prefix+'-'+name+'.png';writeFileSync(join(out,file),png(a,size,srgb));files[name]=file;
  }
  rows.push({profile,condition,grade:4,material:p.material,uv:p.uv,tileMeters:SURFACES[p.material].meters,files});
 }
 writeFileSync(join(out,'manifest.json'),JSON.stringify({schema:1,size,seed:42,rows,notes:'UV contract required. No extra runtime map. Choose base or local pair, never both; repeatable offline comparison, not gameplay integration.'},null,2));return rows;
}
if(process.argv[1]&&import.meta.url===pathToFileURL(resolve(process.argv[1])).href){
 const out=resolve(process.argv[2]??'m34-object-wear-output'),rows=exportObjectWear(out,Number(process.argv[3]??256));console.log(rows.length,'matched pairs;',rows.length*5,'PNG files');
}
