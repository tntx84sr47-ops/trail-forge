// Offline assembly of the equipped actor + calibration floor studies; no runtime changes.
import {readFileSync,writeFileSync,mkdirSync} from 'node:fs';
import {resolve,dirname} from 'node:path';
import {fileURLToPath,pathToFileURL} from 'node:url';
import {createHash} from 'node:crypto';
import {composeActors,inspectAssembly} from './compose-actors.mjs';
import {addGroundStudy,lightingPresets} from './compose-study.mjs';
const here=dirname(fileURLToPath(import.meta.url));
const read=name=>JSON.parse(readFileSync(resolve(here,name),'utf8'));
const a=read('actor-assembly-pins.json'), e=read('equipped-actor-pins.json'), s=read('study-pins.json');
const [actorRoot,equipRoot,worldRoot,lightRoot,output]=process.argv.slice(2);
if(!output)throw Error('Usage: node export-study.mjs <actor checkout> <equipment checkout> <world checkout> <light checkout> <new output directory>');
function pinned(root,path,sha){
 const full=resolve(root,path),bytes=readFileSync(full);
 const actual=createHash('sha1').update('blob '+bytes.length+'\0').update(bytes).digest('hex');
 if(actual!==sha)throw Error('Source blob changed: '+path+' '+actual);
 return {full,bytes};
}
function json(root,p){return JSON.parse(pinned(root,p.path??p.file,p.sha??p.gitBlobSha).bytes.toString('utf8'));}
async function mod(root,p){return import(pathToFileURL(pinned(root,p.path,p.sha).full).href);}
const input={};for(const k of ['body','head','eyes','hairMid','horseMid'])input[k]=json(actorRoot,a.pins[k]);
const {buildEquipment}=await mod(equipRoot,e.equipment.buildEquipment);
const {buildLimbEquipment}=await mod(equipRoot,e.equipment.buildLimbEquipment);
const {maskCoveredBody}=await mod(equipRoot,e.equipment.maskCoveredBody);
const {WORLD_SURFACES,bakeWorldSurface}=await mod(worldRoot,s.sourceFiles.worldPbr);
const {enrichGround}=await mod(worldRoot,s.sourceFiles.worldDetails);
const {pngRGBA}=await mod(worldRoot,s.sourceFiles.worldExporter);
const {sampleLighting,chooseShadow}=await mod(lightRoot,s.sourceFiles.lightingModel);
const spec=json(lightRoot,s.sourceFiles.lightingSpec);
let body=buildEquipment(input.body,'lamellar','mid').doc;
const overlays=[];
for(const slot of ['gloves','bracers','greaves','boots']){
 const result=buildLimbEquipment(body,slot,'short-cuff');body=result.doc;overlays.push(result);
}
const masked=maskCoveredBody(body,overlays);
if(JSON.stringify(masked.changes)!==JSON.stringify(e.mask))throw Error('mask changed');
if(JSON.stringify(masked.doc.skins)!==JSON.stringify(input.body.skins)||JSON.stringify(masked.doc.animations)!==JSON.stringify(input.body.animations))throw Error('rig or animation changed');
const actor=composeActors({body:masked.doc,head:input.head,eyes:input.eyes,hair:input.hairMid,horse:input.horseMid,helmet:json(equipRoot,e.equipment.helmet)},'mid');
if(JSON.stringify(inspectAssembly(actor))!==JSON.stringify(e.observed))throw Error('equipment structural regression');
const builds={},audit={studyOnly:true,actorSource:a.sourceCommit,equipmentSource:e.sourceCommit,worldSource:s.worldCommit,lightingSource:s.lightingCommit,results:{}};
for(const wet of [0,1]){
 const maps={};
 for(const id of ['forest_loam','trail_clay','river_gravel']){
  const recipe=WORLD_SURFACES[id],m=enrichGround(id,bakeWorldSurface(id,s.textureSize,wet,42),recipe.meters,wet,42);
  const png=(bytes,srgb)=>'data:image/png;base64,'+pngRGBA(s.textureSize,bytes,srgb).toString('base64');
  maps[id]={meters:recipe.meters,albedo:png(m.albedo,true),normal:png(m.normal,false),orm:png(m.orm,false)};
 }
 const state=wet?'wet':'dry',d=addGroundStudy(actor,maps,bytes=>Buffer.from(bytes).toString('base64'));
 const result={...inspectAssembly(d),images:d.images.length,materials:d.materials.length};
 if(JSON.stringify(result)!==JSON.stringify(s.observed[state]))throw Error(state+' structural regression');
 builds[state]=JSON.stringify(d);audit.results[state]=result;
}
const presets=lightingPresets(spec,sampleLighting,chooseShadow);
mkdirSync(resolve(output),{recursive:false});
for(const [state,data] of Object.entries(builds))writeFileSync(resolve(output,'study-'+state+'.gltf'),data,{flag:'wx'});
writeFileSync(resolve(output,'lighting-presets.json'),JSON.stringify(presets,null,2)+'\n',{flag:'wx'});
writeFileSync(resolve(output,'study-audit.json'),JSON.stringify(audit,null,2)+'\n',{flag:'wx'});
console.log(JSON.stringify(audit,null,2));
