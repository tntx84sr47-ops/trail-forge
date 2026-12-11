import {mkdirSync,writeFileSync} from "node:fs";
import {join} from "node:path";
import {exportFarFauna,farSource} from "./fauna03-far-gltf.mjs";
import {estimateFaunaScene,faunaSceneFixture} from "./fauna03-scene-cost.mjs";
const [dir]=process.argv.slice(2);if(!dir)throw Error("usage: node data/art-manifest/fauna03-far-cli.mjs OUTPUT_DIR");
mkdirSync(dir,{recursive:true});
for(const kind of ["deer","boar","raccoon"])for(const variant of farSource(kind).variants){const g=exportFarFauna(kind,{variant});const path=join(dir,kind+"-"+variant+"-far.gltf");writeFileSync(path,JSON.stringify(g));console.log(path+" "+g.buffers[0].byteLength+" binary bytes");}
const fixture=faunaSceneFixture();writeFileSync(join(dir,"scene-cost.json"),JSON.stringify({fixture,allNear:estimateFaunaScene(fixture,{allNear:true}),recommended:estimateFaunaScene(fixture)},null,2));
